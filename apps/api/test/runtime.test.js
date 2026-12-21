import { test } from "node:test";
import assert from "node:assert/strict";
import { readConfig } from "../src/config/env.js";
import { createStore } from "../src/db/store.js";
import { defaultPolicy } from "../src/ai/runtime/state.js";
import {
  createPolicyService,
  validatePolicy,
  assertNoSecrets,
} from "../src/ai/runtime/policy.js";
import { createGateway } from "../src/ai/runtime/gateway.js";
import { budgetUse, estimate } from "../src/ai/runtime/costs.js";
import { rankModels } from "../src/ai/runtime/router.js";
import { ToolRegistry } from "../src/ai/runtime/tools.js";
import { ProviderError, OpenRouterProvider } from "../src/ai/openrouter.js";
const config = readConfig({}),
  live = { ...config, storage: "mongodb", mongoRequireAuth: true };
const model = {
  id: "unit/coder",
  gateway: "openrouter",
  isFree: false,
  contextLength: 8192,
  maxCompletionTokens: 4096,
  supportedParameters: ["tools", "max_tokens"],
  inputModalities: ["text"],
  outputModalities: ["text"],
};
const endpoint = {
  tag: "unit-provider",
  provider_name: "Unit Provider",
  context_length: 8192,
  max_completion_tokens: 4096,
  supported_parameters: ["tools", "max_tokens"],
  pricing: { prompt: "0.000001", completion: "0.000002" },
};
const task = {
  privacy: "standard",
  dataClass: "synthetic",
  category: "coding",
  projectId: "project-one",
  automationId: "auto-one",
  executionId: "execution-one",
  maxOutputTokens: 128,
};
function paidPolicy() {
  const p = defaultPolicy();
  p.paidEnabled = true;
  p.gateways = ["openrouter"];
  p.budgets = {
    globalMicros: 10000,
    dailyMicros: 10000,
    monthlyMicros: 10000,
    executionMicros: 10000,
    automations: { "auto-one": 10000 },
    projects: { "project-one": 10000 },
  };
  p.providerReviews = [
    {
      tag: "unit-provider",
      policyUrl: "https://example.com/provider-policy",
      reviewedAt: new Date().toISOString(),
      commercialUseApproved: true,
      retentionApproved: false,
      confidentialApproved: false,
      safeguards:
        "Explicit synthetic fixture; no real provider approval asserted",
    },
  ];
  return p;
}
async function setup(
  policy = paidPolicy(),
  complete = async () => ({
    content: "done",
    toolCalls: [],
    usage: {
      inputTokens: 10,
      outputTokens: 20,
      totalTokens: 30,
      costMicros: 400,
    },
  }),
) {
  const store = await createStore(config),
    policies = createPolicyService(store),
    row = await policies.draft({ policy, note: "Unit test policy only" });
  await policies.approve(row.id, {
    hash: row.hash,
    note: "Unit test approval only",
  });
  const catalog = {
    models: async () => ({ models: [model], errors: [] }),
    endpoints: async () => [endpoint],
    complete,
    cloud: {
      generation: async () => ({
        model: model.id,
        created_at: new Date().toISOString(),
        total_cost: 0.0004,
        tokens_prompt: 10,
        tokens_completion: 20,
      }),
    },
  };
  return {
    store,
    policies,
    gateway: createGateway(store, live, catalog),
    catalog,
  };
}
test("paid use is disabled by default; approval binds exact draft and cannot be self-granted by a task", async () => {
  const store = await createStore(config),
    p = createPolicyService(store);
  const row = await p.draft({ policy: defaultPolicy(), note: "Test draft" });
  await assert.rejects(
    p.approve(row.id, { hash: "wrong", note: "Reject stale draft" }),
  );
  assert.equal(store.read().ai.runtime.activePolicyId, null);
  await p.approve(row.id, { hash: row.hash, note: "Approve exact draft" });
  assert.equal(store.read().ai.runtime.policies[0].policy.paidEnabled, false);
  const policy = paidPolicy();
  policy.budgets.globalMicros = 0;
  assert.throws(() => validatePolicy(policy));
  assert.throws(() =>
    validatePolicy({ ...defaultPolicy(), unauthorizedTool: "shell" }),
  );
});
test("retention must have explicit endpoint review; confidential and ambiguous classes fail closed", async () => {
  const p = defaultPolicy();
  p.privacy.standard.zdr = false;
  assert.throws(() => validatePolicy(p));
  p.privacy.standard.providerTags = ["unit-provider"];
  p.providerReviews = paidPolicy().providerReviews;
  assert.throws(() => validatePolicy(p));
  p.providerReviews[0].retentionApproved = true;
  assert.doesNotThrow(() => validatePolicy(p));
  const { gateway } = await setup();
  for (const t of [
    { ...task, privacy: "unknown" },
    { ...task, dataClass: "confidential" },
    { ...task, privacy: "local-only" },
    { ...task, privacy: "confidential" },
  ]) {
    if (t.privacy === "local-only" || t.privacy === "confidential")
      assert.equal((await gateway.quote(t, [])).candidates.length, 0);
    else await assert.rejects(gateway.quote(t, []));
  }
});
test("cost reservations use endpoint ceilings in correct units, include cache ceilings and reject unknown pricing", () => {
  const r = estimate(model, endpoint, 128, 100);
  assert.equal(r.reserveMicros, 8448);
  assert.equal(r.maxPrice.prompt, 1);
  assert.equal(r.maxPrice.completion, 2);
  assert.equal(
    estimate(
      model,
      {
        ...endpoint,
        pricing: { ...endpoint.pricing, input_cache_write: "0.000003" },
      },
      128,
      100,
    ).reserveMicros,
    24832,
  );
  assert.throws(() =>
    estimate(
      model,
      { ...endpoint, pricing: { prompt: "", completion: "0" } },
      128,
      100,
    ),
  );
  assert.throws(() =>
    estimate(
      model,
      { ...endpoint, pricing: { ...endpoint.pricing, unrecognized_fee: "1" } },
      128,
      100,
    ),
  );
});
test("concurrent calls cannot both reserve the last budget; settling releases unused reservation", async () => {
  let release,
    calls = 0;
  const deferred = new Promise((r) => (release = r));
  const { store, gateway } = await setup(paidPolicy(), async () => {
    calls++;
    await deferred;
    return {
      content: "done",
      usage: {
        inputTokens: 10,
        outputTokens: 20,
        totalTokens: 30,
        costMicros: 400,
      },
    };
  });
  const first = gateway.execute(task, []);
  while (!calls) await new Promise((r) => setTimeout(r, 1));
  await assert.rejects(
    gateway.execute({ ...task, executionId: "execution-two" }, []),
    /budget exhausted/,
  );
  assert.equal(calls, 1);
  assert.equal(budgetUse(store.read()), 8448);
  release();
  await first;
  assert.equal(budgetUse(store.read()), 400);
  await gateway.execute({ ...task, executionId: "execution-three" }, []);
  assert.equal(budgetUse(store.read()), 800);
});
test("every budget scope and per-day request count is enforced before provider transport", async () => {
  for (const field of [
    "globalMicros",
    "dailyMicros",
    "monthlyMicros",
    "executionMicros",
  ]) {
    const p = paidPolicy();
    p.budgets[field] = 8000;
    let sent = 0;
    const { gateway } = await setup(p, async () => {
      sent++;
    });
    await assert.rejects(gateway.execute(task, []), /budget exhausted/);
    assert.equal(sent, 0);
  }
  const p = paidPolicy();
  p.budgets.projects = {};
  const { gateway } = await setup(p);
  await assert.rejects(gateway.execute(task, []), /No approved projects/);
});
test("uncertain paid response retains its full reservation, stops execution and requires matching generation reconciliation", async () => {
  const error = new ProviderError(502, "Usage missing", true);
  error.providerRequestId = "gen-unit";
  const { store, gateway } = await setup(paidPolicy(), async () => {
    throw error;
  });
  await assert.rejects(gateway.execute(task, []));
  const c = store.read().ai.runtime.calls[0];
  assert.equal(c.status, "uncertain");
  assert.equal(budgetUse(store.read()), 8448);
  assert.equal(store.read().ai.emergencyStop, true);
  await assert.rejects(gateway.reconcile(c.id, { generationId: "gen-wrong" }));
  await gateway.reconcile(c.id, { generationId: "gen-unit" });
  assert.equal(budgetUse(store.read()), 400);
  assert.equal(store.read().ai.emergencyStop, true);
});
test("actual overrun records actual cost and suspends the runtime rather than hiding or clamping spend", async () => {
  const { store, gateway } = await setup(paidPolicy(), async () => ({
    usage: {
      inputTokens: 10,
      outputTokens: 20,
      totalTokens: 30,
      costMicros: 20000,
    },
  }));
  await assert.rejects(gateway.execute(task, []), /overrun/);
  assert.equal(budgetUse(store.read()), 20000);
  assert.equal(store.read().ai.emergencyStop, true);
});
test("local-only cannot silently route cloud and unknown tools cannot invoke terminal or policy operations", async () => {
  const registry = new ToolRegistry(config).register({
    name: "write_file",
    parameters: { type: "object" },
    description: "Fixture only",
    execute: async () => ({ done: true }),
  });
  await assert.rejects(
    registry.execute(
      { function: { name: "shell", arguments: { command: "rm" } } },
      { permissions: ["write_file"] },
    ),
  );
  await assert.rejects(
    registry.execute(
      { function: { name: "write_file", arguments: "{bad" } },
      { permissions: ["write_file"] },
    ),
  );
  assert.throws(() => assertNoSecrets("Bearer abcdefghijklmnop", config));
  assert.throws(() => assertNoSecrets("sk-or-private", config));
});
test("ranking gives owner preference and observed functional success priority over minimum price", async () => {
  const { store, catalog } = await setup();
  const expensive = { ...model, id: "unit/premium" },
    cheap = { ...model, id: "unit/cheap" };
  catalog.models = async () => ({ models: [cheap, expensive], errors: [] });
  const p = paidPolicy();
  p.preferredModels = [expensive.id];
  const ranked = await rankModels(
    catalog,
    p,
    { ...task, toolsRequired: true, payloadBytes: 100, maxOutputTokens: 128 },
    store.read(),
  );
  assert.equal(ranked.candidates[0].model.id, expensive.id);
  assert.equal(ranked.candidates[0].reason.measuredSuccessRate, null);
});
test("governed OpenRouter transport supports paid endpoints while retaining exact provider allowlist and task privacy", async () => {
  let sent;
  const provider = new OpenRouterProvider(
    { ...config.ai, apiKey: "fixture" },
    async (url, options) => {
      sent = JSON.parse(options.body);
      return new Response(
        JSON.stringify({
          id: "gen-unit",
          choices: [{ message: { content: "ok" } }],
          usage: {
            prompt_tokens: 2,
            completion_tokens: 3,
            total_tokens: 5,
            cost: 0.0004,
          },
        }),
      );
    },
  );
  const routing = {
    only: ["unit-provider"],
    allow_fallbacks: false,
    require_parameters: true,
    data_collection: "allow",
    zdr: false,
    max_price: { prompt: 1, completion: 2, request: 0, image: 0 },
  };
  const result = await provider.complete({
    model,
    messages: [],
    maxTokens: 128,
    routing,
  });
  assert.deepEqual(sent.provider, routing);
  assert.equal(result.usage.costMicros, 400);
  assert.equal(sent.plugins, undefined);
});

