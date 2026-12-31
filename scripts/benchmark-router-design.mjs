// Manual, synthetic-only comparison. Never load project files into model input.
import { examples } from "./design-examples.mjs";
import { OpenRouterProvider } from "../apps/api/src/ai/openrouter.js";
import { readAIConfig } from "../apps/api/src/ai/config.js";
import {
  freeBrief,
  freeMessages,
  freeSource,
} from "../apps/api/src/production/design/free.js";
import { mkdir, writeFile, appendFile } from "node:fs/promises";

import { benchmarkOptions } from "./router-design-policy.mjs";
const { relaxed, id, maxTokens, routing } = benchmarkOptions(
  process.argv.slice(2),
);
const root = ".local/router-design/" + Date.now();
const provider = new OpenRouterProvider({
  ...readAIConfig(),
  timeoutMs: 180000,
});
const model = (await provider.listModels()).find(
  (m) => m.id === id && m.isFree,
);
if (!model || !model.outputModalities.includes("text"))
  throw Error("Expected a verified free text model");
if (!relaxed) {
  const { data } = await provider.json("/endpoints/zdr", {
    authenticate: false,
    maxBytes: 8000000,
  });
  if (!data.some((e) => e.model_id === id && e.tag === "decart/fp4"))
    throw Error("No matching free ZDR endpoint");
}
await mkdir(".local/router-design", { recursive: true, mode: 0o700 });
await mkdir(root, { mode: 0o700 });
await writeFile(root + "/run.json", JSON.stringify({ id, maxTokens, relaxed }));
async function checkStop() {
  const state = await (
    await fetch("http://127.0.0.1:3001/api/ai/runtime")
  ).json();
  if (state.emergencyStop !== false) throw Error("Emergency stop");
}

console.log(root, id);
cases: for (const [image, input] of examples) {
  const brief = freeBrief(input, image);
  const dir = root + "/" + input.name + "/src";
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const sources = ["index.html", "style.css"].map((path) => ({
    path,
    missing: true,
  }));
  for (const source of sources) {
    const context = {};
    const messages = freeMessages(brief, context, sources, []);
    if (context.targetFile !== source.path) throw Error("Unexpected target");
    const start = Date.now();
    let result;

    try {
      await checkStop();

      result = await provider.complete({
        model,
        messages,
        maxTokens,
        lowReasoning: !relaxed,
        routing,
      });
    } catch (error) {
      await appendFile(
        root + "/metrics.jsonl",
        JSON.stringify({
          name: input.name,
          file: source.path,
          status:
            error.status ??
            (error.name === "TimeoutError" ? "timeout" : "failed"),
          uncertain: error.uncertain ?? true,
          ms: Date.now() - start,
        }) + "\n",
      );
      if (error.status !== 429) throw error;
      console.warn(input.name, source.path, "rate limited");
      process.exitCode = 1;
      if (input !== examples.at(-1)[1])
        await new Promise((resolve) => setTimeout(resolve, 30000));
      continue cases;
    }
    const metrics = {
      name: input.name,
      file: source.path,
      ms: Date.now() - start,
      model: result.reportedModel,
      hasSource: Boolean(result.content.trim()),
      ...result.usage,
    };
    async function record(status) {
      console.log(metrics, status);
      await appendFile(
        root + "/metrics.jsonl",
        JSON.stringify({ ...metrics, status }) + "\n",
      );
    }
    if (result.usage.costMicros !== 0) {
      await record("unexpected-cost");
      throw Error("Unexpected cost");
    }
    if (!result.content.trim()) {
      await record("empty");
      process.exitCode = 1;
      continue cases;
    }
    try {
      source.content = freeSource(
        brief,
        source.path,
        result.content
          .trim()
          .replace(/^```(?:css|html)?\s*/i, "")
          .replace(/\s*```$/, ""),
      );
    } catch (error) {
      if (error.status !== 422) throw error;
      await record("invalid-source");
      process.exitCode = 1;
      continue cases;
    }
    source.missing = false;
    await writeFile(dir + "/" + source.path, source.content);
    await record("saved");
  }
}
