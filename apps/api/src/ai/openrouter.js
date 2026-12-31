import { HttpError } from "../middleware/errors.js";
import { normalizeModel } from "./models.js";
export class ProviderError extends HttpError {
  constructor(status, code, uncertain = false) {
    super(status, code);
    this.code = code;
    this.uncertain = uncertain;
  }
}
const BASE = "https://openrouter.ai/api/v1";
async function boundedJson(response, maxBytes) {
  if (Number(response.headers.get("content-length")) > maxBytes)
    throw new ProviderError(502, "Provider response too large", true);
  const reader = response.body.getReader();
  let total = 0;
  const chunks = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new ProviderError(502, "Provider response too large", true);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new ProviderError(502, "Provider returned invalid JSON", true);
  }
}
export class OpenRouterProvider {
  constructor(config, fetchImpl = fetch) {
    this.config = config;
    this.fetch = fetchImpl;
    this.id = "openrouter";
  }
  async json(
    path,
    { signal, body, authenticate = true, maxBytes = 3000000 } = {},
  ) {
    if (authenticate && !this.config.apiKey)
      throw new ProviderError(409, "OpenRouter key is not configured");
    let response;
    try {
      response = await this.fetch(BASE + path, {
        method: body ? "POST" : "GET",
        redirect: "error",
        signal: AbortSignal.any([
          AbortSignal.timeout(this.config.timeoutMs),
          ...(signal ? [signal] : []),
        ]),
        headers: {
          ...(authenticate
            ? { Authorization: `Bearer ${this.config.apiKey}` }
            : {}),
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    } catch {
      throw new ProviderError(
        502,
        "Provider request interrupted or unreachable",
        Boolean(body),
      );
    }
    if (!response.ok) {
      let suffix = "";
      if (response.status === 404) {
        try {
          const failure = await boundedJson(response, 20000);
          if (
            /data policy|privacy|data collection|retention|zdr/i.test(
              failure.error?.message || "",
            )
          )
            suffix = ": no endpoint matches the required privacy policy";
          else if (/no endpoints/i.test(failure.error?.message || ""))
            suffix = ": no eligible endpoint is available";
        } catch {
          /* Do not return or log upstream bodies. */
        }
      } else await response.body?.cancel();
      const known = [401, 402, 403, 404, 429].includes(response.status);
      throw new ProviderError(
        response.status === 401 ? 401 : response.status === 429 ? 429 : 502,
        `OpenRouter HTTP ${response.status}${suffix}`,
        Boolean(body) && !known,
      );
    }
    const data = await boundedJson(response, maxBytes);
    if (data.error)
      throw new ProviderError(
        502,
        "Provider returned an error payload",
        Boolean(body),
      );
    return data;
  }
  async listModels({ allModalities = false } = {}) {
    const result = await this.json(
      allModalities ? "/models?output_modalities=all" : "/models",
      { authenticate: false },
    );
    if (!Array.isArray(result.data))
      throw new ProviderError(502, "Invalid model catalog");
    return result.data
      .filter((m) => m && typeof m.id === "string" && m.id.length < 250)
      .map(normalizeModel);
  }
  async listEndpoints(modelId) {
    if (!/^[a-zA-Z0-9._:-]+\/[a-zA-Z0-9._:-]+$/.test(modelId))
      throw new ProviderError(400, "Invalid catalog model ID");
    const result = await this.json(
      `/models/${modelId.split("/").map(encodeURIComponent).join("/")}/endpoints`,
      { authenticate: false },
    );
    if (!Array.isArray(result.data?.endpoints))
      throw new ProviderError(502, "Invalid endpoint catalog");
    return result.data.endpoints;
  }
  async generation(id) {
    if (typeof id !== "string" || !/^gen-[a-zA-Z0-9-]{1,180}$/.test(id))
      throw new ProviderError(400, "Invalid generation reference");
    return (await this.json("/generation?id=" + encodeURIComponent(id))).data;
  }
  async status() {
    const result = await this.json("/key");
    const d = result.data || {};
    // Never return upstream label, key prefix, account identifiers or raw error bodies.
    const number = (v) =>
      typeof v === "number" && Number.isFinite(v) ? v : null;
    let credits = null;
    try {
      const account = (await this.json("/credits")).data;
      if (
        typeof account?.total_credits === "number" &&
        typeof account?.total_usage === "number" &&
        Number.isFinite(account.total_credits) &&
        Number.isFinite(account.total_usage)
      )
        credits = Math.max(0, account.total_credits - account.total_usage);
    } catch {
      /* Some keys cannot read account-wide credit metadata. Never infer a balance. */
    }
    return {
      connected: true,
      keyLimitUsd: number(d.limit),
      keyRemainingUsd: number(d.limit_remaining),
      keyUsageUsd: number(d.usage),
      isFreeTier: typeof d.is_free_tier === "boolean" ? d.is_free_tier : null,
      freeRequestsRemaining: number(d.free_model_daily_requests?.remaining),
      freeRequestsLimit: number(d.free_model_daily_requests?.limit),
      accountCreditsUsd: credits,
      creditsNote:
        credits === null
          ? "Account credits unavailable; key allowance is not account balance."
          : "Read-only account credits; no top-up or purchase is performed.",
    };
  }
  async complete({
    model,
    messages,
    maxTokens,
    signal,
    tools,
    toolChoice,
    lowReasoning = false,
    routing,
  }) {
    if (
      tools &&
      ((!model.isFree && !routing) ||
        !model.supportedParameters?.includes("tools"))
    )
      throw new ProviderError(
        409,
        "Model does not support verified free tool calling",
        false,
      );
    const result = await this.json("/chat/completions", {
      signal,
      body: {
        model: model.id,
        messages,
        max_tokens: Math.min(maxTokens, model.maxCompletionTokens || maxTokens),
        stream: false,
        ...(lowReasoning === true ? { reasoning: { effort: "low" } } : {}),
        ...(tools ? { tools, tool_choice: toolChoice || "auto" } : {}),
        provider: routing || {
          allow_fallbacks: false,
          require_parameters: true,
          data_collection: "deny",
          zdr: true,
          max_price: { prompt: 0, completion: 0, request: 0, image: 0 },
        },
        // Only explicitly supplied engine-owned tools; no hosted tools/search/BYOK.
      },
      maxBytes: 200000,
    });
    const usage = result.usage;
    const tokensValid =
      usage &&
      ["prompt_tokens", "completion_tokens", "total_tokens"].every(
        (k) => Number.isSafeInteger(usage[k]) && usage[k] >= 0,
      );
    const costValid =
      usage &&
      typeof usage.cost === "number" &&
      Number.isFinite(usage.cost) &&
      usage.cost >= 0;
    const content = result.choices?.[0]?.message?.content;
    if (
      !tokensValid ||
      !costValid ||
      !Number.isSafeInteger(Math.ceil(usage.cost * 1e6))
    ) {
      const error = new ProviderError(
        502,
        "Usage or cost missing; reconciliation required",
        true,
      );
      if (
        typeof result.id === "string" &&
        /^gen-[a-zA-Z0-9-]{1,180}$/.test(result.id)
      )
        error.providerRequestId = result.id;
      throw error;
    }
    return {
      content: typeof content === "string" ? content : "",
      ...(tools
        ? { toolCalls: result.choices?.[0]?.message?.tool_calls || [] }
        : {}),
      providerRequestId:
        typeof result.id === "string" ? result.id.slice(0, 200) : null,
      reportedModel:
        typeof result.model === "string" ? result.model.slice(0, 250) : null,
      usage: {
        inputTokens: usage.prompt_tokens,
        outputTokens: usage.completion_tokens,
        totalTokens: usage.total_tokens,
        reasoningTokens: Number.isSafeInteger(
          usage.completion_tokens_details?.reasoning_tokens,
        )
          ? usage.completion_tokens_details.reasoning_tokens
          : 0,
        costMicros: Math.ceil(usage.cost * 1e6),
      },
    };
  }
}
