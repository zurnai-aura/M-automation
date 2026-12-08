// Hypotheses, never seeded revenue or invented customer evidence.
export function createPortfolioSeed() {
  const candidates = [
    [
      "feed-quality",
      "Productfeed QA voor kleine webshops",
      "feed-audit",
      "Een gecontroleerde herstelkaart op een aangeleverde export bespaart een bureau werk.",
      "Eerste betaalde audit; toets daarna terugkerende controles.",
    ],
    [
      "tender-brief",
      "Relevantiebrief voor niche-aanbestedingen",
      null,
      "Een kleine leverancier betaalt voor selectie en go/no-go context boven gratis zoekalerts.",
      "Eerst handmatig bewijs van bruikbare aanbestedingen en één betaalde pilot.",
    ],
    [
      "workflow-health",
      "API-contractbewaking voor integratiebureaus",
      null,
      "Een bureau betaalt voor vroegtijdig zicht op schemawijzigingen in geautoriseerde API-koppelingen.",
      "Eerst interviews en een betaalde read-only pilot; geen klantcredentials verzamelen.",
    ],
    [
      "survey-pilot",
      "Enquête-experiment",
      "survey-discovery",
      "Beter selecteren kan actieve bijverdiensten verbeteren, maar persoonlijke deelname schaalt beperkt.",
      "Parallel en begrensd; geen afhankelijkheid voor andere modellen.",
    ],
  ];
  return {
    schemaVersion: 1,
    experiments: candidates.map(
      ([id, name, moduleId, hypothesis, nextStep]) => ({
        id,
        name,
        moduleId,
        hypothesis,
        nextStep,
        stage: "proposed",
        budgetCents: 0,
        reviewAfterDays: 14,
        startedAt: null,
        stoppedAt: null,
        hourlyValueCents: 1500, // Explicit planning assumption, not a paid wage or actual expense.
      }),
    ),
    entries: [],
    evidence: [],
    timeEntries: [],
    decisions: [],
    runs: [],
    moduleSettings: {
      "feed-audit": true,
      "portfolio-review": true,
      "survey-discovery": true,
    },
  };
}
