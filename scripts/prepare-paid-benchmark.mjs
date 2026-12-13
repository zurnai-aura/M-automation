import { writeFile, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { normalizeModel } from "../apps/api/src/ai/models.js";
import { estimate } from "../apps/api/src/ai/runtime/costs.js";
import { defaultPolicy } from "../apps/api/src/ai/runtime/state.js";
// Proposal only: public metadata GETs. Never sends prompts, approves a policy, tops up or runs inference.
const raw = await (await fetch("https://openrouter.ai/api/v1/models")).json(),
  ids = ["anthropic/claude-sonnet-4.5", "openai/gpt-6.2-sol"],
  models = [];
for (const id of ids) {
  const data = raw.data.find((m) => m.id === id);
  if (!data)
    throw Error("Selected comparison model unavailable; refresh proposal");
  const model = normalizeModel(data),
    endpoints = await (
      await fetch("https://openrouter.ai/api/v1/models/" + id + "/endpoints")
    ).json();
  const options = [];
  for (const e of endpoints.data?.endpoints || []) {
    try {
      if (!e.supported_parameters?.includes("tools") || e.status !== 0)
        continue;
      const cost = estimate(model, e, 8192, 6000);
      if (cost.reserveMicros > 10000000) continue;
      options.push({
        tag: e.tag,
        provider: e.provider_name,
        context: e.context_length,
        pricing: e.pricing,
        cost,
      });
    } catch {}
  }
  options.sort(
    (a, b) =>
      Number(b.tag === id.split("/")[0]) - Number(a.tag === id.split("/")[0]) ||
      a.cost.reserveMicros - b.cost.reserveMicros,
  );
  if (!options.length)
    throw Error("No compatible priced endpoint for comparison model");
  models.push({
    id,
    endpoint: options[0],
    quality: "candidate for comparison, not a proven quality claim",
  });
}
const plans = models.flatMap((m) =>
  ["restaurant", "construction", "service"].map((benchmarkId) => ({
    modelId: m.id,
    endpointTag: m.endpoint.tag,
    benchmarkId,
    projectId: randomUUID(),
    runs: ["baseline", "revision"],
  })),
);
const policy = defaultPolicy();
Object.assign(policy, {
  paidEnabled: true,
  gateways: ["openrouter"],
  allowedModels: ids,
  preferredModels: ids,
  escalation: false,
  localFallback: false,
});
policy.limits = {
  maxSteps: 2,
  maxRequestsPerDay: 64,
  maxOutputTokens: 8192,
  timeoutMs: 180000,
};
policy.budgets = {
  globalMicros: 10000000,
  dailyMicros: 10000000,
  monthlyMicros: 10000000,
  executionMicros: 10000000,
  automations: { "production-v2": 10000000 },
  projects: Object.fromEntries(plans.map((p) => [p.projectId, 10000000])),
};
// Explicitly proposed reviews only; the owner must review and approve before this becomes effective.
policy.providerReviews = models.map((m) => ({
  tag: m.endpoint.tag,
  policyUrl:
    m.endpoint.tag === "openai"
      ? "https://developers.openai.com/api/docs/guides/your-data"
      : "https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html",
  reviewedAt: new Date().toISOString(),
  commercialUseApproved: true,
  retentionApproved: false,
  confidentialApproved: false,
  safeguards:
    "PROPOSED OWNER REVIEW ONLY. Synthetic website briefs; strict no-data-collection and ZDR. No real customer information. No provider policy or DPA verification is claimed by this proposal.",
}));
policy.privacy.standard.providerTags = models.map((m) => m.endpoint.tag);
const proposal = {
  createdAt: new Date().toISOString(),
  status: "PROPOSAL_ONLY_NOT_APPROVED",
  currency: "USD",
  maximumTotalSpend: 10,
  maximumCalls: 24,
  models,
  plans,
  proposedPolicy: policy,
  privacy:
    "Standard for synthetic context only; deny + ZDR retained. No retention relaxation.",
  scope:
    "two models × three identical synthetic briefs × baseline/revision; up to two model steps per run; no local substitution, top-ups, deployment, outreach or real customer data",
  estimation:
    "Conservative reservations use endpoint context/tier/cache ceilings. Actual usage is reconciled. The cap may stop the benchmark early; $10 is a ceiling, not an expected charge.",
};
await mkdir(".local/production-v2", { recursive: true });
await writeFile(
  ".local/production-v2/paid-benchmark-proposal.json",
  JSON.stringify(proposal, null, 2),
  { mode: 0o600 },
);
console.log(
  JSON.stringify({
    status: proposal.status,
    maximumTotalSpendUsd: 10,
    maximumCalls: 24,
    models: models.map((m) => ({
      id: m.id,
      endpoint: m.endpoint.tag,
      reservationPerCallUsd: m.endpoint.cost.reserveMicros / 1e6,
      heuristicEstimatePerCallUsd: m.endpoint.cost.estimateMicros / 1e6,
    })),
    inferenceRequestsSent: 0,
    policyActivated: false,
  }),
);
