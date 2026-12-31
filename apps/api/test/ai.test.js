import { test } from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/db/store.js";
import { readConfig } from "../src/config/env.js";
import { createAIService } from "../src/ai/service.js";
import { MockAIProvider } from "../src/ai/mock.js";
import { OpenRouterProvider, ProviderError } from "../src/ai/openrouter.js";
import { normalizeModel, selectModels } from "../src/ai/models.js";
const config = readConfig({});
async function setup(overrides = {}, provider) {
  const store = await createStore(config);
  await store.mutate((s) =>
    s.portfolio.evidence.push({
      id: "ev-one",
      experimentId: "feed-quality",
      kind: "market-signal",
      note: "Synthetic test signal, not real demand",
      sourceUrl: null,
    }),
  );
  const cfg = {
    ...config,
    ...overrides,
    ai: { ...config.ai, ...overrides.ai },
  };
  const service = createAIService(store, cfg, { provider });
  await service.overview();
  return { store, service };
}
const body = (id = "task-one") => ({
  experimentId: "feed-quality",
  need: "Synthetic bureau needs a limited audit",
  complexity: "simple",
  privacy: "synthetic",
  evidenceIds: ["ev-one"],
  requestId: id,
});
const free = (
  id = "unit/free:free",
  pricing = { prompt: "0", completion: "0" },
) =>
  normalizeModel({
    id,
    name: id,
    pricing,
    context_length: 16000,
    architecture: { input_modalities: ["text"], output_modalities: ["text"] },
    supported_parameters: ["max_tokens", "reasoning"],
  });
