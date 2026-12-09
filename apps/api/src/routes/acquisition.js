import { Router } from "express";
import { createAcquisitionService } from "../acquisition/service.js";
export function acquisitionRouter(store, config) {
  const router = Router(),
    service = createAcquisitionService(store, config);
  router.get("/acquisition", (req, res) => res.json(service.overview()));
  router.post("/acquisition/discover", async (req, res) =>
    res.json(await service.discover(req.body)),
  );
  router.post("/acquisition/leads", async (req, res) =>
    res.status(201).json(await service.addManual(req.body)),
  );
  router.patch("/acquisition/leads/:id/qualification", async (req, res) =>
    res.json(await service.qualify(req.params.id, req.body)),
  );
  router.post("/acquisition/leads/:id/contact", async (req, res) =>
    res.json(await service.contact(req.params.id, req.body)),
  );
  router.post("/acquisition/leads/:id/opt-out", async (req, res) =>
    res.json(await service.optOut(req.params.id, req.body)),
  );
  router.post("/acquisition/leads/:id/drafts", async (req, res) =>
    res.status(201).json(await service.draft(req.params.id, req.body)),
  );
  router.post("/acquisition/drafts/:id/review", async (req, res) =>
    res.json(await service.review(req.params.id, req.body)),
  );
  router.post("/acquisition/leads/:id/communications", async (req, res) =>
    res.status(201).json(await service.communication(req.params.id, req.body)),
  );
  router.post("/acquisition/leads/:id/time", async (req, res) =>
    res.status(201).json(await service.recordTime(req.params.id, req.body)),
  );
  router.post("/acquisition/leads/:id/cash", async (req, res) =>
    res.status(201).json(await service.recordCash(req.params.id, req.body)),
  );
  return router;
}
