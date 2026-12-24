import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { rm, readFile, symlink, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { readConfig } from "../src/config/env.js";
import { createStore } from "../src/db/store.js";
import { createProductionService } from "../src/production/service.js";
import {
  createProductionModels,
  OllamaProductionProvider,
} from "../src/production/model.js";
import {
  syntheticBrief,
  validateProductionInput,
} from "../src/production/brief.js";
import {
  makeWorkspace,
  writeModelFile,
  projectPath,
  artifactManifest,
} from "../src/production/files.js";
import { createPreviewServer } from "../src/production/preview.js";
import { ProviderError } from "../src/ai/openrouter.js";
const config = readConfig({
  PRODUCTION_ENABLED: "true",
  PRODUCTION_LOCAL_FALLBACK_APPROVED: "true",
});
const secured = { ...config, storage: "mongodb", mongoRequireAuth: true };
const site = {
  brand: syntheticBrief.brand,
  headline: "Een tuin om in thuis te komen",
  intro: "Een groen plan op maat.",
  about: "Een fictieve groenstudio voor deze proef.",
  cta: syntheticBrief.cta,
  theme: "forest",
  services: syntheticBrief.services.map((title) => ({
    title,
    description: "Een helder plan voor je tuin.",
  })),
  faq: [
    { question: "Hoe beginnen we?", answer: "Met een kennismaking." },
    { question: "Waar werken we?", answer: "In deze proef in Leuven." },
  ],
};
async function workspace(t) {
  const id = randomUUID(),
    dir = await makeWorkspace(id, syntheticBrief, 1);
  t.after(() => rm(projectPath(id), { recursive: true, force: true }));
  return { id, dir };
}
const fixtureModels = {
  select: async () => ({ mode: "ollama", model: { id: "fixture-only" } }),
  step: async () => ({
    toolCalls: [
      {
        id: "one",
        function: {
          name: "write_file",
          arguments: { path: "src/site.json", content: site },
        },
      },
    ],
    attemptId: "test",
    provider: "fixture-only",
    usage: { costMicros: 0, inputTokens: 10, outputTokens: 20 },
  }),
};
const trustedRunner = async (dir, action) => {
  const args =
    action === "build"
      ? ["build.mjs"]
      : ["--test", "--test-isolation=none", "site.test.mjs"];
  const r = spawnSync(process.execPath, args, { cwd: dir, encoding: "utf8" });
  return {
    action,
    passed: r.status === 0,
    output: r.stdout + r.stderr,
    exitCode: r.status,
  };
};
async function completed(service) {
  for (let i = 0; i < 100; i++) {
    const s = await service.overview();
    if (!s.runs.some((r) => ["queued", "running"].includes(r.status))) return s;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw Error("Test run timed out");
}
test("production config is disabled by default; unsafe flags and real briefs fail closed", () => {
  assert.equal(readConfig({}).production.enabled, false);
  assert.throws(() => readConfig({ PRODUCTION_ENABLED: "yes" }));
  assert.throws(() => readConfig({ MONGODB_REQUIRE_AUTH: "yes" }));
  assert.throws(() =>
    validateProductionInput({
      requestId: "test",
      brief: { ...syntheticBrief, synthetic: false },
    }),
  );
  assert.throws(() =>
    validateProductionInput({
      requestId: "test",
      brief: { ...syntheticBrief, business: "Bearer abcdefghijklmnop" },
    }),
  );
});
test("model writes are constrained to structured content and reject paths, code and symlink escape", async (t) => {
  const { dir } = await workspace(t);
  await assert.rejects(writeModelFile(dir, { path: "../.env", content: site }));
  await assert.rejects(
    writeModelFile(dir, {
      path: "src/site.json",
      content: { ...site, script: "evil" },
    }),
  );
  await assert.rejects(
    writeModelFile(dir, {
      path: "src/site.json",
      content: site,
      command: "sh",
    }),
  );
  await symlink(path.join(dir, "brief.json"), path.join(dir, "src/site.json"));
  await assert.rejects(
    writeModelFile(dir, { path: "src/site.json", content: site }),
    /Symlink/,
  );
});
test("actual compiler escapes AI text and produces a dependency-free runnable four-page project", async (t) => {
  const { dir } = await workspace(t);
  await writeModelFile(dir, {
    path: "src/site.json",
    content: { ...site, headline: "<script>alert(true)</script>" },
  });
  assert.equal((await trustedRunner(dir, "build")).passed, true);
  const html = await readFile(path.join(dir, "dist/index.html"), "utf8");
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(!html.includes("<script>alert(true)"));
  assert.equal((await trustedRunner(dir, "test")).passed, true);
  const manifest = await artifactManifest(dir);
  assert.equal(manifest.files.length, 18);
  const pkg = JSON.parse(await readFile(path.join(dir, "package.json")));
  assert.equal(pkg.dependencies, undefined);
});
test("production refuses memory/unauthenticated stores, even when enabled", async () => {
  const store = await createStore(config);
  const service = createProductionService(store, config);
  await assert.rejects(
    service.create({ requestId: "memory-blocked" }),
    /authenticated MongoDB/,
  );
});
test("real workflow persists files, prevents duplicate runs, binds approval to hashes and revokes approval on revisions", async (t) => {
  const store = await createStore(config);
  const service = createProductionService(store, secured, {
    models: fixtureModels,
    verifyIsolation: async () => ({ passed: true, fixture: true }),
    runTerminal: trustedRunner,
    checkpoint: async () => ({ fixture: true }),
  });
  const created = await service.create({ requestId: "fixture-run" });
  t.after(() =>
    rm(projectPath(created.projectId), { recursive: true, force: true }),
  );
  await assert.rejects(
    service.create({ requestId: "fixture-run" }),
    /recorded|one bounded/,
  );
  let state = await completed(service),
    p = state.projects[0];
  assert.equal(state.runs[0].status, "awaiting-review");
  assert.equal(p.deliveryApproved, false);
  await assert.rejects(service.sourceBundle(p.id), /Owner approval/);
  await assert.rejects(
    service.review(p.id, {
      decision: "approved",
      manifestHash: "wrong",
      note: "Test review",
    }),
    /hash/,
  );
  await service.review(p.id, {
    decision: "approved",
    manifestHash: p.manifestHash,
    note: "Fixture assertions only; no visual review claimed",
  });
  assert.equal(
    (await service.sourceBundle(p.id)).commercialLaunchApproved,
    false,
  );
  await service.revise(p.id, {
    feedback: "Keep the brief but refine the copy",
    requestId: "fixture-revision",
  });
  state = await completed(service);
  p = state.projects[0];
  assert.equal(p.currentRevision, 2);
  assert.equal(p.deliveryApproved, false);
  assert.equal(state.reviews[0].status, "stale");
  await writeFile(
    path.join(projectPath(p.id), "revision-2/dist/index.html"),
    "tampered",
  );
  await assert.rejects(
    service.review(p.id, {
      decision: "approved",
      manifestHash: p.manifestHash,
      note: "Cannot approve changed files",
    }),
    /Files changed/,
  );
});
test("unknown cloud usage stops AI and never silently falls back or retries", async () => {
  const store = await createStore(config);
  const cloud = {
    listModels: async () => [
      {
        id: "test:free",
        isFree: true,
        supportedParameters: ["tools", "max_tokens"],
        contextLength: 16000,
      },
    ],
    complete: async () => {
      throw new ProviderError(502, "uncertain", true);
    },
  };
  const models = createProductionModels(store, secured, { cloud });
  const selected = {
    provider: cloud,
    mode: "openrouter",
    model: { id: "test:free" },
  };
  await assert.rejects(
    models.step(selected, {
      projectId: "test",
      runId: "test",
      messages: [],
      tools: [],
      signal: new AbortController().signal,
      iteration: 1,
    }),
  );
  assert.equal(store.read().ai.emergencyStop, true);
  assert.equal(store.read().ai.attempts[0].status, "uncertain");
  await assert.rejects(
    models.step(selected, {
      projectId: "test",
      runId: "test",
      messages: [],
      tools: [],
      signal: new AbortController().signal,
      iteration: 2,
    }),
    /stopped/,
  );
});
test("local model transport is loopback-only configuration, no cloud or paid routing and rejects absent usage", async () => {
  let payload;
  const provider = new OllamaProductionProvider(
    config.production,
    async (url, options) => {
      assert.ok(url.startsWith("http://127.0.0.1:11435/"));
      payload = JSON.parse(options.body);
      return new Response(
        JSON.stringify({ message: { content: "unaccounted" } }),
      );
    },
  );
  await assert.rejects(
    provider.complete({
      messages: [],
      tools: [],
      maxTokens: 800,
      signal: new AbortController().signal,
    }),
    /usage unavailable/,
  );
  assert.equal(payload.stream, false);
  assert.equal(payload.think, false);
  assert.equal(payload.options.num_predict, 800);
});
test("preview denies wrong tokens, traversal, writes, remote hosts and symlinks", async (t) => {
  const { dir, id } = await workspace(t);
  await writeModelFile(dir, { path: "src/site.json", content: site });
  await trustedRunner(dir, "build");
  const token = "private-test-token";
  const project = { id, currentRevision: 1, previewToken: token };
  const store = {
    read: () => ({
      production: {
        projects: [project],
      },
    }),
  };
  const server = createPreviewServer(store);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}/${id}/`;
  assert.equal((await fetch(base + token + "/index.html")).status, 200);
  assert.equal((await fetch(base + "wrong/index.html")).status, 404);
  await mkdir(path.join(dir, "qa"), { recursive: true });
  await writeFile(path.join(dir, "qa/before.jpg"), "test");
  assert.equal((await fetch(base + token + "/before.jpg")).status, 404);
  project.brief = { id: "design" };
  project.qa = { visualReview: { after: "digest" } };
  assert.equal((await fetch(base + token + "/before.jpg")).status, 200);
  assert.equal((await fetch(base + "wrong/before.jpg")).status, 404);
  assert.equal((await fetch(base + token + "/report.json")).status, 404);
  assert.equal((await fetch(base + token + "/brief.json")).status, 404);
  assert.equal(
    (await fetch(base + token + "/index.html", { method: "POST" })).status,
    404,
  );
  await rm(path.join(dir, "dist/index.html"));
  await symlink(
    path.join(dir, "brief.json"),
    path.join(dir, "dist/index.html"),
  );
  assert.equal((await fetch(base + token + "/index.html")).status, 404);
});
test("cloud tool calling keeps strict privacy, zero prices and engine-owned tools; paid models fail before transport", async () => {
  const { OpenRouterProvider } = await import("../src/ai/openrouter.js");
  let sent;
  const provider = new OpenRouterProvider(
    { ...config.ai, apiKey: "synthetic-key" },
    async (url, options) => {
      sent = JSON.parse(options.body);
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                tool_calls: [
                  {
                    id: "one",
                    function: { name: "write_file", arguments: "{}" },
                  },
                ],
              },
            },
          ],
          usage: {
            prompt_tokens: 2,
            completion_tokens: 3,
            total_tokens: 5,
            cost: 0,
          },
        }),
      );
    },
  );
  const tools = [
    {
      type: "function",
      function: { name: "write_file", parameters: { type: "object" } },
    },
  ];
  const model = {
    id: "fixture:free",
    isFree: true,
    supportedParameters: ["tools"],
  };
  const result = await provider.complete({
    model,
    messages: [],
    maxTokens: 800,
    tools,
  });
  assert.equal(result.toolCalls[0].function.name, "write_file");
  assert.deepEqual(sent.tools, tools);
  assert.equal(sent.provider.data_collection, "deny");
  assert.equal(sent.provider.zdr, true);
  assert.equal(sent.provider.allow_fallbacks, false);
  assert.equal(sent.provider.max_price.request, 0);
  sent = null;
  await assert.rejects(
    provider.complete({
      model: { ...model, isFree: false },
      messages: [],
      maxTokens: 800,
      tools,
    }),
  );
  assert.equal(sent, null);
});
test("AI copy with invented numeric deadlines, prices or free guarantees is rejected before compilation", async (t) => {
  const { dir } = await workspace(t);
  for (const answer of [
    "Wij leveren binnen 48 uur.",
    "Dit kost €39.",
    "Helemaal gratis.",
    "Je krijgt gegarandeerd resultaat.",
  ])
    await assert.rejects(
      writeModelFile(dir, {
        path: "src/site.json",
        content: {
          ...site,
          faq: [{ question: "Hoe werkt het?", answer }, site.faq[1]],
        },
      }),
      /Unapproved/,
    );
});

test("custom static builder normalizes inline declarations into external CSS without introducing a fixed design or executing JS", async (t) => {
  const { copyFile } = await import("node:fs/promises");
  const { dir } = await workspace(t);
  await copyFile(
    new URL("../src/production/custom-runtime/build.mjs", import.meta.url),
    path.join(dir, "build.mjs"),
  );
  await writeFile(
    path.join(dir, "src/index.html"),
    '<!doctype html><html lang="nl"><head><link rel="stylesheet" href="style.css"></head><body><h1 class="custom" style="color:purple">Original custom design</h1><p style="display:none">Feedback</p><script src="app.js" defer></script></body></html>',
  );
  await writeFile(
    path.join(dir, "src/style.css"),
    ".custom{font-family:serif}",
  );
  await writeFile(
    path.join(dir, "src/app.js"),
    'throw Error("Must never execute on host");',
  );
  const result = await trustedRunner(dir, "build");
  assert.equal(result.passed, true, result.output);
  const html = await readFile(path.join(dir, "dist/index.html"), "utf8"),
    css = await readFile(path.join(dir, "dist/style.css"), "utf8");
  assert.doesNotMatch(html, /\sstyle=/);
  assert.match(html, /Original custom design/);
  assert.match(css, /color:purple/);
  assert.match(result.output, /inlineDeclarationsMovedToExternalCss":2/);
});

test("staged local production reports missing files and revisions preserve unchanged source", async (t) => {
  const { customWorkflow } = await import("../src/production/custom.js");
  const projectId = randomUUID();
  const state = { production: { projects: [] } };
  const workflow = customWorkflow({ mutate: async (fn) => fn(state) }, config);
  const task = {
    id: randomUUID(),
    projectId,
    brief: syntheticBrief,
    routing: { gateway: "ollama" },
  };
  t.after(() => rm(projectPath(projectId), { recursive: true, force: true }));
  const baseline = await workflow.prepare(task);
  async function write(context, file, content) {
    await workflow.registry.execute(
      {
        function: {
          name: "write_files",
          arguments: { files: [{ path: file, content }] },
        },
      },
      { ...context, permissions: workflow.permissions },
    );
  }
  await write(baseline, "index.html", "<h1>Concept</h1>");
  assert.deepEqual(await workflow.verify(task, baseline), {
    pending: true,
    missing: ["style.css", "app.js"],
  });
  const messages = await workflow.messages(task, baseline, []);
  assert.match(JSON.parse(messages[1].content).action, /only style.css/);
  await write(baseline, "style.css", "body { color: navy }");
  const scriptStep = JSON.parse(
    (await workflow.messages(task, baseline, []))[1].content,
  );
  assert.match(scriptStep.action, /only app.js/);
  assert.equal(
    scriptStep.previousSources.some((file) => file.path === "style.css"),
    false,
  );
  assert.equal(
    scriptStep.previousSources.some(
      (file) => file.content === "<h1>Concept</h1>",
    ),
    true,
  );
  await write(baseline, "app.js", "const demo = true;");
  baseline.failures = [{ name: "mobile-no-overflow" }];
  const repair = JSON.parse(
    (await workflow.messages(task, baseline, ["mobile-no-overflow"]))[1]
      .content,
  );
  assert.deepEqual(
    repair.previousSources.map((file) => file.path),
    ["style.css"],
  );
  assert.equal(baseline.targetFile, "style.css");
  state.production.projects[0].currentRevision = baseline.revision;
  const revisionTask = {
    ...task,
    revision: true,
    brief: { ...task.brief, revisionFiles: ["index.html", "style.css"] },
  };
  const revision = await workflow.prepare(revisionTask);
  const htmlStep = JSON.parse(
    (await workflow.messages(revisionTask, revision, []))[1].content,
  );
  assert.equal(htmlStep.file, "index.html");
  assert.equal(htmlStep.original, "<h1>Concept</h1>");
  await assert.rejects(
    write(revision, "app.js", "const other = true;"),
    /file scope/,
  );
  await write(revision, "index.html", "<h1>Revised concept</h1>");
  assert.deepEqual(await workflow.verify(revisionTask, revision), {
    pending: true,
    missing: ["style.css"],
  });
  const cssStep = JSON.parse(
    (await workflow.messages(revisionTask, revision, []))[1].content,
  );
  assert.equal(cssStep.file, "style.css");
  assert.equal(cssStep.original, "body { color: navy }");
  assert.equal(
    await readFile(path.join(revision.directory, "src/app.js"), "utf8"),
    "const demo = true;",
  );
  assert.equal(
    await readFile(path.join(revision.directory, "src/style.css"), "utf8"),
    "body { color: navy }",
  );
  assert.equal(
    await readFile(path.join(baseline.directory, "src/index.html"), "utf8"),
    "<h1>Concept</h1>",
  );
});

test("single-file local generation binds completed source to the scoped path and discards truncated output", async () => {
  const { customWorkflow } = await import("../src/production/custom.js");
  const wf = customWorkflow(null, config);
  const definitions = wf.registry.definitions(wf.permissions);
  const tools = wf.scopeTools(definitions, { targetFile: "app.js" });
  assert.equal(definitions[0].function.parameters.properties.files.maxItems, 3);
  let stop = "stop";
  const provider = new OllamaProductionProvider(
    config.production,
    async (_, options) => {
      const body = JSON.parse(options.body);
      assert.equal(body.tools, undefined);
      assert.match(body.messages[0].content, /app\.js/);
      assert.doesNotMatch(body.messages[0].content, /fictief/);
      return Response.json({
        prompt_eval_count: 7,
        eval_count: 12,
        done_reason: stop,
        message: { content: "```js\nconst demo = true;\n```" },
      });
    },
  );
  const input = {
    messages: [],
    tools,
    maxTokens: 100,
    signal: new AbortController().signal,
  };
  const full = await provider.complete(input);
  assert.deepEqual(full.toolCalls[0].function.arguments.files, [
    { path: "app.js", content: "const demo = true;" },
  ]);
  stop = "length";
  const truncated = await provider.complete(input);
  assert.deepEqual(truncated.toolCalls, []);
  assert.equal(truncated.usage.outputTokens, 12);
});

test("local quote production repairs missing service controls before writing CSS", async (t) => {
  const { customWorkflow } = await import("../src/production/custom.js");
  const wf = customWorkflow(null, config);
  const { dir } = await workspace(t);
  const context = { directory: dir };
  const task = { brief: { quoteBase: 750 }, routing: { gateway: "ollama" } };
  const initial = await wf.messages(task, context, []);
  const controls = JSON.parse(initial.at(-1).content).requiredQuoteControls;
  const html = path.join(dir, "src/index.html");
  await writeFile(html, controls.replace("quote-service", "missing"));
  assert.equal((await wf.verify(task, context)).passed, false);
  await wf.messages(task, context, ["missing-calculator-controls"]);
  assert.equal(context.targetFile, "index.html");
  await writeFile(html, controls);
  assert.equal((await wf.verify(task, context)).pending, true);
  await wf.messages(task, context, []);
  assert.equal(context.targetFile, "style.css");
});

test("rate revision applies only a confirmed unique price and keeps unrelated JS intact", async () => {
  const { applyRateChange } = await import("../src/production/custom.js");
  const original = "updateQuote();\nbase = 750;\nother = 950;";
  const proposed = "updateBroken(\nbase = 900;\nother = 0;";
  assert.equal(
    applyRateChange(original, proposed, 750, 900),
    original.replace("750", "900"),
  );
  assert.throws(
    () => applyRateChange(original, original, 750, 900),
    /requested price/,
  );
  assert.throws(
    () => applyRateChange(original + "\nextra = 750;", proposed, 750, 900),
    /unambiguous/,
  );
});

test("seasonal kit validates the supplied menu before composing standalone files", async () => {
  const { composeRestaurant } =
    await import("../src/production/restaurant/index.js");
  const { productionBriefs } = await import("../src/production/benchmarks.js");
  const brief = productionBriefs.find((b) => b.id === "restaurant");
  const markup =
    "<h1>" +
    brief.headline +
    "</h1>" +
    brief.courses
      .map(
        (course) =>
          "<dt>" +
          course.name +
          "</dt><dd>" +
          course.ingredients.join(", ") +
          "</dd>",
      )
      .join("");
  const files = await composeRestaurant(brief, markup);
  assert.deepEqual(
    files.map((f) => f.path),
    ["index.html", "style.css", "app.js"],
  );
  assert.match(files[0].content, /src="dish.jpg"/);
  await assert.rejects(
    composeRestaurant(brief, markup.replace("radijs", "kaneel")),
    /four distinct/,
  );
  await assert.rejects(
    composeRestaurant(
      brief,
      markup.replace("radijs", "<script>bad()</script>radijs"),
    ),
    /four distinct/,
  );
});
