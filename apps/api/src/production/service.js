import { randomUUID, randomBytes } from "node:crypto";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { HttpError } from "../middleware/errors.js";
import { fields, text, choice } from "../portfolio/validation.js";
import {
  projectPath,
  makeWorkspace,
  writeModelFile,
  artifactManifest,
  savePlan,
  productionRoot,
} from "./files.js";
import { verifyIsolation, runRestricted } from "./sandbox.js";
import { checkpoint } from "./git.js";
import { createProductionModels } from "./model.js";
import {
  syntheticBrief,
  validateProductionInput,
  writeTool,
  productionMessages,
} from "./brief.js";

export function createProductionService(store, config, dependencies = {}) {
  const models = dependencies.models || createProductionModels(store, config);
  const runTerminal = dependencies.runTerminal || runRestricted,
    verify = dependencies.verifyIsolation || verifyIsolation,
    saveGit = dependencies.checkpoint || checkpoint;
  const measured = (state, runId) => {
    const attempts = state.ai.attempts.filter((a) => a.taskId === runId),
      known = attempts.filter((a) => a.usage);
    return {
      costMicrosUsd: known.reduce((n, a) => n + a.usage.costMicros, 0),
      inputTokens: known.reduce((n, a) => n + a.usage.inputTokens, 0),
      outputTokens: known.reduce((n, a) => n + a.usage.outputTokens, 0),
      usageUncertain: attempts.some((a) => a.status === "uncertain"),
      tokenUsageIncomplete: attempts.some(
        (a) => !a.usage && a.mode === "ollama",
      ),
      costScope:
        "provider-reported API costs only; local energy/hardware and human preparation unmeasured",
    };
  };
  const controllers = new Map();
  const ready = store.mutate((s) => {
    for (const r of s.production.runs)
      if (["queued", "running"].includes(r.status)) {
        r.status = "interrupted";
        r.error = "Server restarted; never restart execution automatically";
      }
    for (const p of s.production.projects)
      if (["queued", "running"].includes(p.status)) p.status = "interrupted";
  });
  const project = (s, id) => {
    const p = s.production.projects.find((p) => p.id === id);
    if (!p) throw new HttpError(404, "Production project not found");
    return p;
  };
  async function allowed() {
    await ready;
    const s = store.read();
    if (!config.production.enabled)
      throw new HttpError(409, "Production module is disabled");
    if (config.storage !== "mongodb" || !config.mongoRequireAuth)
      throw new HttpError(409, "Production requires authenticated MongoDB");
    if (s.production.emergencyStop || s.ai.emergencyStop)
      throw new HttpError(409, "Production/AI emergency stop active");
  }
  async function update(runId, stage, extra = {}) {
    await store.mutate((s) => {
      if (s.production.emergencyStop || s.ai.emergencyStop)
        throw new HttpError(409, "Execution stopped");
      const r = s.production.runs.find((r) => r.id === runId);
      r.stage = stage;
      Object.assign(r, extra);
      r.events.push({ stage, at: new Date().toISOString() });
    });
  }
  async function execute(runId) {
    const start = performance.now(),
      controller = new AbortController();
    controllers.set(runId, controller);
    const timer = setTimeout(
      () => controller.abort(),
      config.production.maxRunMs,
    );
    let directory;
    try {
      await allowed();
      let state = store.read(),
        run = state.production.runs.find((r) => r.id === runId),
        p = project(state, run.projectId);
      await update(runId, "isolation", { status: "running" });
      directory = await makeWorkspace(p.id, run.brief, run.revision);
      const probeDir = path.join(directory, ".isolation");
      await mkdir(probeDir, { mode: 0o700 });
      const isolation = await verify(
        probeDir,
        path.join(productionRoot, "forbidden-secret-canary"),
      );
      await update(runId, "planning", {
        isolation,
        tasks: await savePlan(directory, run.brief),
      });
      const previous = p.currentRevision
        ? JSON.parse(
            await readFile(
              path.join(
                projectPath(p.id),
                `revision-${p.currentRevision}`,
                "src/site.json",
              ),
              "utf8",
            ),
          )
        : null;
      let messages = productionMessages(run.brief, previous, run.feedback),
        selection;
      try {
        selection = await models.select();
      } catch (error) {
        if (!config.production.localFallbackApproved) throw error;
        selection = await models.select({ localOnly: true });
        await update(runId, "model-selection", {
          fallbackReason:
            "Cloud catalog unavailable; approved local model selected",
        });
      }
      let success = false,
        lastError = "No valid source generated",
        result,
        checks = [];
      for (
        let iteration = 1;
        iteration <=
        Math.min(
          config.production.maxAttempts,
          config.ai.maxRequestsPerTask,
          config.ai.maxIterationsPerTask,
        );
        iteration++
      ) {
        await allowed();
        await update(runId, "model-execution", {
          provider: selection.mode,
          modelId: selection.model.id,
        });
        try {
          result = await models.step(selection, {
            projectId: p.id,
            runId,
            messages,
            tools: [writeTool],
            signal: controller.signal,
            iteration,
          });
        } catch (error) {
          if (
            selection.mode === "openrouter" &&
            error.uncertain === false &&
            config.production.localFallbackApproved &&
            !store.read().ai.emergencyStop
          ) {
            selection = await models.select({ localOnly: true });
            await update(runId, "model-fallback", {
              fallbackReason: error.message,
            });
            continue;
          }
          throw error;
        }
        await store.mutate((s) => {
          const r = s.production.runs.find((r) => r.id === runId);
          r.attempts.push({
            attemptId: result.attemptId,
            provider: result.provider,
            modelId: selection.model.id,
            usage: result.usage,
            finishReason: result.finishReason || null,
            thinkingTokensIncluded: result.thinkingTokensIncluded || false,
            diagnostic: result.toolCalls.length
              ? null
              : result.content.slice(0, 2000),
          });
        });
        try {
          if (
            result.toolCalls.length !== 1 ||
            result.toolCalls[0].function?.name !== "write_file"
          )
            throw new HttpError(
              400,
              "Exactly one write_file tool call required",
            );
          const call = result.toolCalls[0],
            args =
              typeof call.function.arguments === "string"
                ? JSON.parse(call.function.arguments)
                : call.function.arguments;
          await allowed();
          const written = await writeModelFile(directory, args);
          await update(runId, "files-written", { writtenFiles: [written] });
          await allowed();
          const build = await runTerminal(directory, "build", {
            signal: controller.signal,
            timeoutMs: config.production.maxTerminalMs,
          });
          checks = [build];
          if (build.passed) {
            await allowed();
            checks.push(
              await runTerminal(directory, "test", {
                signal: controller.signal,
                timeoutMs: config.production.maxTerminalMs,
              }),
            );
          }
          if (checks.length !== 2 || checks.some((c) => !c.passed))
            throw new HttpError(
              422,
              "Trusted build/tests failed: " +
                checks
                  .map((c) => c.output)
                  .join("\n")
                  .slice(-4000),
            );
          success = true;
          break;
        } catch (error) {
          lastError = error.message;
          await update(runId, "repair-needed", {
            repairCount: iteration,
            checks,
            lastValidationError: lastError.slice(0, 2000),
          });
          messages = [
            ...messages,
            {
              role: "assistant",
              content: result.content || "",
              tool_calls: result.toolCalls,
            },
            {
              role: "tool",
              tool_call_id: result.toolCalls[0]?.id || "production-write",
              tool_name: "write_file",
              content: JSON.stringify({
                error: lastError.slice(0, 3000),
                instruction:
                  "Correct the source content and call write_file again. No additional tools or permissions.",
              }),
            },
          ];
        }
      }
      if (!success) throw new HttpError(422, lastError);
      await allowed();
      await update(runId, "checkpoint", { checks });
      const gitCommit = await saveGit(directory, run.revision),
        manifest = await artifactManifest(directory);
      await allowed();
      await store.mutate((s) => {
        const row = project(s, p.id),
          r = s.production.runs.find((r) => r.id === runId);
        if (
          controller.signal.aborted ||
          s.production.emergencyStop ||
          s.ai.emergencyStop
        )
          throw new HttpError(409, "Stopped before publication");
        Object.assign(r, {
          status: "awaiting-review",
          stage: "private-preview",
          finishedAt: new Date().toISOString(),
          elapsedMs: Math.round(performance.now() - start),
          checks,
          gitCommit,
          manifest,
          actualHumanEditsDuringRun: 0,
          measurementBasis:
            "engine-observed tool actions; does not include engineering that built the renderer/engine",
          browserVerification: "pending",
          ...measured(s, runId),
        });
        row.currentRevision = run.revision;
        row.status = "awaiting-review";
        row.brief = run.brief;
        row.previewToken = randomBytes(24).toString("base64url");
        row.manifestHash = manifest.hash;
        row.latestRunId = runId;
        row.deliveryApproved = false;
        for (const review of s.production.reviews.filter(
          (a) => a.projectId === p.id && a.status === "approved",
        ))
          review.status = "stale";
      });
    } catch (error) {
      await store.mutate((s) => {
        const run = s.production.runs.find((r) => r.id === runId);
        if (!run) return;
        run.status = controller.signal.aborted ? "cancelled" : "failed";
        run.stage = "stopped";
        run.error =
          error instanceof HttpError
            ? error.message.slice(0, 500)
            : "Production failed; inspect bounded execution records";
        Object.assign(run, measured(s, runId));
        run.finishedAt = new Date().toISOString();
        run.elapsedMs = Math.round(performance.now() - start);
        project(s, run.projectId).status = run.status;
      });
    } finally {
      clearTimeout(timer);
      controllers.delete(runId);
    }
  }
  async function queue(
    id,
    brief,
    requestId,
    feedback = null,
    newProject = null,
  ) {
    await allowed();
    const runId = randomUUID();
    await store.mutate((s) => {
      if (s.production.runs.some((r) => r.requestId === requestId))
        throw new HttpError(409, "Production request already recorded");
      if (
        s.production.runs.some((r) => ["queued", "running"].includes(r.status))
      )
        throw new HttpError(409, "Only one bounded production run at a time");
      if (newProject) {
        if (s.production.projects.length >= config.production.maxProjects)
          throw new HttpError(409, "Production project cap reached");
        s.production.projects.push(newProject);
      }
      const p = project(s, id);
      p.nextRevision = (p.nextRevision || 0) + 1;
      p.status = "queued";
      p.latestRunId = runId;
      p.deliveryApproved = false;
      const r = {
        id: runId,
        projectId: id,
        requestId,
        revision: p.nextRevision,
        brief,
        feedback,
        status: "queued",
        stage: "queued",
        createdAt: new Date().toISOString(),
        events: [],
        attempts: [],
        checks: [],
      };
      s.production.runs.unshift(r);
    });
    setImmediate(() => {
      void execute(runId);
    });
    return { runId, projectId: id, status: "queued" };
  }
  return {
    async overview() {
      await ready;
      const s = store.read();
      return {
        ...s.production,
        syntheticBrief,
        meta: {
          enabled: config.production.enabled,
          durable: config.storage === "mongodb",
          authenticatedDatabase: config.mongoRequireAuth,
          localFallbackApproved: config.production.localFallbackApproved,
          localModel: config.production.localModel,
          approvedDependencies: [],
          arbitraryShellEnabled: false,
          paidModelsEnabled: false,
          securityMode: config.production.securityMode,
        },
        projects: s.production.projects
          .filter((p) => p.kind !== "custom-static")
          .map((p) => ({
            ...p,
            previewUrl: p.currentRevision
              ? `http://127.0.0.1:${config.production.previewPort}/${p.id}/${p.previewToken}/index.html`
              : null,
            sourceDirectory: p.currentRevision
              ? path.join(projectPath(p.id), `revision-${p.currentRevision}`)
              : null,
          })),
      };
    },
    async create(body) {
      const input = validateProductionInput(body);
      const id = randomUUID();
      return queue(id, input.brief, input.requestId, null, {
        id,
        createdAt: new Date().toISOString(),
        brief: input.brief,
        status: "created",
        currentRevision: 0,
        nextRevision: 0,
        deliveryApproved: false,
      });
    },
    async revise(id, body) {
      fields(body, ["feedback", "cta", "requestId"]);
      const p = project(store.read(), id);
      const feedback = text(body.feedback, "Synthetic revision request", 800),
        requestId = text(body.requestId, "Revision request ID", 100);
      if (/sk-or-|BEGIN .*PRIVATE KEY|Bearer\s+\S+/.test(feedback))
        throw new HttpError(400, "No credentials in revisions");
      const brief = {
        ...p.brief,
        cta: body.cta ? text(body.cta, "Revised CTA", 60) : p.brief.cta,
      };
      return queue(id, brief, requestId, feedback);
    },
    async stop(body) {
      fields(body, ["stopped", "reason"]);
      if (typeof body.stopped !== "boolean")
        throw new HttpError(400, "stopped must be boolean");
      const reason = text(body.reason, "Stop/resume reason", 300);
      await ready;
      await store.mutate((s) => {
        s.production.emergencyStop = body.stopped;
        s.production.stopReason = reason;
      });
      if (body.stopped)
        for (const controller of controllers.values()) controller.abort();
      return { stopped: body.stopped };
    },
    async review(id, body) {
      fields(body, ["decision", "manifestHash", "note"]);
      const decision = choice(
          body.decision,
          ["approved", "rejected"],
          "delivery review",
        ),
        note = text(body.note, "Owner review", 1000);
      await allowed();
      const p = project(store.read(), id);
      if (
        p.status !== "awaiting-review" ||
        !p.currentRevision ||
        body.manifestHash !== p.manifestHash
      )
        throw new HttpError(409, "Review must match current artifact hash");
      const manifest = await artifactManifest(
        path.join(projectPath(id), `revision-${p.currentRevision}`),
      );
      if (manifest.hash !== p.manifestHash)
        throw new HttpError(409, "Files changed since validation");
      return store.mutate((s) => {
        const row = project(s, id);
        if (
          row.status !== "awaiting-review" ||
          row.currentRevision !== p.currentRevision ||
          row.manifestHash !== manifest.hash
        )
          throw new HttpError(409, "Revision changed during review");
        const review = {
          id: randomUUID(),
          projectId: id,
          revision: row.currentRevision,
          status: decision,
          manifestHash: manifest.hash,
          note,
          at: new Date().toISOString(),
          scope:
            "internal artifact delivery review only; website service commercial launch remains blocked",
        };
        s.production.reviews.unshift(review);
        row.deliveryApproved = decision === "approved";
        return review;
      });
    },
    async sourceBundle(id) {
      const p = project(store.read(), id);
      if (!p.deliveryApproved)
        throw new HttpError(
          409,
          "Owner approval of exact tested artifact required before final export",
        );
      const directory = path.join(
          projectPath(id),
          `revision-${p.currentRevision}`,
        ),
        manifest = await artifactManifest(directory);
      if (manifest.hash !== p.manifestHash)
        throw new HttpError(409, "Artifact changed; review again");
      return {
        projectId: id,
        revision: p.currentRevision,
        manifest,
        files: await Promise.all(
          manifest.files.map(async (f) => ({
            path: f.path,
            content: await readFile(path.join(directory, f.path), "utf8"),
          })),
        ),
        commercialLaunchApproved: false,
      };
    },
  };
}
