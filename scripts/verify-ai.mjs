import { mkdir, writeFile } from "node:fs/promises";
import { readConfig } from "../apps/api/src/config/env.js";
import { createStore } from "../apps/api/src/db/store.js";
import { createAIService } from "../apps/api/src/ai/service.js";
import { OpenRouterProvider } from "../apps/api/src/ai/openrouter.js";
// Explicit live smoke test, synthetic input only, verified-free models, no paid opt-in.
const config = readConfig({
  ...process.env,
  AI_MODE: "openrouter",
  STORAGE: "mongodb",
  MONGODB_URI: process.env.AI_VERIFY_MONGODB_URI || process.env.MONGODB_URI,
});
let store;
try {
  if (!config.ai.apiKey)
    throw new Error("Add OPENROUTER_API_KEY to the ignored root .env file");
  store = await createStore(config);
  let inferenceCalls = 0;
  const syntheticException =
    process.env.AI_VERIFY_SYNTHETIC_RETENTION === "true";
  // Test-only, one-shot exception. Production provider always enforces deny + ZDR.
  const testFetch = async (url, options) => {
    if (options.method === "POST") {
      if (++inferenceCalls > 1)
        throw new Error("Single approved test exhausted");
      const payload = JSON.parse(options.body);
      const context = JSON.parse(payload.messages.at(-1).content);
      if (
        context.privacy !== "synthetic" ||
        !context.need.startsWith("SYNTHETIC:")
      )
        throw new Error("Only fixed synthetic verification input permitted");
      if (syntheticException) {
        payload.provider.data_collection = "allow";
        payload.provider.zdr = false;
        payload.reasoning = { enabled: false };
        options = { ...options, body: JSON.stringify(payload) };
      }
    }
    return fetch(url, options);
  };
  const service = createAIService(store, config, {
    provider: new OpenRouterProvider(config.ai, testFetch),
  });
  const connection = await service.connection();
  const models = await service.models(true);
  const free = models.filter((m) => m.isFree);
  if (process.env.AI_VERIFY_MODEL)
    await service.assign("sales", {
      primaryModel: process.env.AI_VERIFY_MODEL,
      fallbackModels: [],
      enabled: true,
    });
  const evidenceId = `synthetic-verify-${Date.now()}`;
  await store.mutate((s) =>
    s.portfolio.evidence.push({
      id: evidenceId,
      experimentId: "feed-quality",
      kind: "market-signal",
      note: "SYNTHETIC connection test: a fictional bureau requests a limited CSV audit. This is not a real lead or demand evidence.",
      sourceUrl: null,
      createdAt: new Date().toISOString(),
    }),
  );
  const task = await service.runBrief({
    experimentId: "feed-quality",
    need: "SYNTHETIC: prepare an internal limited CSV-audit pilot brief. There is no customer, no sale and no permission to contact anyone.",
    complexity: "simple",
    privacy: "synthetic",
    evidenceIds: [evidenceId],
    requestId: evidenceId,
    maxIterations: 1,
  });
  const usage = (await service.overview()).usage.live.day;
  const report = {
    checkedAt: new Date().toISOString(),
    connected: connection.connected,
    freeModels: free.length,
    modelId: task.modelId,
    taskId: task.taskId,
    costMicrosUsd: usage.costMicros,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    status: "draft-only",
    externalActions: false,
    ownerApprovedSyntheticRetentionTest: syntheticException,
  };
  await mkdir(".local", { recursive: true });
  await writeFile(
    ".local/ai-verification.json",
    JSON.stringify(report, null, 2),
    { mode: 0o600 },
  );
  console.log(JSON.stringify(report));
} catch (error) {
  // Our own stable messages only. Never log upstream response bodies, headers or keys.
  console.error(
    error.status
      ? `Live AI verification blocked: ${error.message}`
      : "Live AI verification failed. Check local configuration and MongoDB.",
  );
  process.exitCode = 1;
} finally {
  await store?.close();
}
