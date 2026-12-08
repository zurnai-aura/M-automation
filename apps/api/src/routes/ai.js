import { Router } from "express";
import { createAIService } from "../ai/service.js";
import { fields } from "../portfolio/validation.js";
export function aiRouter(store, config, dependencies) {
  const router = Router(),
    service = createAIService(store, config, dependencies);
  router.get("/ai", async (req, res) => res.json(await service.overview()));
  router.post("/ai/models/refresh", async (req, res) => {
    fields(req.body, []);
    res.json({ models: await service.models(true) });
  });
  router.patch("/ai/limits", async (req, res) =>
    res.json(await service.setLimits(req.body)),
  );
  router.post("/ai/connection", async (req, res) => {
    fields(req.body, []);
    res.json(await service.connection());
  });
  router.patch("/ai/agents/:id", async (req, res) =>
    res.json(await service.assign(req.params.id, req.body)),
  );
  router.post("/ai/stop", async (req, res) => {
    fields(req.body, ["stopped", "reason"]);
    res.json(await service.emergencyStop(req.body.stopped, req.body.reason));
  });
  router.post("/ai/workflows/pilot-brief", async (req, res) =>
    res.status(201).json(await service.runBrief(req.body)),
  );
  router.post("/ai/approvals/:id", async (req, res) => {
    fields(req.body, ["decision", "note"]);
    res.json(
      await service.review(req.params.id, req.body.decision, req.body.note),
    );
  });
  router.post("/ai/attempts/:id/reconcile", async (req, res) =>
    res.json(await service.reconcile(req.params.id, req.body)),
  );
  return router;
}
