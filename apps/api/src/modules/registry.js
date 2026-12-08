import { auditFeed } from "./feed-audit.js";
import { portfolioSummary } from "../portfolio/analytics.js";
import { HttpError } from "../middleware/errors.js";
export function createModuleRegistry(surveyEngine) {
  return [
    {
      id: "feed-audit",
      name: "Lokale productfeed-audit",
      experimentId: "feed-quality",
      execution: "local",
      estimatedCostCents: 0,
      run: async ({ input }) => {
        if (input?.consent !== true)
          throw new HttpError(400, "Confirm permission to process this CSV");
        if (Object.keys(input).some((k) => !["csv", "consent"].includes(k)))
          throw new HttpError(400, "Unknown audit field");
        return auditFeed(input.csv);
      },
    },
    {
      id: "portfolio-review",
      name: "Portfolio review",
      execution: "local",
      estimatedCostCents: 0,
      run: async ({ store }) => portfolioSummary(store.read().portfolio),
    },
    {
      id: "survey-discovery",
      name: "Survey discovery · mock",
      experimentId: "survey-pilot",
      execution: "local",
      estimatedCostCents: 0,
      run: async () => surveyEngine.run(),
    },
  ];
}
