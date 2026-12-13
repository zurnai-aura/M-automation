import { HttpError } from "../../middleware/errors.js";
const fail = (message) => {
  throw new HttpError(409, message);
};
function price(value) {
  const n =
    typeof value === "number" ||
    (typeof value === "string" && value.trim() !== "")
      ? Number(value)
      : NaN;
  if (!Number.isFinite(n) || n < 0) fail("Missing/invalid endpoint pricing");
  return n;
}
export function estimate(model, endpoint, outputTokens, payloadBytes) {
  if (
    !Number.isSafeInteger(endpoint.context_length) ||
    endpoint.context_length < 4096
  )
    fail("Unknown endpoint context");
  const p = endpoint.pricing || {};
  if (
    p.overrides !== undefined &&
    (!Array.isArray(p.overrides) || p.overrides.length > 20)
  )
    fail("Unsupported tier pricing");
  const tiers = [p, ...(p.overrides || [])];
  for (const tier of tiers) {
    if (!tier || typeof tier !== "object" || Array.isArray(tier))
      fail("Invalid price tier");
    for (const [k, v] of Object.entries(tier)) {
      if (k === "overrides") continue;
      if (k === "min_prompt_tokens") {
        if (!Number.isSafeInteger(v) || v < 0)
          fail("Invalid price tier threshold");
        continue;
      }
      if (
        ![
          "prompt",
          "completion",
          "request",
          "discount",
          "web_search",
          "image",
          "audio",
          "audio_output",
          "internal_reasoning",
        ].includes(k) &&
        !k.startsWith("input_cache") &&
        price(v) !== 0
      )
        fail("Unsupported pricing dimension");
      if (k === "internal_reasoning" && price(v) !== 0)
        fail("Separate reasoning pricing is not implemented");
    }
  }
  const input = Math.max(...tiers.map((t) => price(t.prompt ?? p.prompt))),
    output = Math.max(...tiers.map((t) => price(t.completion ?? p.completion))),
    request = Math.max(
      ...tiers.map((t) => (t.request === undefined ? 0 : price(t.request))),
    );
  const cache = Math.max(
    input,
    ...tiers.flatMap((t) =>
      Object.entries(t)
        .filter(([k]) => k.startsWith("input_cache"))
        .map(([, v]) => price(v)),
    ),
  );
  if (
    outputTokens >
      (endpoint.max_completion_tokens ||
        model.maxCompletionTokens ||
        outputTokens) ||
    payloadBytes + 4096 + outputTokens > endpoint.context_length
  )
    fail("Task exceeds conservative context/output limits");
  const reserveMicros = Math.ceil(
    (endpoint.context_length * cache + outputTokens * output + request) * 1e6,
  );
  if (!Number.isSafeInteger(reserveMicros))
    fail("Price exceeds safe numeric range");
  return {
    reserveMicros,
    estimateMicros: Math.ceil(
      (Math.ceil(payloadBytes / 3) * cache + outputTokens * output + request) *
        1e6,
    ),
    inputTokenUpperBound: endpoint.context_length,
    maxPrice: {
      prompt: cache * 1e6,
      completion: output * 1e6,
      request,
      image: 0,
    },
    basis:
      "reservation uses full endpoint context at maximum input/cache price plus capped output; estimate is heuristic",
  };
}
export function budgetUse(s, filter = () => true) {
  const rows = s.ai.runtime.calls.filter(filter);
  return rows.reduce(
    (sum, c) =>
      sum +
      (c.status === "settled"
        ? c.usage.costMicros
        : ["reserved", "inflight", "uncertain"].includes(c.status)
          ? c.reservedMicros
          : 0),
    0,
  );
}
export function assertBudget(s, policy, call) {
  if (call.reservedMicros > 0 && !policy.paidEnabled)
    fail("Paid usage is disabled");
  const calls = s.ai.runtime.calls;
  if (calls.some((c) => c.status === "uncertain"))
    fail("Uncertain usage retains reservations; reconcile first");
  const now = call.createdAt,
    day = now.slice(0, 10),
    month = now.slice(0, 7);
  const legacy = s.ai.attempts.filter(
    (a) => !a.runtimeCallId && a.mode === "openrouter",
  );
  const legacySpend = (filter) =>
    legacy.filter(filter).reduce((n, a) => n + (a.usage?.costMicros || 0), 0);
  const scopes = [
    [
      "global",
      policy.budgets.globalMicros,
      () => true,
      legacySpend(() => true),
    ],
    [
      "daily",
      policy.budgets.dailyMicros,
      (c) => c.createdAt.startsWith(day),
      legacySpend((a) => a.startedAt.startsWith(day)),
    ],
    [
      "monthly",
      policy.budgets.monthlyMicros,
      (c) => c.createdAt.startsWith(month),
      legacySpend((a) => a.startedAt.startsWith(month)),
    ],
    [
      "execution",
      policy.budgets.executionMicros,
      (c) => c.executionId === call.executionId,
      0,
    ],
  ];
  for (const [k, id] of [
    ["automations", call.automationId],
    ["projects", call.projectId],
  ]) {
    if (call.reservedMicros > 0 && !Object.hasOwn(policy.budgets[k] || {}, id))
      fail(`No approved ${k} budget for this scope`);
    scopes.push([
      k,
      Object.hasOwn(policy.budgets[k] || {}, id) ? policy.budgets[k][id] : 0,
      (c) => c[k === "automations" ? "automationId" : "projectId"] === id,
      0,
    ]);
  }
  for (const [name, limit, filter, other] of scopes)
    if (budgetUse(s, filter) + other + call.reservedMicros > limit)
      fail(`${name} AI budget exhausted`);
  if (
    calls.filter((c) => c.createdAt.startsWith(day)).length >=
    policy.limits.maxRequestsPerDay
  )
    throw new HttpError(429, "Runtime daily request limit reached");
}
