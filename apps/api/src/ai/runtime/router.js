import { classify } from "./policy.js";
import { estimate } from "./costs.js";
import { HttpError } from "../../middleware/errors.js";
export async function rankModels(
  catalog,
  policy,
  task,
  state,
  { budgetPreview = false } = {},
) {
  classify(task);
  if (!policy.categories.includes(task.category))
    throw new HttpError(403, "Task category is not permitted");
  const metadata = await catalog.models(),
    models = metadata.models.filter(
      (m) =>
        policy.gateways.includes(m.gateway) &&
        (!(policy.allowedModels || []).length ||
          policy.allowedModels.includes(m.id)) &&
        !/^openrouter\/|:(?:online|batch)$|^~/.test(m.id) &&
        m.outputModalities.every((x) => x === "text") &&
        (!task.modelId || m.id === task.modelId) &&
        (!task.gateway || m.gateway === task.gateway) &&
        !(task.privacy === "local-only" && m.gateway !== "ollama") &&
        m.inputModalities.includes("text") &&
        (task.category !== "vision" ||
          (m.gateway === "ollama" && m.inputModalities.includes("image"))) &&
        m.outputModalities.includes("text") &&
        m.supportedParameters.includes("max_tokens") &&
        (!task.toolsRequired || m.supportedParameters.includes("tools")),
    );
  // Bound endpoint lookups; explicit preferences and known history precede neutral capability heuristics.
  const preScore = (m) => {
    const pref = policy.preferredModels.indexOf(m.id),
      history = state.ai.runtime.benchmarks.filter(
        (b) => b.modelId === m.id && b.category === task.category,
      );
    return (
      (pref < 0 ? 0 : 1000 - pref * 10) +
      (history.length
        ? history.reduce(
            (s, b) =>
              s + (b.passed ? 40 : -40) - (b.humanInterventions || 0) * 5,
            0,
          ) / history.length
        : 0) +
      (task.category === "reasoning" &&
      m.supportedParameters.includes("reasoning")
        ? 10
        : 0)
    );
  };
  models.sort((a, b) => preScore(b) - preScore(a) || a.id.localeCompare(b.id));
  const ranked = [],
    rejected = [];
  for (const model of models.slice(0, task.modelId ? 1 : 12)) {
    let endpoints;
    try {
      endpoints = await catalog.endpoints(model);
    } catch {
      rejected.push({
        modelId: model.id,
        reason: "Endpoint metadata unavailable",
      });
      continue;
    }
    for (const endpoint of endpoints) {
      try {
        const rule =
            task.privacy === "local-only" ? null : policy.privacy[task.privacy],
          review = policy.providerReviews.find(
            (r) => r.tag === endpoint.tag && r.commercialUseApproved,
          );
        if (model.gateway === "openrouter") {
          if (
            !endpoint.tag ||
            (rule.providerTags.length &&
              !rule.providerTags.includes(endpoint.tag))
          )
            continue;
          if (
            task.privacy === "confidential" &&
            (!review?.confidentialApproved ||
              !rule.providerTags.includes(endpoint.tag))
          )
            continue;
        }
        const cost = estimate(
          model,
          endpoint,
          task.maxOutputTokens,
          task.payloadBytes,
        );
        if (
          cost.reserveMicros > 0 &&
          (!review || (!policy.paidEnabled && !budgetPreview))
        )
          continue;
        const routing =
          model.gateway === "openrouter"
            ? {
                only: [endpoint.tag],
                order: [endpoint.tag],
                allow_fallbacks: false,
                require_parameters: true,
                data_collection: rule.dataCollection,
                zdr: rule.zdr,
                max_price: cost.maxPrice,
              }
            : null;
        const history = state.ai.runtime.benchmarks.filter(
          (b) => b.modelId === model.id && b.category === task.category,
        );
        const measured = history.length
          ? history.reduce((n, b) => n + (b.passed ? 1 : 0), 0) / history.length
          : null;
        ranked.push({
          model,
          endpoint: {
            tag: endpoint.tag,
            provider_name: endpoint.provider_name,
            pricing: endpoint.pricing,
            context_length: endpoint.context_length,
            max_completion_tokens: endpoint.max_completion_tokens,
            supported_parameters: endpoint.supported_parameters,
          },
          routing,
          cost,
          score:
            preScore(model) +
            (endpoint.uptime_last_30m ?? 0) / 100 -
            (endpoint.latency_last_30m ?? 0) / 1000,
          reason: {
            ownerPreference: policy.preferredModels.includes(model.id),
            benchmarkSamples: history.length,
            measuredSuccessRate: measured,
            quality: "unmeasured unless separately benchmarked",
            costOptimization:
              "cost is a feasibility constraint, not the primary rank",
            commercialValueMicros: task.commercialValueMicros ?? null,
          },
        });
      } catch (error) {
        rejected.push({
          modelId: model.id,
          reason:
            error instanceof HttpError
              ? error.message
              : "Invalid endpoint metadata",
        });
      }
    }
  }
  ranked.sort(
    (a, b) =>
      b.score - a.score ||
      a.model.id.localeCompare(b.model.id) ||
      a.endpoint.tag.localeCompare(b.endpoint.tag),
  );
  return {
    candidates: ranked,
    unavailable: rejected,
    catalogErrors: metadata.errors,
  };
}
