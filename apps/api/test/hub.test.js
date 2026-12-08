import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createStore } from "../src/db/store.js";
import { readConfig } from "../src/config/env.js";
import { createApp } from "../src/app.js";
import { createEngine } from "../src/automation/engine.js";
import {
  hourlyRate,
  rankOpportunities,
  summarize,
} from "../src/services/opportunities.js";
import { Opportunity, Payment } from "../src/models/index.js";
const config = readConfig({});
let store, server, base;
before(async () => {
  store = await createStore(config);
  server = createApp(store, createEngine(store), config).listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
  await store?.close();
});
async function call(path, method = "GET", body, extraHeaders = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...extraHeaders },
    body: method === "GET" ? undefined : JSON.stringify(body || {}),
  });
  return {
    status: response.status,
    data: await response.json(),
    headers: response.headers,
  };
}
test("hourly ranking handles invalid durations and unsupported currencies without infinite rates", () => {
  const sample = { rewardCents: 250, durationMinutes: 10, currency: "EUR" };
  assert.equal(hourlyRate(sample), 1500);
  for (const durationMinutes of [0, -1, null, NaN, Infinity])
    assert.equal(hourlyRate({ ...sample, durationMinutes }), null);
  assert.equal(hourlyRate({ ...sample, currency: "USD" }), null);
  const ranked = rankOpportunities([
    sample,
    { ...sample, rewardCents: 1000 },
    { ...sample, durationMinutes: 0 },
  ]);
  assert.equal(ranked[0].rewardCents, 1000);
  assert.equal(ranked.at(-1).hourlyCents, null);
});
test("environment rejects live data and network exposure", () => {
  assert.throws(() => readConfig({ DATA_MODE: "live" }));
  assert.throws(() => readConfig({ HOST: "0.0.0.0" }));
  assert.throws(() => readConfig({ STORAGE: "typo" }));
  assert.throws(() => readConfig({ PORT: "NaN" }));
  assert.throws(() => readConfig({ ENABLE_SCHEDULER: "yes" }));
});
test("model validation rejects fractional money and unknown survey source", async () => {
  const opportunity = new Opportunity({
    _id: "x",
    externalId: "x",
    platformId: "x",
    title: "Test",
    rewardCents: 1.5,
    durationMinutes: 10,
    source: "scrape",
  });
  await assert.rejects(opportunity.validate(), (error) =>
    Boolean(error.errors.rewardCents && error.errors.source),
  );
  await assert.rejects(
    new Payment({
      _id: "p",
      opportunityId: "x",
      platformId: "x",
      amountCents: -1,
    }).validate(),
  );
});
test("workspace uses coherent sample totals and does not expose credentials", async () => {
  const { status, data, headers } = await call("/workspace");
  assert.equal(status, 200);
  assert.equal(data.meta.mode, "mock");
  assert.equal(data.meta.liveConnections, false);
  assert.equal(data.platforms.length, 7);
  assert.equal(data.summary.availableSurveys, 8);
  assert.equal(
    data.summary.totalEarningsCents,
    data.payments
      .filter((p) => p.status === "paid")
      .reduce((s, p) => s + p.amountCents, 0),
  );
  assert.equal(data.usage.calls, 0);
  assert.equal(data.usage.costCents, 0);
  assert.equal(headers.get("cache-control"), "no-store");
  assert.equal(JSON.stringify(data).includes("OPENAI_API_KEY"), false);
});
test("repeated mock scans deduplicate per platform", async () => {
  const first = await call("/automation/run", "POST");
  const second = await call("/automation/run", "POST");
  assert.equal(first.status, 200);
  assert.equal(first.data.added, 0);
  assert.equal(first.data.duplicates, 8);
  assert.equal(second.data.added, 0);
  assert.equal(second.data.duplicates, 8);
});
test("completion and payment updates are idempotent and totals move exactly once", async () => {
  const before = (await call("/workspace")).data;
  const opportunity = before.summary.available[0];
  const [a, b] = await Promise.all([
    call(`/opportunities/${opportunity.id}/complete`, "POST"),
    call(`/opportunities/${opportunity.id}/complete`, "POST"),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [201, 409]);
  const payment = a.status === 201 ? a.data : b.data;
  const completed = (await call("/workspace")).data;
  assert.equal(
    completed.summary.availableSurveys,
    before.summary.availableSurveys - 1,
  );
  assert.equal(
    completed.summary.pendingEarningsCents,
    before.summary.pendingEarningsCents + opportunity.rewardCents,
  );
  assert.equal(
    (await call(`/payments/${payment.id}`, "PATCH", { status: "paid" })).status,
    200,
  );
  assert.equal(
    (await call(`/payments/${payment.id}`, "PATCH", { status: "paid" })).status,
    409,
  );
  const paid = (await call("/workspace")).data;
  assert.equal(
    paid.summary.totalEarningsCents,
    before.summary.totalEarningsCents + opportunity.rewardCents,
  );
  assert.equal(
    paid.summary.pendingEarningsCents,
    before.summary.pendingEarningsCents,
  );
});
test("disabled discovery and individual platform controls affect scans", async () => {
  assert.equal(
    (await call("/settings", "PATCH", { modules: { discovery: false } }))
      .status,
    200,
  );
  assert.equal((await call("/automation/run", "POST")).status, 409);
  await call("/settings", "PATCH", { modules: { discovery: true } });
  await call("/platforms/prolific", "PATCH", { enabled: false });
  assert.equal((await call("/automation/run", "POST")).data.duplicates, 6);
  assert.equal((await call("/workspace")).data.summary.connectedPlatforms, 6);
  await call("/platforms/prolific", "PATCH", { enabled: true });
});
test("API rejects unknown fields, malicious origins, invalid values and unknown paths", async () => {
  assert.equal(
    (await call("/settings", "PATCH", { minHourlyCents: -1 })).status,
    400,
  );
  assert.equal(
    (await call("/settings", "PATCH", { modules: { discovery: "yes" } }))
      .status,
    400,
  );
  assert.equal(
    (await call("/settings", "PATCH", { modules: { submitResponses: true } }))
      .status,
    400,
  );
  assert.equal(
    (
      await call("/platforms/prolific", "PATCH", {
        enabled: true,
        connection: "live",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await call(
        "/settings",
        "PATCH",
        {},
        { Origin: "https://untrusted.example" },
      )
    ).status,
    403,
  );
  assert.equal(
    (await call("/settings", "PATCH", {}, { Origin: "http://127.0.0.1:5173" }))
      .status,
    200,
  );
  assert.equal(
    (await call("/settings", "PATCH", {}, { Origin: "http://localhost:5173" }))
      .status,
    200,
  );
  assert.equal(
    (await call("/settings", "PATCH", {}, { "Sec-Fetch-Site": "cross-site" }))
      .status,
    403,
  );
  assert.equal((await call("/missing")).status, 404);
  const response = await fetch(`${base}/settings`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: "{invalid",
  });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.message, "Invalid JSON body");
});
test("engine isolates adapter failures and emits notifications only for new opportunities", async () => {
  const isolated = await createStore(config);
  await isolated.mutate((s) => {
    s.opportunities = [];
    s.settings.modules.notifications = true;
  });
  const engine = createEngine(isolated, [
    {
      platformId: "prolific",
      mode: "mock",
      discover: async () => {
        throw new Error("Failure");
      },
    },
    {
      platformId: "toluna",
      mode: "mock",
      discover: async () => [
        {
          id: "one",
          externalId: "one",
          platformId: "toluna",
          source: "mock",
          title: "A mock",
          rewardCents: 100,
          durationMinutes: 10,
          currency: "EUR",
          status: "available",
        },
      ],
    },
  ]);
  assert.deepEqual(
    await engine
      .run()
      .then(({ added, duplicates, errors }) => ({ added, duplicates, errors })),
    { added: 1, duplicates: 0, errors: 1 },
  );
  assert.equal(
    isolated.read().activities.filter((a) => a.module === "notifications")
      .length,
    1,
  );
  await engine.run();
  assert.equal(
    isolated.read().activities.filter((a) => a.module === "notifications")
      .length,
    1,
  );
  await isolated.close();
});
test("concurrent scans are blocked and unapproved live adapters never run", async () => {
  const isolated = await createStore(config);
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const engine = createEngine(isolated, [
    {
      platformId: "prolific",
      mode: "mock",
      discover: async () => {
        await gate;
        return [];
      },
    },
  ]);
  const running = engine.run();
  await assert.rejects(engine.run(), { status: 409 });
  release();
  await running;
  let contacted = false;
  await assert.rejects(
    createEngine(isolated, [
      {
        platformId: "prolific",
        mode: "live",
        discover: async () => {
          contacted = true;
          return [];
        },
      },
    ]).run(),
    { status: 403 },
  );
  assert.equal(contacted, false);
  await isolated.close();
});
test("expired surveys are excluded from available totals", () => {
  const state = store.read();
  state.opportunities = [
    {
      status: "available",
      expiresAt: "2020-01-01",
      rewardCents: 200,
      durationMinutes: 10,
      currency: "EUR",
    },
  ];
  assert.equal(summarize(state).availableSurveys, 0);
});

test("invalid adapter batches do not partially commit and scan limits stop further work", async () => {
  const isolated = await createStore(config);
  await isolated.mutate((s) => {
    s.opportunities = [];
  });
  const valid = {
    id: "valid",
    externalId: "valid",
    platformId: "prolific",
    source: "mock",
    status: "available",
    title: "Sample",
    rewardCents: 100,
    durationMinutes: 10,
    currency: "EUR",
  };
  const engine = createEngine(isolated, [
    {
      platformId: "prolific",
      mode: "mock",
      discover: async () => [
        valid,
        { ...valid, id: "invalid", durationMinutes: 0 },
      ],
    },
  ]);
  assert.equal((await engine.run()).errors, 1);
  assert.equal(isolated.read().opportunities.length, 0);
  for (let i = 1; i < 60; i++) await engine.run();
  await assert.rejects(engine.run(), { status: 429 });
  await isolated.close();
});
