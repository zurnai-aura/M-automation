import { Router } from "express";
import { randomUUID } from "node:crypto";
import { createModuleRegistry } from "../modules/registry.js";
import { createModuleEngine } from "../automation/module-engine.js";
import { portfolioSummary } from "../portfolio/analytics.js";
import {
  fields,
  text,
  integer,
  choice,
  timestamp,
  findExperiment,
} from "../portfolio/validation.js";
import { HttpError } from "../middleware/errors.js";
export function portfolioRouter(store, surveyEngine, config) {
  const router = Router();
  const engine = createModuleEngine(store, createModuleRegistry(surveyEngine));
  router.get("/portfolio", (req, res) => {
    const portfolio = store.read().portfolio;
    res.json({
      ...portfolio,
      summary: portfolioSummary(portfolio),
      modules: engine.list(),
      meta: {
        storage: config.storage,
        durable: config.storage === "mongodb",
        evidence: "user-recorded, not bank-verified",
        externalActionsEnabled: false,
      },
    });
  });
  router.post("/experiments", async (req, res) => {
    fields(req.body, ["name", "hypothesis", "nextStep", "reviewAfterDays"]);
    const experiment = {
      id: randomUUID(),
      name: text(req.body.name, "Experiment name", 120),
      hypothesis: text(req.body.hypothesis, "Hypothesis", 1000),
      nextStep: text(req.body.nextStep, "Next validation step", 500),
      reviewAfterDays: integer(
        req.body.reviewAfterDays,
        "Review after days",
        1,
        90,
      ),
      moduleId: null,
      stage: "proposed",
      budgetCents: 0,
      hourlyValueCents: 1500,
      startedAt: null,
      stoppedAt: null,
    };
    await store.mutate((s) => {
      s.portfolio.experiments.push(experiment);
    });
    res.status(201).json(experiment);
  });
  router.patch("/modules/:id", async (req, res) => {
    fields(req.body, ["enabled"]);
    if (typeof req.body.enabled !== "boolean")
      throw new HttpError(400, "enabled must be boolean");
    if (!engine.list().some((m) => m.id === req.params.id))
      throw new HttpError(404, "Module not found");
    await store.mutate((s) => {
      s.portfolio.moduleSettings[req.params.id] = req.body.enabled;
    });
    res.json({ enabled: req.body.enabled });
  });
  router.post("/modules/:id/run", async (req, res) => {
    fields(req.body, ["csv", "consent"]);
    res.json(await engine.run(req.params.id, req.body));
  });
  router.patch("/experiments/:id", async (req, res) => {
    fields(req.body, ["stage", "budgetCents", "hourlyValueCents", "reason"]);
    const reason = text(req.body.reason, "Decision reason", 500);
    if ("stage" in req.body)
      choice(
        req.body.stage,
        ["proposed", "validating", "paused", "stopped"],
        "stage",
      );
    if ("budgetCents" in req.body)
      integer(req.body.budgetCents, "Local budget", 0, 100000);
    if ("hourlyValueCents" in req.body)
      integer(req.body.hourlyValueCents, "Hourly planning value", 0, 100000);
    await store.mutate((s) => {
      const p = s.portfolio,
        experiment = findExperiment(p, req.params.id);
      if ("stage" in req.body) {
        experiment.stage = req.body.stage;
        if (req.body.stage === "validating" && !experiment.startedAt)
          experiment.startedAt = new Date().toISOString();
        experiment.stoppedAt =
          req.body.stage === "stopped" ? new Date().toISOString() : null;
      }
      if ("budgetCents" in req.body)
        experiment.budgetCents = req.body.budgetCents;
      if ("hourlyValueCents" in req.body)
        experiment.hourlyValueCents = req.body.hourlyValueCents;
      p.decisions.unshift({
        id: randomUUID(),
        experimentId: experiment.id,
        action: "manual-policy-change",
        reason,
        createdAt: new Date().toISOString(),
        values: {
          stage: experiment.stage,
          budgetCents: experiment.budgetCents,
          hourlyValueCents: experiment.hourlyValueCents,
        },
      });
      p.decisions = p.decisions.slice(0, 200);
    });
    res.json({ updated: true, spendingAuthorized: false });
  });
  router.post("/experiments/:id/evidence", async (req, res) => {
    fields(req.body, ["kind", "note", "sourceUrl"]);
    const kind = choice(
      req.body.kind,
      ["market-signal", "interview", "pilot-request"],
      "evidence kind",
    );
    const note = text(req.body.note, "Evidence note", 1000);
    const sourceUrl = req.body.sourceUrl
      ? text(req.body.sourceUrl, "Source URL", 1000)
      : null;
    if (sourceUrl) {
      let url;
      try {
        url = new URL(sourceUrl);
      } catch {
        throw new HttpError(400, "Use a valid HTTP(S) source URL");
      }
      if (
        !["http:", "https:"].includes(url.protocol) ||
        url.username ||
        url.password
      )
        throw new HttpError(400, "Use an HTTP(S) source without credentials");
    }
    const entry = await store.mutate((s) => {
      findExperiment(s.portfolio, req.params.id);
      const entry = {
        id: randomUUID(),
        experimentId: req.params.id,
        kind,
        note,
        sourceUrl,
        createdAt: new Date().toISOString(),
      };
      s.portfolio.evidence.push(entry);
      return entry;
    });
    res.status(201).json(entry);
  });
  router.post("/experiments/:id/time", async (req, res) => {
    fields(req.body, ["minutes", "category", "reference", "occurredAt"]);
    const minutes = integer(req.body.minutes, "Active minutes", 1, 1440);
    const category = choice(
      req.body.category,
      [
        "discovery",
        "sales",
        "delivery",
        "development",
        "support",
        "survey",
        "admin",
      ],
      "time category",
    );
    const reference = text(req.body.reference, "Unique time reference", 120);
    const occurredAt = timestamp(req.body.occurredAt);
    const entry = await store.mutate((s) => {
      findExperiment(s.portfolio, req.params.id);
      if (
        s.portfolio.timeEntries.some(
          (e) => e.experimentId === req.params.id && e.reference === reference,
        )
      )
        throw new HttpError(409, "Time reference already recorded");
      const entry = {
        id: randomUUID(),
        experimentId: req.params.id,
        minutes,
        category,
        reference,
        occurredAt,
      };
      s.portfolio.timeEntries.push(entry);
      return entry;
    });
    res.status(201).json(entry);
  });
  router.post("/ledger", async (req, res) => {
    fields(req.body, [
      "experimentId",
      "kind",
      "status",
      "amountCents",
      "currency",
      "reference",
      "counterpartyRef",
      "occurredAt",
      "evidenceRef",
    ]);
    const experimentId = text(req.body.experimentId, "Experiment ID");
    const kind = choice(
      req.body.kind,
      ["revenue", "expense", "refund", "expense_refund"],
      "entry kind",
    );
    const status = choice(
      req.body.status,
      ["pending", "confirmed"],
      "entry status",
    );
    const amountCents = integer(
      req.body.amountCents,
      "Amount in cents",
      1,
      100000000,
    );
    if (req.body.currency !== "EUR")
      throw new HttpError(
        400,
        "Only explicit EUR cash amounts are currently supported; do not convert points implicitly",
      );
    const reference = text(
      req.body.reference,
      "Unique transaction reference",
      120,
    );
    const evidenceRef = text(
      req.body.evidenceRef,
      "Evidence reference (no secrets)",
      200,
    );
    const counterpartyRef = req.body.counterpartyRef
      ? text(req.body.counterpartyRef, "Pseudonymous customer reference", 120)
      : null;
    const occurredAt = timestamp(req.body.occurredAt);
    const entry = await store.mutate((s) => {
      const p = s.portfolio;
      findExperiment(p, experimentId);
      if (p.entries.some((e) => e.reference === reference))
        throw new HttpError(409, "Transaction reference already recorded");
      const entry = {
        id: randomUUID(),
        experimentId,
        kind,
        status,
        amountCents,
        currency: "EUR",
        reference,
        evidenceRef,
        counterpartyRef,
        occurredAt,
        recordedAt: new Date().toISOString(),
        source: "manual-user-record",
      };
      // Record actual historical overspend too. Budget policy must never hide losses.
      p.entries.push(entry);
      return entry;
    });
    res.status(201).json(entry);
  });
  router.post("/ledger/:id/confirm", async (req, res) => {
    fields(req.body, ["evidenceRef", "occurredAt"]);
    const evidenceRef = text(req.body.evidenceRef, "Evidence reference", 200);
    const occurredAt = timestamp(req.body.occurredAt);
    const entry = await store.mutate((s) => {
      const entry = s.portfolio.entries.find((e) => e.id === req.params.id);
      if (!entry) throw new HttpError(404, "Entry not found");
      if (entry.status !== "pending")
        throw new HttpError(409, "Entry already confirmed");
      entry.status = "confirmed";
      entry.evidenceRef = evidenceRef;
      entry.occurredAt = occurredAt;
      return entry;
    });
    res.json(entry);
  });
  router.post("/ledger/:id/reverse", async (req, res) => {
    fields(req.body, ["reference", "evidenceRef", "occurredAt"]);
    const reference = text(
      req.body.reference,
      "Unique reversal reference",
      120,
    );
    const evidenceRef = text(
      req.body.evidenceRef,
      "Correction evidence reference",
      200,
    );
    const occurredAt = timestamp(req.body.occurredAt);
    const entry = await store.mutate((s) => {
      const p = s.portfolio,
        original = p.entries.find((e) => e.id === req.params.id);
      if (!original) throw new HttpError(404, "Entry not found");
      if (
        original.status !== "confirmed" ||
        original.kind === "reversal" ||
        p.entries.some((e) => e.reversesId === original.id)
      )
        throw new HttpError(
          409,
          "Only an unreversed confirmed entry can be corrected",
        );
      if (p.entries.some((e) => e.reference === reference))
        throw new HttpError(409, "Transaction reference already recorded");
      const entry = {
        ...original,
        id: randomUUID(),
        kind: "reversal",
        reversesId: original.id,
        reference,
        evidenceRef,
        occurredAt,
        recordedAt: new Date().toISOString(),
      };
      p.entries.push(entry);
      return entry;
    });
    res.status(201).json(entry);
  });
  return router;
}
