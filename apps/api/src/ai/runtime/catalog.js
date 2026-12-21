import { OpenRouterProvider } from "../openrouter.js";
import { OllamaProductionProvider } from "../../production/model.js";
export function createCatalog(
  config,
  {
    cloud = new OpenRouterProvider({ ...config.ai, timeoutMs: 300000 }),
    fetchImpl = fetch,
  } = {},
) {
  const localUrl = "http://127.0.0.1:11435";
  let cached = null,
    expires = 0;
  return {
    cloud,
    async local() {
      const r = await fetchImpl(localUrl + "/api/tags", {
        redirect: "error",
        signal: AbortSignal.timeout(3000),
      });
      if (!r.ok) throw Error("Local catalog unavailable");
      const d = await r.json();
      return (d.models || [])
        .filter(
          (m) =>
            typeof m.name === "string" &&
            !m.name.includes(":cloud") &&
            !m.remote_model &&
            !m.remote_host,
        )
        .slice(0, 20)
        .map((m) => ({
          id: m.name,
          name: m.name,
          gateway: "ollama",
          contextLength: 16384,
          maxCompletionTokens: 4096,
          inputModalities: m.capabilities?.includes("vision")
            ? ["text", "image"]
            : ["text"],
          outputModalities: ["text"],
          supportedParameters: m.capabilities?.includes("tools")
            ? ["tools", "max_tokens"]
            : ["max_tokens"],
          pricing: { prompt: "0", completion: "0" },
          isFree: true,
          digest: m.digest,
          metadataNote:
            "Local context capped at 16384; capabilities reported by installed manifest",
        }));
    },
    async models(force = false) {
      if (!force && cached && Date.now() < expires) return cached;
      const [cloudResult, localResult] = await Promise.allSettled([
        cloud.listModels({ allModalities: true }),
        this.local(),
      ]);
      cached = {
        models: [
          ...(cloudResult.status === "fulfilled"
            ? cloudResult.value.map((m) => ({ ...m, gateway: "openrouter" }))
            : []),
          ...(localResult.status === "fulfilled" ? localResult.value : []),
        ],
        errors: [
          cloudResult.status === "rejected"
            ? "OpenRouter catalog unavailable"
            : null,
          localResult.status === "rejected"
            ? "Local catalog unavailable"
            : null,
        ].filter(Boolean),
        updatedAt: new Date().toISOString(),
      };
      expires = Date.now() + 60000;
      return cached;
    },
    async endpoints(model) {
      return model.gateway === "ollama"
        ? [
            {
              tag: "local",
              provider_name: "Ollama",
              context_length: model.contextLength,
              max_completion_tokens: model.maxCompletionTokens,
              pricing: model.pricing,
              supported_parameters: model.supportedParameters,
            },
          ]
        : cloud.listEndpoints(model.id);
    },
    async complete(candidate, args) {
      if (candidate.model.gateway === "openrouter")
        return cloud.complete({
          ...args,
          model: candidate.model,
          routing: candidate.routing,
        });
      return new OllamaProductionProvider(
        {
          localUrl,
          localModel: candidate.model.id,
          contextLength: candidate.model.contextLength,
        },
        fetchImpl,
      ).complete(args);
    },
  };
}
