import { Router } from "express";
import { createProductionService } from "../production/service.js";
export function productionRouter(store, config) {
  const router = Router(),
    service = createProductionService(store, config);
  router.get("/production", async (req, res) =>
    res.json(await service.overview()),
  );
  router.post("/production/projects", async (req, res) =>
    res.status(202).json(await service.create(req.body)),
  );
  router.post("/production/projects/:id/revise", async (req, res) =>
    res.status(202).json(await service.revise(req.params.id, req.body)),
  );
  router.post("/production/stop", async (req, res) =>
    res.json(await service.stop(req.body)),
  );
  router.post("/production/projects/:id/review", async (req, res) =>
    res.json(await service.review(req.params.id, req.body)),
  );
  router.get("/production/projects/:id/source", async (req, res) =>
    res.json(await service.sourceBundle(req.params.id)),
  );
  return router;
}