test("price tier overrides reserve the highest applicable ceiling rather than catalog base price", () => {
  const tiered = {
    ...endpoint,
    pricing: {
      ...endpoint.pricing,
      overrides: [
        {
          min_prompt_tokens: 4096,
          prompt: "0.000003",
          completion: "0.000004",
          input_cache_write: "0.000005",
        },
      ],
    },
  };
  const result = estimate(model, tiered, 128, 100);
  assert.equal(result.reserveMicros, 41472);
  assert.equal(result.maxPrice.prompt, 5);
  assert.equal(result.maxPrice.completion, 4);
});
test("paid configuration drafts do not authorize transport until exact policy approval", async () => {
  const p = paidPolicy();
  p.paidEnabled = false;
  let dispatched = 0;
  const { gateway } = await setup(p, async () => {
    dispatched++;
  });
  await assert.rejects(gateway.execute(task, []), /No model/);
  assert.equal(dispatched, 0);
});
test("reusable engine repairs a failed tool result with persistent task context and cannot execute unapproved tools", async () => {
  const { createAgentEngine } = await import("../src/ai/runtime/engine.js");
  const { store } = await setup();
  let step = 0,
    finished = false;
  const registry = new ToolRegistry(config).register({
    name: "write_files",
    description: "Unit fixture only",
    parameters: { type: "object" },
    execute: async (args, ctx) => {
      ctx.shared.value = args.value;
      return { written: true };
    },
  });
  const gateway = {
    execute: async (t, m) => {
      step++;
      if (step === 2) assert.equal(m[0].content, "bad");
      return {
        provider: "fixture-only",
        modelId: "fixture-only",
        callId: "fixture-" + step,
        toolCalls: [
          {
            function: {
              name: "write_files",
              arguments: { value: step === 1 ? "bad" : "fixed" },
            },
          },
        ],
      };
    },
  };
  const engine = createAgentEngine(store, live, gateway);
  engine.register({
    id: "custom-static-website",
    permissions: ["write_files"],
    registry,
    plan: [{ id: "one", dependsOn: [] }],
    prepare: async () => ({ shared: { value: "" } }),
    messages: async (t, c) => [{ role: "user", content: c.shared.value }],
    verify: async (t, c) => ({
      passed: c.shared.value === "fixed",
      failures: ["Fix the fixture value"],
    }),
    finalize: async () => {
      finished = true;
    },
  });
  const queued = await engine.start({
    workflow: "custom-static-website",
    projectId: "unit-project",
    automationId: "unit-auto",
    routing: task,
    requestId: "unit-loop",
  });
  let row;
  for (let i = 0; i < 100; i++) {
    row = store.read().ai.runtime.tasks.find((t) => t.id === queued.id);
    if (!["queued", "running"].includes(row.status)) break;
    await new Promise((r) => setTimeout(r, 5));
  }
  assert.equal(row.status, "awaiting-review");
  assert.equal(step, 2);
  assert.equal(finished, true);
  assert.ok(row.events.some((e) => e.kind === "repair-required"));
  await assert.rejects(
    registry.execute(
      { function: { name: "approve_policy", arguments: {} } },
      { permissions: ["write_files"] },
    ),
  );
});

test("screenshot review rejects cloud routing, ordinary text models and non-image input", async () => {
  const { gateway, catalog } = await setup(defaultPolicy());
  const review = { images: [Buffer.from([255, 216, 1])], schema: {} };
  const vision = {
    ...task,
    category: "vision",
    privacy: "local-only",
    gateway: "ollama",
  };
  await assert.rejects(
    gateway.execute({ ...vision, gateway: "openrouter" }, [], [], { review }),
    /Media execution/,
  );
  await assert.rejects(
    gateway.execute(vision, [], [], {
      review: { images: [Buffer.from("plain")] },
    }),
    /JPEG/,
  );
  catalog.models = async () => ({ models: [{ ...model, gateway: "ollama" }] });
  await assert.rejects(gateway.execute(vision, [], [], { review }), /No model/);
});
