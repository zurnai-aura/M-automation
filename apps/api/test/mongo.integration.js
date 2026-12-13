import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { createStore } from "../src/db/store.js";
import { readConfig } from "../src/config/env.js";
import { createEngine } from "../src/automation/engine.js";
import { createSeed } from "../src/data/seed.js";
import { createAcquisitionService } from "../src/acquisition/service.js";
// Always create a uniquely named disposable database. Never drop a supplied database.
test("MongoDB persists workspace changes across reconnection and rolls back failed mutations", async () => {
  const uri = new URL(
    process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27017",
  );
  uri.pathname = `/income_hub_test_${randomUUID().replaceAll("-", "")}`;
  const config = readConfig({
    STORAGE: "mongodb",
    MONGODB_URI: uri.toString(),
  });
  let store;
  try {
    store = await createStore(config);
    await store.mutate((s) => {
      s.settings.minHourlyCents = 1234;
      s.platforms[0].enabled = false;
      s.portfolio.experiments[0].budgetCents = 500;
      s.portfolio.entries.push({
        id: "test-entry",
        experimentId: "feed-quality",
        kind: "revenue",
        status: "confirmed",
        amountCents: 1000,
        currency: "EUR",
        reference: "test-only",
        evidenceRef: "isolated-fixture",
        occurredAt: new Date().toISOString(),
      });
    });
    const first = await createEngine(store).run();
    assert.equal(first.duplicates, 6);
    await assert.rejects(
      store.mutate((s) => {
        s.settings.minHourlyCents = 9999;
        throw new Error("Rejected update");
      }),
    );
    assert.equal(store.read().settings.minHourlyCents, 1234);
    await store.close();
    store = await createStore(config);
    assert.equal(store.read().settings.minHourlyCents, 1234);
    assert.equal(store.read().platforms[0].enabled, false);
    assert.match(store.read().activities[0].message, /6 duplicates/);
    assert.equal(store.read().payments.length, 48);
    assert.equal(store.read().portfolio.entries[0].amountCents, 1000);
    assert.equal(store.read().portfolio.experiments[0].budgetCents, 500);
  } finally {
    if (mongoose.connection.readyState === 1)
      await mongoose.connection.dropDatabase();
    await store?.close();
  }
});

test("old survey snapshots gain an empty independent portfolio without changing survey records", async () => {
  const uri = new URL(
    process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27017",
  );
  uri.pathname = `/income_hub_test_${randomUUID().replaceAll("-", "")}`;
  const config = readConfig({
    STORAGE: "mongodb",
    MONGODB_URI: uri.toString(),
  });
  let store;
  try {
    const legacy = await createSeed(new Date("2026-12-01T10:00:00Z"));
    legacy.settings.minHourlyCents = 1777;
    await mongoose.connect(config.mongoUri);
    await mongoose.models.WorkspaceSnapshot.replaceOne(
      { _id: "demo-workspace" },
      { _id: "demo-workspace", state: legacy },
      { upsert: true },
    );
    await mongoose.disconnect();
    store = await createStore(config);
    assert.deepEqual(store.read().opportunities, legacy.opportunities);
    assert.deepEqual(store.read().payments, legacy.payments);
    assert.equal(store.read().settings.minHourlyCents, 1777);
    assert.equal(store.read().portfolio.entries.length, 0);
    await store.mutate((s) => {
      s.portfolio.moduleSettings["feed-audit"] = false;
    });
    await store.close();
    store = await createStore(config);
    assert.equal(store.read().portfolio.moduleSettings["feed-audit"], false);
    assert.equal(store.read().payments.length, legacy.payments.length);
    assert.equal(store.read().acquisition.leads.length, 0);
  } finally {
    if (mongoose.connection.readyState === 1)
      await mongoose.connection.dropDatabase();
    await store?.close();
  }
});

test("real CRM structure, suppression, measured time and linked ledger persist across MongoDB reconnection", async () => {
  const uri = new URL(
    process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27017",
  );
  uri.pathname = `/income_hub_test_${randomUUID().replaceAll("-", "")}`;
  const config = readConfig({
    STORAGE: "mongodb",
    MONGODB_URI: uri.toString(),
  });
  let store;
  try {
    store = await createStore(config);
    let service = createAcquisitionService(store, config);
    const lead = await service.addManual({
      companyName: "EXPLICIT MONGO TEST FIXTURE",
      website: "https://fixture.invalid",
      country: "BE",
      language: "nl",
      sourceUrl: "https://example.org/fixture-request",
      sourceType: "inbound",
      need: "Unit-test fixture, not a real lead",
      serviceId: "data",
    });
    await service.draft(lead.id, { kind: "sample-report" });
    await service.recordTime(lead.id, {
      minutes: 11,
      category: "preparation",
      reference: "test-time",
    });
    await service.recordCash(lead.id, {
      kind: "expense",
      amountCents: 500,
      reference: "test-expense",
      evidenceRef: "fixture-only",
      occurredAt: new Date().toISOString(),
    });
    await service.optOut(lead.id, { reason: "Unit-test opt-out" });
    await store.close();
    store = await createStore(config);
    service = createAcquisitionService(store, config);
    const result = service.overview();
    assert.equal(result.leads.length, 1);
    assert.equal(result.leads[0].optedOut, true);
    assert.equal(result.leads[0].finances.costCents, 500);
    assert.equal(result.drafts[0].status, "stale");
    assert.equal(result.timeEntries[0].minutes, 11);
    assert.equal(store.read().portfolio.timeEntries[0].minutes, 11);
    assert.equal(result.suppressions.length, 1);
    assert.equal(store.read().portfolio.entries[0].leadId, lead.id);
  } finally {
    if (mongoose.connection.readyState === 1)
      await mongoose.connection.dropDatabase();
    await store?.close();
  }
});

