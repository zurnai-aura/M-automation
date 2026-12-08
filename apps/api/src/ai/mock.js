import { normalizeModel } from "./models.js";
export class MockAIProvider {
  constructor() {
    this.id = "mock";
  }
  async listModels() {
    return [
      normalizeModel({
        id: "mock/brief:free",
        name: "Mock pilotbrief (no inference)",
        context_length: 16000,
        pricing: { prompt: "0", completion: "0" },
        architecture: {
          input_modalities: ["text"],
          output_modalities: ["text"],
        },
        supported_parameters: ["max_tokens", "reasoning"],
      }),
    ];
  }
  async status() {
    return {
      connected: false,
      mock: true,
      accountCreditsUsd: null,
      keyRemainingUsd: null,
      creditsNote: "Mock mode makes no external API requests.",
    };
  }
  async complete({ messages, signal }) {
    if (signal?.aborted) throw new Error("Aborted");
    const input = JSON.parse(messages.at(-1).content);
    return {
      content: JSON.stringify({
        summary:
          "Concept op basis van aangeleverd bewijs; betaalbereidheid nog te toetsen.",
        need: input.need,
        evidenceIds: input.evidence.map((e) => e.id),
        deliverables: [
          "Controle van vooraf afgesproken export",
          "Menselijk gecontroleerde herstelkaart",
        ],
        exclusions: [
          "Geen volledige certificering",
          "Geen productieaanpassingen of opbrengstgarantie",
        ],
        questions: [
          "Welke bestaande gratis controle lost dit nog niet op?",
          "Welk resultaat rechtvaardigt de pilotprijs?",
        ],
        nextStep:
          "Eigenaar beoordeelt scope en kiest een geautoriseerde contactroute.",
      }),
      reportedModel: "mock/brief:free",
      providerRequestId: null,
      usage: {
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        reasoningTokens: 0,
        costMicros: 0,
      },
    };
  }
}