test("AI config is mock/free-only/zero-budget and rejects paid activation and invalid limits", () => {
  assert.equal(config.ai.mode, "mock");
  assert.equal(config.ai.freeOnly, true);
  assert.equal(config.ai.dailyBudgetMicros, 0);
  assert.equal(readConfig({ AI_FREE_ONLY: "false" }).ai.freeOnly, true); // legacy flag never grants Runtime spending permission
  assert.throws(() => readConfig({ AI_MAX_REQUESTS_PER_TASK: "100" }));
  assert.throws(() => readConfig({ AI_DAILY_BUDGET_USD: "NaN" }));
});
test("free classification rejects paid request fees, missing prices, dynamic routers and unsupported capability", () => {
  assert.equal(free().isFree, true);
  for (const m of [
    free("unit/paid", { prompt: "0", completion: "0" }),
    free("unit/free:free", { prompt: "0", completion: "0", request: "0.01" }),
    free("unit/free:free", { prompt: "0" }),
    free("~unit/free:free"),
    free("unit/free:free", { prompt: "", completion: "0" }),
  ])
    assert.equal(m.isFree, false);
  assert.throws(
    () =>
      selectModels(
        [free("unit/paid")],
        { primaryModel: "unit/paid", fallbackModels: [] },
        "simple",
        2,
      ),
    { status: 409 },
  );
});
test("mock brief persists structured context, per-agent usage and internal approval without revenue or external authority", async () => {
  const { store, service } = await setup();
  const draft = await service.runBrief(body());
  assert.equal(draft.mode, "mock");
  assert.equal(draft.brief.ownerReviewRequired, true);
  assert.equal(draft.brief.priceCents, 3900);
  const overview = await service.overview();
  assert.equal(overview.usage.mock.day.requests, 1);
  assert.equal(overview.usage.live.day.requests, 0);
  assert.equal(overview.usage.mock.day.byAgent.sales.costMicros, 0);
  assert.equal(store.read().portfolio.entries.length, 0);
  assert.equal(store.read().ai.memories.length, 1);
  const approved = await service.review(
    draft.approvalId,
    "approved",
    "Owner approves internal draft only",
  );
  assert.equal(approved.externalExecutionAuthorized, false);
  await assert.rejects(service.review(draft.approvalId, "approved", "Again"), {
    status: 409,
  });
  await assert.rejects(service.runBrief(body()), { status: 409 });
  await store.close();
});
test("privacy, missing evidence, disabled role and paused experiment prevent calls", async () => {
  const { store, service } = await setup();
  await assert.rejects(
    service.runBrief({ ...body(), privacy: "confidential" }),
    { status: 400 },
  );
  await assert.rejects(
    service.runBrief({ ...body(), evidenceIds: ["missing"] }),
    { status: 400 },
  );
  await assert.rejects(
    service.runBrief({ ...body(), need: "Bearer abcdefghijklmnop" }),
    { status: 400 },
  );
  await service.assign("sales", {
    primaryModel: null,
    fallbackModels: [],
    enabled: false,
  });
  await assert.rejects(service.runBrief(body()), { status: 409 });
  await service.assign("sales", {
    primaryModel: null,
    fallbackModels: [],
    enabled: true,
  });
  await store.mutate((s) => (s.portfolio.experiments[0].stage = "paused"));
  await assert.rejects(service.runBrief(body()), { status: 409 });
  await store.close();
});
test("request limits persist in shared store and bounded invalid-output escalation cannot loop", async () => {
  const p = new MockAIProvider();
  const standard = p.complete.bind(p);
  p.complete = async (input) => ({
    ...(await standard(input)),
    content: "invalid",
  });
  const { store, service } = await setup({ ai: { maxRequestsPerDay: 1 } }, p);
  await assert.rejects(service.runBrief(body()), { status: 502 });
  await assert.rejects(createAIService(store, config).runBrief(body()), {
    status: 409,
  });
  await assert.rejects(service.runBrief(body("second")), { status: 429 });
  assert.equal(store.read().ai.attempts.length, 1);
  await store.close();
});
test("only explicitly non-billable failures may fall back to another verified free model", async () => {
  const p = new MockAIProvider(),
    standard = p.complete.bind(p);
  let calls = 0;
  p.listModels = async () => [
    free("a/one:free"),
    free("b/two:free"),
    free("c/paid", { prompt: "1", completion: "1" }),
  ];
  p.complete = async (input) => {
    calls++;
    if (calls === 1) throw new ProviderError(429, "OpenRouter HTTP 429", false);
    return standard(input);
  };
  const { store, service } = await setup({}, p);
  await service.runBrief(body());
  assert.equal(calls, 2);
  assert.equal(store.read().ai.attempts.length, 2);
  await store.close();
});
test("unknown usage freezes execution, owner reconciliation is explicit, restart cannot erase counters", async () => {
  const p = new MockAIProvider();
  p.complete = async () => {
    throw new ProviderError(502, "Interrupted request", true);
  };
  const { store, service } = await setup({}, p);
  await assert.rejects(service.runBrief(body()), { status: 502 });
  assert.equal((await service.overview()).emergencyStop, true);
  await assert.rejects(service.emergencyStop(false, "Resume"), { status: 409 });
  const attempt = store.read().ai.attempts[0];
  await service.reconcile(attempt.id, {
    costMicros: 0,
    inputTokens: 12,
    outputTokens: 4,
    evidenceRef: "owner checked provider activity",
  });
  await service.emergencyStop(false, "Usage reviewed");
  const next = await createAIService(store, config).overview();
  assert.equal(next.usage.mock.day.requests, 1);
  assert.equal(next.usage.mock.day.inputTokens, 12);
  await store.close();
});
test("non-zero charge is counted and stops free-only execution", async () => {
  const p = new MockAIProvider(),
    standard = p.complete.bind(p);
  p.complete = async (input) => ({
    ...(await standard(input)),
    usage: {
      inputTokens: 10,
      outputTokens: 5,
      totalTokens: 15,
      reasoningTokens: 0,
      costMicros: 1,
    },
  });
  const { store, service } = await setup({}, p);
  await assert.rejects(service.runBrief(body()), { status: 409 });
  assert.equal((await service.overview()).emergencyStop, true);
  assert.equal((await service.overview()).usage.mock.day.costMicros, 1);
  await store.close();
});
test("emergency stop aborts active call and prevents draft approval/publication", async () => {
  const p = new MockAIProvider();
  let began;
  const started = new Promise((resolve) => {
    began = resolve;
  });
  p.complete = async ({ signal }) => {
    began();
    return new Promise((resolve, reject) =>
      signal.addEventListener(
        "abort",
        () => reject(new ProviderError(502, "Request interrupted", true)),
        { once: true },
      ),
    );
  };
  const { store, service } = await setup({}, p);
  const task = service.runBrief(body());
  await started;
  await service.emergencyStop(true, "Owner emergency stop");
  await assert.rejects(task);
  assert.equal(store.read().ai.approvals.length, 0);
  assert.equal((await service.overview()).emergencyStop, true);
  await store.close();
});
test("live inference requires durable storage and never exposes configured key", async () => {
  const p = new MockAIProvider();
  let calls = 0;
  p.complete = async () => {
    calls++;
  };
  const { store, service } = await setup(
    { ai: { mode: "openrouter", apiKey: "not-a-real-key" } },
    p,
  );
  await assert.rejects(service.runBrief(body()), { status: 409 });
  assert.equal(calls, 0);
  assert.equal(
    JSON.stringify(await service.overview()).includes("not-a-real-key"),
    false,
  );
  await store.close();
});
test("OpenRouter adapter enforces zero price/privacy/no fallback/no tools and reports usage", async () => {
  const requests = [];
  const provider = new OpenRouterProvider(
    { ...config.ai, apiKey: "not-a-real-key" },
    async (url, options) => {
      requests.push({ url, options });
      return new Response(
        JSON.stringify({
          id: "generation-unit",
          model: "unit/free",
          choices: [{ message: { content: "{}" } }],
          usage: {
            prompt_tokens: 10,
            completion_tokens: 2,
            total_tokens: 12,
            cost: 0,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
  );
  const result = await provider.complete({
    model: free(),
    messages: [{ role: "user", content: "synthetic" }],
    maxTokens: 80,
  });
  const payload = JSON.parse(requests[0].options.body);
  assert.deepEqual(payload.provider.max_price, {
    prompt: 0,
    completion: 0,
    request: 0,
    image: 0,
  });
  assert.equal(payload.provider.allow_fallbacks, false);
  assert.equal(payload.provider.data_collection, "deny");
  assert.equal(payload.provider.zdr, true);
  assert.equal(payload.tools, undefined);
  assert.equal(payload.models, undefined);
  assert.equal(result.usage.costMicros, 0);
  assert.equal(requests[0].options.redirect, "error");
  assert.equal(payload.reasoning, undefined);
  await provider.complete({
    model: free(),
    messages: [{ role: "user", content: "synthetic" }],
    maxTokens: 80,
    lowReasoning: true,
  });
  const benchmark = JSON.parse(requests[1].options.body);
  assert.deepEqual(benchmark.reasoning, { effort: "low" });
  assert.deepEqual(benchmark.provider, payload.provider);
});
test("untrusted provider errors never expose raw bodies and missing cost is uncertain", async () => {
  const bad = new OpenRouterProvider(
    { ...config.ai, apiKey: "not-a-real-key" },
    async () => new Response("sensitive upstream message", { status: 401 }),
  );
  await assert.rejects(
    bad.status(),
    (error) => !error.message.includes("sensitive") && error.status === 401,
  );
  const missing = new OpenRouterProvider(
    { ...config.ai, apiKey: "not-a-real-key" },
    async () =>
      new Response(
        JSON.stringify({
          choices: [],
          usage: { prompt_tokens: 1, completion_tokens: 0, total_tokens: 1 },
        }),
        { status: 200 },
      ),
  );
  await assert.rejects(
    missing.complete({ model: free(), messages: [], maxTokens: 80 }),
    (error) => error.uncertain === true,
  );
});

test("limits may only tighten environment ceilings and survive service recreation", async () => {
  const { store, service } = await setup();
  await assert.rejects(service.setLimits({ maxRequestsPerDay: 21 }), {
    status: 400,
  });
  await assert.rejects(service.setLimits({ freeOnly: false }), { status: 400 });
  await service.setLimits({
    maxRequestsPerDay: 1,
    maxRequestsPerTask: 1,
    maxIterationsPerTask: 1,
    maxOutputTokens: 64,
  });
  await service.runBrief(body());
  const next = createAIService(store, config);
  assert.equal((await next.overview()).limits.maxRequestsPerDay, 1);
  await assert.rejects(next.runBrief(body("second")), { status: 429 });
  await store.close();
});
test("price changes invalidate assignments before provider execution", async () => {
  const p = new MockAIProvider();
  let price = "0",
    calls = 0;
  p.listModels = async () => [
    free("unit/model:free", { prompt: price, completion: price }),
  ];
  p.complete = async () => {
    calls++;
  };
  const { store, service } = await setup({}, p);
  await service.assign("sales", {
    primaryModel: "unit/model:free",
    fallbackModels: [],
    enabled: true,
  });
  price = "0.01";
  await assert.rejects(service.runBrief(body()), { status: 409 });
  assert.equal(calls, 0);
  await store.close();
});
test("interrupted in-flight records become uncertain on restart and cannot reset safety state", async () => {
  const { store } = await setup();
  await store.mutate((s) =>
    s.ai.attempts.push({
      id: "interrupted",
      status: "inflight",
      mode: "openrouter",
      startedAt: new Date().toISOString(),
    }),
  );
  const next = createAIService(store, config);
  assert.equal((await next.overview()).emergencyStop, true);
  assert.equal(store.read().ai.attempts[0].status, "uncertain");
  await store.close();
});
test("synthetic demo evidence never becomes a genuine portfolio market signal", async () => {
  const { store, service } = await setup();
  const before = store.read().portfolio.evidence.length;
  await service.runBrief({ ...body(), evidenceIds: ["ai-demo-feed-need"] });
  assert.equal(store.read().portfolio.evidence.length, before);
  await assert.rejects(
    service.runBrief({
      ...body("public-fake"),
      privacy: "public",
      evidenceIds: ["ai-demo-feed-need"],
    }),
    { status: 400 },
  );
  await store.close();
});

test("AI HTTP surface exposes no credentials and internal review cannot grant external rights", async () => {
  const { createApp } = await import("../src/app.js");
  const { createEngine } = await import("../src/automation/engine.js");
  const { once } = await import("node:events");
  const store = await createStore(config);
  const cfg = { ...config, ai: { ...config.ai, apiKey: "not-a-real-key" } };
  const server = createApp(store, createEngine(store), cfg).listen(
    0,
    "127.0.0.1",
  );
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (path, method = "GET", body) => {
    const r = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: method === "GET" ? undefined : JSON.stringify(body || {}),
    });
    return { status: r.status, data: await r.json() };
  };
  try {
    const overview = await call("/ai");
    assert.equal(overview.status, 200);
    assert.equal(
      JSON.stringify(overview.data).includes("not-a-real-key"),
      false,
    );
    assert.equal((await call("/workspace")).data.ai, undefined);
    const draft = await call("/ai/workflows/pilot-brief", "POST", {
      ...body(),
      evidenceIds: ["ai-demo-feed-need"],
    });
    assert.equal(draft.status, 201);
    assert.equal(
      (
        await call(`/ai/approvals/${draft.data.approvalId}`, "POST", {
          decision: "approved",
          note: "Checked",
          allowOutreach: true,
        })
      ).status,
      400,
    );
    assert.equal(
      (await call("/ai/limits", "PATCH", { freeOnly: false })).status,
      400,
    );
    assert.equal(
      (
        await call("/ai/workflows/pilot-brief", "POST", {
          ...body("not-feed"),
          experimentId: "survey-pilot",
          evidenceIds: ["ai-demo-feed-need"],
        })
      ).status,
      409,
    );
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    await store.close();
  }
});