test("AI usage, emergency stop, limits and draft memory persist in MongoDB without storing credentials", async () => {
  const { createAIService } = await import("../src/ai/service.js");
  const uri = new URL(
    process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27017",
  );
  uri.pathname = `/income_hub_test_${randomUUID().replaceAll("-", "")}`;
  const config = readConfig({
    STORAGE: "mongodb",
    MONGODB_URI: uri.toString(),
  });
  let store;
  try {
    store = await createStore(config);
    let service = createAIService(store, config);
    await service.runBrief({
      experimentId: "feed-quality",
      need: "Synthetic verification only",
      privacy: "synthetic",
      complexity: "simple",
      evidenceIds: ["ai-demo-feed-need"],
      requestId: "mongo-ai-test",
    });
    await service.setLimits({ maxRequestsPerDay: 1 });
    await service.emergencyStop(true, "Test owner stop");
    await store.close();
    store = await createStore(config);
    service = createAIService(store, config);
    const overview = await service.overview();
    assert.equal(overview.usage.mock.day.requests, 1);
    assert.equal(overview.emergencyStop, true);
    assert.equal(overview.limits.maxRequestsPerDay, 1);
    assert.equal(overview.approvals[0].status, "pending");
    assert.equal(store.read().ai.memories.length, 1);
    assert.equal(store.read().portfolio.entries.length, 0);
    assert.equal("apiKey" in store.read().ai, false);
  } finally {
    if (mongoose.connection.readyState === 1)
      await mongoose.connection.dropDatabase();
    await store?.close();
  }
});

test("snapshot compare-and-swap prevents a stale second writer from overwriting reservations or project state", async () => {
  const uri = new URL(
    process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27017",
  );
  uri.pathname = `/income_hub_test_${randomUUID().replaceAll("-", "")}`;
  const config = readConfig({
    STORAGE: "mongodb",
    MONGODB_URI: uri.toString(),
  });
  let first, second;
  try {
    first = await createStore(config);
    await first.mutate((s) => (s.settings.minHourlyCents = 1000));
    second = await createStore(config);
    await first.mutate((s) => (s.settings.minHourlyCents = 2000));
    await assert.rejects(
      second.mutate((s) => (s.settings.minHourlyCents = 1)),
      (e) => e.code === 11000,
    );
    assert.equal(second.read().settings.minHourlyCents, 1000);
    assert.equal(
      (
        await mongoose.models.WorkspaceSnapshot.findById(
          "demo-workspace",
        ).lean()
      ).state.settings.minHourlyCents,
      2000,
    );
  } finally {
    if (mongoose.connection.readyState === 1)
      await mongoose.connection.dropDatabase();
    await first?.close();
    await second?.close();
  }
});

test("Mongo snapshot preserves empty policy objects and exact signed policy across a reconnect", async () => {
  const { defaultPolicy } = await import("../src/ai/runtime/state.js");
  const { fingerprint } = await import("../src/ai/runtime/policy.js");
  const uri = new URL(
    process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27017",
  );
  uri.pathname = `/income_hub_test_${randomUUID().replaceAll("-", "")}`;
  const config = readConfig({
    STORAGE: "mongodb",
    MONGODB_URI: uri.toString(),
  });
  const policy = defaultPolicy();
  let store;
  try {
    store = await createStore(config);
    await store.mutate((s) =>
      s.ai.runtime.policies.push({
        id: "unit-policy",
        policy,
        hash: fingerprint(policy),
        status: "approved",
      }),
    );
    await store.close();
    store = await createStore(config);
    const row = store.read().ai.runtime.policies[0];
    assert.deepEqual(row.policy, policy);
    assert.equal(fingerprint(row.policy), row.hash);
  } finally {
    if (mongoose.connection.readyState === 1)
      await mongoose.connection.dropDatabase();
    await store?.close();
  }
});
