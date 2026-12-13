import { Router } from "express";
import { runtimeRouter } from "./runtime.js";
import { aiRouter } from "./ai.js";
import { productionRouter } from "./production.js";
import { acquisitionRouter } from "./acquisition.js";
import { portfolioRouter } from "./portfolio.js";
import { HttpError } from "../middleware/errors.js";
import { summarize, isAvailable } from "../services/opportunities.js";
import { addActivity } from "../automation/engine.js";
function object(body) {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new HttpError(400, "A JSON object is required");
}
function onlyKeys(body, keys) {
  object(body);
  if (Object.keys(body).some((key) => !keys.includes(key)))
    throw new HttpError(400, "Unknown setting or field");
}
export function apiRouter(store, engine, config) {
  const router = Router();
  router.use(aiRouter(store, config));
  router.use(runtimeRouter(store, config));
  router.use(productionRouter(store, config));
  router.use(acquisitionRouter(store, config));
  router.use(portfolioRouter(store, engine, config));
  router.get("/health", (req, res) =>
    res.json({ status: "ok", mode: "mock", storage: config.storage }),
  );
  router.get("/workspace", (req, res) => {
    const { portfolio, ai, acquisition, production, ...state } = store.read();
    res.json({
      ...state,
      summary: summarize(state),
      meta: {
        mode: "mock",
        storage: config.storage,
        schedulerEnabled: config.scheduler,
        scanIntervalMinutes: config.scanIntervalMinutes,
        liveConnections: false,
      },
    });
  });
  router.post("/automation/run", async (req, res) =>
    res.json(await engine.run()),
  );
  router.patch("/platforms/:id", async (req, res) => {
    onlyKeys(req.body, ["enabled"]);
    if (typeof req.body.enabled !== "boolean")
      throw new HttpError(400, "enabled must be a boolean");
    const platform = await store.mutate((state) => {
      const platform = state.platforms.find((p) => p.id === req.params.id);
      if (!platform) throw new HttpError(404, "Platform not found");
      platform.enabled = req.body.enabled;
      addActivity(
        state,
        "info",
        "platforms",
        `${platform.name} mock adapter ${platform.enabled ? "enabled" : "paused"}.`,
      );
      return platform;
    });
    res.json(platform);
  });
  router.patch("/settings", async (req, res) => {
    onlyKeys(req.body, ["minHourlyCents", "modules"]);
    if (
      "minHourlyCents" in req.body &&
      (!Number.isSafeInteger(req.body.minHourlyCents) ||
        req.body.minHourlyCents < 0 ||
        req.body.minHourlyCents > 100000)
    )
      throw new HttpError(400, "Hourly target must be between €0 and €1,000");
    if ("modules" in req.body) {
      onlyKeys(req.body.modules, ["discovery", "ranking", "notifications"]);
      if (Object.values(req.body.modules).some((v) => typeof v !== "boolean"))
        throw new HttpError(400, "Module values must be booleans");
    }
    const settings = await store.mutate((state) => {
      if ("minHourlyCents" in req.body)
        state.settings.minHourlyCents = req.body.minHourlyCents;
      Object.assign(state.settings.modules, req.body.modules || {});
      addActivity(state, "info", "settings", "Workspace preferences updated.");
      return state.settings;
    });
    res.json(settings);
  });
  // Personal bookkeeping only: this never submits a survey or contacts a platform.
  router.post("/opportunities/:id/complete", async (req, res) => {
    const payment = await store.mutate((state) => {
      const opportunity = state.opportunities.find(
        (o) => o.id === req.params.id,
      );
      if (!opportunity) throw new HttpError(404, "Survey not found");
      if (!isAvailable(opportunity))
        throw new HttpError(409, "This survey is already recorded or expired");
      const completedAt = new Date().toISOString();
      opportunity.status = "completed";
      opportunity.completedAt = completedAt;
      const payment = {
        id: `payment-${opportunity.id}`,
        opportunityId: opportunity.id,
        platformId: opportunity.platformId,
        amountCents: opportunity.rewardCents,
        currency: opportunity.currency,
        status: "pending",
        completedAt,
        paidAt: null,
      };
      state.payments.push(payment);
      addActivity(
        state,
        "success",
        "bookkeeping",
        `Demo completion recorded: ${opportunity.title}. Payment pending.`,
      );
      return payment;
    });
    res.status(201).json(payment);
  });
  router.patch("/payments/:id", async (req, res) => {
    onlyKeys(req.body, ["status"]);
    if (req.body.status !== "paid")
      throw new HttpError(
        400,
        "Only marking a pending payment as paid is supported",
      );
    const payment = await store.mutate((state) => {
      const payment = state.payments.find((p) => p.id === req.params.id);
      if (!payment) throw new HttpError(404, "Payment not found");
      if (payment.status !== "pending")
        throw new HttpError(409, "Payment already marked as paid");
      payment.status = "paid";
      payment.paidAt = new Date().toISOString();
      addActivity(
        state,
        "success",
        "bookkeeping",
        "Demo payment marked as received.",
      );
      return payment;
    });
    res.json(payment);
  });
  router.use((req, res, next) =>
    next(new HttpError(404, "API endpoint not found")),
  );
  return router;
}
