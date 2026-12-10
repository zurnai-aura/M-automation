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
  const store = {
    read: () => ({
      production: {
        projects: [{ id, currentRevision: 1, previewToken: token }],
      },
    }),
  };
  const server = createPreviewServer(store);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}/${id}/`;
  assert.equal((await fetch(base + token + "/index.html")).status, 200);
  assert.equal((await fetch(base + "wrong/index.html")).status, 404);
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
