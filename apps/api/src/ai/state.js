export const agentRoles = [
  ["strategy", "Strategy Agent"],
  ["market-research", "Market Research Agent"],
  ["lead-generation", "Lead Generation Agent"],
  ["sales", "Sales Agent"],
  ["project-manager", "Project Manager Agent"],
  ["design", "Design Agent"],
  ["development", "Development Agent"],
  ["qa", "Quality Assurance Agent"],
  ["finance", "Finance Agent"],
];
export function createAIState() {
  return {
    schemaVersion: 1,
    emergencyStop: false,
    stopReason: null,
    stopEpoch: 0,
    assignments: Object.fromEntries(
      agentRoles.map(([id]) => [
        id,
        { primaryModel: null, fallbackModels: [], enabled: id === "sales" },
      ]),
    ),
    demoEvidence: [
      {
        id: "ai-demo-feed-need",
        experimentId: "feed-quality",
        kind: "synthetic-fixture",
        note: "SYNTHETISCH: een fictief bureau wil een beperkte exportcontrole. Geen echte klant, vraag of omzet.",
        sourceUrl: null,
      },
    ],
    attempts: [],
    tasks: [],
    approvals: [],
    memories: [],
    settingsHistory: [],
  };
}
