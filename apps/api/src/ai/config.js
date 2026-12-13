export function readAIConfig(env = process.env) {
  const mode = env.AI_MODE || "mock";
  if (!["mock", "openrouter"].includes(mode))
    throw new Error("AI_MODE must be mock or openrouter");
  // Legacy Sales defaults remain conservative. Universal runtime policies authorize paid usage separately.
  if (env.AI_FREE_ONLY && !["true", "false"].includes(env.AI_FREE_ONLY))
    throw new Error(
      "AI_FREE_ONLY must be a boolean; paid permission is configured in Runtime policies",
    );
  function number(name, fallback, min, max, integer = true) {
    const n =
      env[name] === undefined || env[name] === ""
        ? fallback
        : Number(env[name]);
    if (
      !Number.isFinite(n) ||
      n < min ||
      n > max ||
      (integer && !Number.isSafeInteger(n))
    )
      throw new Error(`Invalid ${name}`);
    return n;
  }
  return {
    mode,
    freeOnly: true,
    apiKey: env.OPENROUTER_API_KEY?.trim() || "",
    dailyBudgetMicros: Math.floor(
      number("AI_DAILY_BUDGET_USD", 0, 0, 100, false) * 1e6,
    ),
    monthlyBudgetMicros: Math.floor(
      number("AI_MONTHLY_BUDGET_USD", 0, 0, 1000, false) * 1e6,
    ),
    maxRequestsPerDay: number("AI_MAX_REQUESTS_PER_DAY", 20, 1, 1000),
    maxRequestsPerTask: number("AI_MAX_REQUESTS_PER_TASK", 2, 1, 3),
    maxIterationsPerTask: number("AI_MAX_ITERATIONS_PER_TASK", 2, 1, 3),
    maxOutputTokens: number("AI_MAX_OUTPUT_TOKENS", 800, 64, 2000),
    timeoutMs: number("AI_REQUEST_TIMEOUT_MS", 20000, 1000, 60000),
  };
}
