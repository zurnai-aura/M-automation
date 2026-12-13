export function createRuntimeState() {
  return {
    schemaVersion: 1,
    policies: [],
    activePolicyId: null,
    calls: [],
    tasks: [],
    benchmarks: [],
    audit: [],
  };
}
export function defaultPolicy() {
  return {
    version: 1,
    paidEnabled: false,
    permissions: {
      workflows: ["custom-static-website"],
      tools: ["write_files"],
    },
    gateways: ["openrouter", "ollama"],
    providerReviews: [],
    privacy: {
      standard: { dataCollection: "deny", zdr: true, providerTags: [] },
      confidential: { dataCollection: "deny", zdr: true, providerTags: [] },
    },
    budgets: {
      globalMicros: 0,
      dailyMicros: 0,
      monthlyMicros: 0,
      executionMicros: 0,
      automations: {},
      projects: {},
    },
    limits: {
      maxSteps: 6,
      maxRequestsPerDay: 50,
      maxOutputTokens: 4096,
      timeoutMs: 180000,
    },
    categories: ["general", "coding", "reasoning", "vision", "image"],
    allowedModels: [],
    preferredModels: [],
    escalation: true,
    localFallback: true,
  };
}
