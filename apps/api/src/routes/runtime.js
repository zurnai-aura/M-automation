import { freeBrief } from "../production/design/free.js";
import { designBrief } from "../production/design/composer.js";
import { requireOwner } from "../ai/runtime/owner-auth.js";
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createCatalog } from "../ai/runtime/catalog.js";
import { createGateway } from "../ai/runtime/gateway.js";
import { createAgentEngine } from "../ai/runtime/engine.js";
import { createPolicyService, assertNoSecrets } from "../ai/runtime/policy.js";
import { defaultPolicy } from "../ai/runtime/state.js";
import { budgetUse } from "../ai/runtime/costs.js";
import { customWorkflow, customManifest } from "../production/custom.js";
import { productionBriefs } from "../production/benchmarks.js";
import { projectPath, idPattern } from "../production/files.js";
import { fields, text } from "../portfolio/validation.js";
import { HttpError } from "../middleware/errors.js";
export function runtimeRouter(store, config) {
  const router = Router(),
    catalog = createCatalog(config),
    gateway = createGateway(store, config, catalog),
    policies = createPolicyService(store),
    engine = createAgentEngine(store, config, gateway);
  engine.register(customWorkflow(store, config));
  router.get("/ai/runtime", (req, res) => {
    const s = store.read();
    res.json({
      ...s.ai.runtime,
      defaultPolicy: defaultPolicy(),
      briefs: productionBriefs,
      projects: s.production.projects
        .filter((p) => p.kind === "custom-static")
        .map((p) => ({
          ...p,
          previewUrl: p.currentRevision
            ? `http://127.0.0.1:4310/${p.id}/${p.previewToken}/index.html`
            : null,
          sourceDirectory: p.currentRevision
            ? path.join(projectPath(p.id), `revision-${p.currentRevision}`)
            : null,
        })),
      committedAndReservedMicros: budgetUse(s),
      emergencyStop: s.ai.emergencyStop,
      capabilities: {
        customClientCode: true,
        browserQA: true,
        arbitraryServerCode: false,
        dependencyInstallation: false,
        paidSupport: true,
        mediaCatalog: true,
        mediaExecution: false,
        externalCommunications: false,
      },
    });
  });
  router.post("/ai/runtime/policies", async (req, res) => {
    assertNoSecrets(req.body, config);
    res.status(201).json(await policies.draft(req.body));
  });
  router.post(
    "/ai/runtime/policies/:id/approve",
    requireOwner,
    async (req, res) =>
      res.json(await policies.approve(req.params.id, req.body)),
  );
  router.post("/ai/runtime/catalog", async (req, res) => {
    fields(req.body, []);
    res.json(await catalog.models(true));
  });
  router.post("/ai/runtime/quote", async (req, res) => {
    fields(req.body, [
      "privacy",
      "dataClass",
      "category",
      "modelId",
      "gateway",
      "maxOutputTokens",
    ]);
    res.json(
      await gateway.quote(
        { ...req.body },
        [
          {
            role: "user",
            content:
              "Synthetic production benchmark estimate; no inference performed.",
          },
        ],
        [],
        { budgetPreview: true },
      ),
    );
  });
  router.post("/ai/runtime/calls/:id/reconcile", async (req, res) => {
    fields(req.body, ["generationId"]);
    res.json(await gateway.reconcile(req.params.id, req.body));
  });
  router.post("/ai/runtime/stop", async (req, res) => {
    fields(req.body, ["stopped", "reason"]);
    if (typeof req.body.stopped !== "boolean")
      throw new HttpError(400, "Boolean stopped required");
    const reason = text(req.body.reason, "Stop/resume reason", 300);
    await store.mutate((s) => {
      if (
        !req.body.stopped &&
        s.ai.runtime.calls.some((c) => c.status === "uncertain")
      )
        throw new HttpError(409, "Reconcile held calls first");
      s.ai.emergencyStop = req.body.stopped;
      s.ai.stopReason = reason;
      s.ai.stopEpoch++;
    });
    if (req.body.stopped) engine.stop();
    res.json({ stopped: req.body.stopped });
  });
  router.post("/ai/runtime/design", async (req, res) => {
    fields(req.body, [
      "brief",
      "requestId",
      "visualReview",
      "reviewProjectId",
      "compareConcepts",
      "freeDesign",
      "image",
    ]);
    const reviewOnly = req.body.reviewProjectId !== undefined;
    if (
      req.body.freeDesign === true &&
      (reviewOnly || req.body.compareConcepts)
    )
      throw new HttpError(400, "Free designs use independent review");
    const projectId = reviewOnly ? req.body.reviewProjectId : randomUUID();
    const previous =
      reviewOnly &&
      store
        .read()
        .production.projects.find(
          (p) =>
            p.id === projectId &&
            p.kind === "custom-static" &&
            ["design", "free"].includes(p.brief.id) &&
            (p.currentRevision ||
              (p.brief.id === "free" &&
                p.status === "failed" &&
                p.nextRevision)),
        );
    if (reviewOnly && (!previous || req.body.brief))
      throw new HttpError(409, "Verified design required");
    let sourceHash = previous?.manifestHash;
    const recover = reviewOnly && !previous.currentRevision;
    if (recover) {
      const last = store
        .read()
        .ai.runtime.tasks.find(
          (t) => t.id === previous.latestTaskId && t.projectId === projectId,
        );
      const verified = last?.events.findLast(
        (e) => e.kind === "independent-verification",
      )?.detail?.passed;
      if (!verified || req.body.visualReview)
        throw new HttpError(
          409,
          "Only a previously checked local draft can be rebuilt",
        );
      const prior = path.join(
        projectPath(projectId),
        "revision-" + previous.nextRevision,
      );
      const manifest = await customManifest(prior);
      const script = await readFile(path.join(prior, "src/app.js"));
      if (
        !script.equals(
          await readFile(
            new URL("../production/restaurant/app.js", import.meta.url),
          ),
        )
      )
        throw new HttpError(409, "Local controls changed");
      sourceHash = manifest.hash;
    }
    const brief = reviewOnly
      ? { ...previous.brief }
      : req.body.freeDesign === true
        ? freeBrief(req.body.brief, req.body.image)
        : designBrief(req.body.brief);
    if (brief.id === "free" && req.body.compareConcepts)
      throw new HttpError(400, "Free designs use independent review");
    brief.compareConcepts = req.body.compareConcepts === true;
    brief.visualReview =
      (reviewOnly && brief.id === "design") ||
      brief.compareConcepts ||
      req.body.visualReview === true;
    const result = await engine.start({
      workflow: "custom-static-website",
      projectId,
      automationId: "production-v2",
      brief,
      revision: reviewOnly,
      reviewOnly,
      ...(reviewOnly && { sourceHash, recover }),
      feedback: null,
      routing: {
        gateway: "ollama",
        privacy: "local-only",
        dataClass: "synthetic",
        category: "coding",
      },
      requestId: text(req.body.requestId, "Unique request ID", 100),
    });
    res.status(202).json({ ...result, projectId });
  });
  router.post("/ai/runtime/production", async (req, res) => {
    fields(req.body, [
      "benchmarkId",
      "projectId",
      "revision",
      "requestId",
      "gateway",
      "modelId",
      "privacy",
    ]);
    const base = productionBriefs.find((b) => b.id === req.body.benchmarkId);
    if (!base) throw new HttpError(400, "Unknown synthetic benchmark");
    const id = req.body.projectId || randomUUID();
    if (!idPattern.test(id)) throw new HttpError(400, "Invalid project ID");
    const existing = store.read().production.projects.find((p) => p.id === id);
    if (
      req.body.revision !== undefined &&
      typeof req.body.revision !== "boolean"
    )
      throw new HttpError(400, "Revision flag must be boolean");
    if (
      req.body.revision &&
      (!existing?.currentRevision || existing.brief.id !== base.id)
    )
      throw new HttpError(
        409,
        "A verified matching project is required for revision",
      );
    const retry =
      existing?.kind === "custom-static" &&
      existing.status === "failed" &&
      existing.currentRevision === 0 &&
      existing.brief.id === base.id &&
      req.body.gateway === "ollama" &&
      req.body.privacy === "local-only";
    if (!req.body.revision && existing && !retry)
      throw new HttpError(409, "Use a new project for independent benchmark");
    const { revision: revisionSpec, ...baseline } = base;
    const brief = req.body.revision
      ? { ...baseline, ...revisionSpec }
      : baseline;
    const routing = {
      privacy: req.body.privacy || "local-only",
      dataClass: "synthetic",
      category: "coding",
      ...(req.body.gateway ? { gateway: req.body.gateway } : {}),
      ...(req.body.modelId ? { modelId: req.body.modelId } : {}),
    };
    if (
      req.body.gateway &&
      !["ollama", "openrouter"].includes(req.body.gateway)
    )
      throw new HttpError(400, "Unknown gateway");
    const result = await engine.start({
      workflow: "custom-static-website",
      projectId: id,
      automationId: "production-v2",
      brief,
      revision: req.body.revision === true,
      feedback: req.body.revision ? base.revision.feedback : null,
      routing,
      requestId: text(req.body.requestId, "Unique request ID", 100),
    });
    res.status(202).json({ ...result, projectId: id });
  });
  router.post(
    "/ai/runtime/projects/:id/review",
    requireOwner,
    async (req, res) => {
      fields(req.body, ["hash", "decision", "note"]);
      const note = text(req.body.note, "Owner artifact review", 1000);
      if (!["approved", "rejected"].includes(req.body.decision))
        throw new HttpError(400, "Invalid review");
      const p = store
        .read()
        .production.projects.find(
          (p) => p.id === req.params.id && p.kind === "custom-static",
        );
      if (
        !p ||
        p.status !== "awaiting-review" ||
        p.manifestHash !== req.body.hash
      )
        throw new HttpError(409, "Current verified artifact hash required");
      const manifest = await customManifest(
        path.join(projectPath(p.id), `revision-${p.currentRevision}`),
      );
      if (manifest.hash !== p.manifestHash)
        throw new HttpError(409, "Artifact changed since QA");
      await store.mutate((s) => {
        const row = s.production.projects.find((x) => x.id === p.id);
        if (
          row.status !== "awaiting-review" ||
          row.manifestHash !== manifest.hash
        )
          throw new HttpError(409, "Project changed during review");
        row.deliveryApproved = req.body.decision === "approved";
        s.ai.runtime.audit.push({
          action: "owner-artifact-review",
          projectId: p.id,
          hash: manifest.hash,
          decision: req.body.decision,
          note,
          at: new Date().toISOString(),
        });
      });
      res.json({
        deliveryApproved: req.body.decision === "approved",
        commercialLaunchApproved: false,
      });
    },
  );
  router.get("/ai/runtime/projects/:id/source", async (req, res) => {
    const p = store
      .read()
      .production.projects.find(
        (p) => p.id === req.params.id && p.kind === "custom-static",
      );
    if (!p?.deliveryApproved)
      throw new HttpError(409, "Exact artifact owner approval required");
    const dir = path.join(projectPath(p.id), `revision-${p.currentRevision}`),
      manifest = await customManifest(dir);
    if (manifest.hash !== p.manifestHash)
      throw new HttpError(409, "Artifact changed");
    res.json({
      manifest,
      files: await Promise.all(
        manifest.files.map(async (f) => ({
          path: f.path,
          encoding: /\.(png|jpg)$/.test(f.path) ? "base64" : "utf8",
          content: (await readFile(path.join(dir, f.path))).toString(
            /\.(png|jpg)$/.test(f.path) ? "base64" : "utf8",
          ),
        })),
      ),
      commercialLaunchApproved: false,
    });
  });
  return router;
}
