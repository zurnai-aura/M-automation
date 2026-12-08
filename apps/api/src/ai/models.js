import { HttpError } from "../middleware/errors.js";
export function normalizeModel(raw) {
  const prices =
    raw.pricing &&
    typeof raw.pricing === "object" &&
    !Array.isArray(raw.pricing)
      ? raw.pricing
      : {};
  const numeric = Object.values(prices).map((value) =>
    value === "" ||
    value === null ||
    !["number", "string"].includes(typeof value)
      ? NaN
      : Number(value),
  );
  const zeroPrices =
    "prompt" in prices &&
    "completion" in prices &&
    numeric.length >= 2 &&
    numeric.every((n) => Number.isFinite(n) && n === 0);
  return {
    id: String(raw.id),
    name:
      typeof raw.name === "string" ? raw.name.slice(0, 200) : String(raw.id),
    contextLength: Number.isSafeInteger(raw.context_length)
      ? raw.context_length
      : 0,
    maxCompletionTokens: raw.top_provider?.max_completion_tokens ?? null,
    inputModalities: raw.architecture?.input_modalities ?? [],
    outputModalities: raw.architecture?.output_modalities ?? [],
    supportedParameters: Array.isArray(raw.supported_parameters)
      ? raw.supported_parameters
      : [],
    pricing: prices,
    isFree:
      zeroPrices &&
      String(raw.id).endsWith(":free") &&
      !String(raw.id).startsWith("~"),
  };
}
export function selectModels(models, assignment, complexity, limit) {
  const eligible = models.filter(
    (m) =>
      m.isFree &&
      m.inputModalities.includes("text") &&
      m.outputModalities.includes("text") &&
      m.supportedParameters.includes("max_tokens") &&
      m.contextLength >= 8000 &&
      (m.maxCompletionTokens === null || m.maxCompletionTokens >= 64),
  );
  const ids = assignment.primaryModel
    ? [assignment.primaryModel, ...assignment.fallbackModels]
    : [];
  if (ids.length) {
    const selected = ids.map((id) => eligible.find((m) => m.id === id));
    if (selected.some((m) => !m))
      throw new HttpError(
        409,
        "Assigned model is unavailable, no longer verified free, or lacks required capabilities. Reassign it; no paid escalation will occur.",
      );
    return selected.slice(0, limit);
  }
  // Transparent capability heuristic, not a measured quality benchmark.
  return eligible
    .sort((a, b) => {
      if (complexity === "complex") {
        const reasoning =
          Number(b.supportedParameters.includes("reasoning")) -
          Number(a.supportedParameters.includes("reasoning"));
        if (reasoning) return reasoning;
      }
      return b.contextLength - a.contextLength || a.id.localeCompare(b.id);
    })
    .slice(0, limit);
}
