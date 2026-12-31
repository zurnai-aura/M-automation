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

const id = "z-ai/glm-5.3:free";
if (process.argv.length !== 3 || process.argv[2] !== "--run")
  throw Error("Use --run for the three synthetic cases");
const root = ".local/router-design/" + Date.now();
const provider = new OpenRouterProvider({
  ...readAIConfig(),
  timeoutMs: 180000,
});
const model = (await provider.listModels()).find(
  (m) => m.id === id && m.isFree,
);
const { data } = await provider.json("/endpoints/zdr", {
  authenticate: false,
  maxBytes: 8000000,
});
if (!model || !data.some((e) => e.model_id === id && e.tag === "decart/fp4"))
  throw Error("No matching free ZDR endpoint");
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
        maxTokens: 4096,
        lowReasoning: true,
        routing: {
          only: ["decart/fp4"],
          allow_fallbacks: false,
          require_parameters: true,
          data_collection: "deny",
          zdr: true,
          max_price: { prompt: 0, completion: 0, request: 0, image: 0 },
        },
      });
    } catch (error) {
      await appendFile(
        root + "/metrics.jsonl",
        JSON.stringify({
          name: input.name,
          file: source.path,

          status: error.status,
          uncertain: error.uncertain,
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
      ...result.usage,
    };
    console.log(metrics);
    await appendFile(root + "/metrics.jsonl", JSON.stringify(metrics) + "\n");
    if (result.usage.costMicros !== 0) throw Error("Unexpected cost");
    if (!result.content.trim()) {
      console.warn(input.name, "No source returned by model");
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
      console.warn(input.name, source.path, "source validation failed");
      process.exitCode = 1;
      continue cases;
    }
    source.missing = false;
    await writeFile(dir + "/" + source.path, source.content);
  }
}
