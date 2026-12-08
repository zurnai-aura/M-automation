import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { createStore } from "../src/db/store.js";
import { readConfig } from "../src/config/env.js";
import { createEngine } from "../src/automation/engine.js";
import { createSeed } from "../src/data/seed.js";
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
  } finally {
    if (mongoose.connection.readyState === 1)
      await mongoose.connection.dropDatabase();
    await store?.close();
  }
});
