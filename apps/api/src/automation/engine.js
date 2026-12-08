import { randomUUID } from "node:crypto";
import { createAdapters } from "../adapters/mock.js";
import { HttpError } from "../middleware/errors.js";
import { Opportunity } from "../models/index.js";
import { evaluateExperiment } from "../portfolio/analytics.js";
export function addActivity(state, level, module, message, now = new Date()) {
  state.activities.unshift({
    id: randomUUID(),
    level,
    module,
    message,
    createdAt: now.toISOString(),
  });
  state.activities = state.activities.slice(0, 200);
}
export function createEngine(store, adapters = createAdapters()) {
  let running = false;
  let scans = [];
  return {
    async run() {
      if (running) throw new HttpError(409, "A scan is already running");
      const now = new Date();
      scans = scans.filter((time) => +now - time < 3600000);
      if (scans.length >= 60)
        throw new HttpError(
          429,
          "Mock scan limit reached. Try again in one hour.",
        );
      running = true;
      try {
        return await store.mutate(async (state) => {
          const portfolio = state.portfolio;
          const surveyExperiment = portfolio?.experiments.find(
            (e) => e.id === "survey-pilot",
          );
          if (
            portfolio?.moduleSettings["survey-discovery"] === false ||
            (surveyExperiment &&
              (["paused", "stopped"].includes(surveyExperiment.stage) ||
                evaluateExperiment(portfolio, surveyExperiment)
                  .recommendation === "pause"))
          ) {
            throw new HttpError(
              409,
              "Survey experiment paused, stopped, disabled or over budget",
            );
          }
          if (!state.settings.modules.discovery)
            throw new HttpError(
              409,
              "Enable opportunity discovery in Settings first",
            );
          scans.push(+now);
          let added = 0,
            duplicates = 0,
            errors = 0;
          const keys = new Set(
            state.opportunities.map((o) => `${o.platformId}:${o.externalId}`),
          );
          for (const adapter of adapters) {
            const platform = state.platforms.find(
              (p) => p.id === adapter.platformId,
            );
            if (!platform?.enabled) continue;
            if (adapter.mode !== "mock")
              throw new HttpError(
                403,
                "Live adapters are not enabled in this MVP",
              );
            try {
              const batch = await adapter.discover();
              if (!Array.isArray(batch))
                throw new Error("Invalid adapter output");
              // Validate the full batch before adding any records. Use the same
              // model contract that future normalized MongoDB collections use.
              const discovered = [];
              for (const candidate of batch) {
                if (
                  candidate.platformId !== adapter.platformId ||
                  candidate.source !== "mock" ||
                  candidate.status !== "available"
                ) {
                  throw new Error("Invalid adapter output");
                }
                const { id, ...metadata } = candidate;
                const record = new Opportunity({ ...metadata, _id: id });
                await record.validate();
                const { _id, ...normalized } = record.toObject();
                discovered.push({ id: _id, ...normalized });
              }
              for (const opportunity of discovered) {
                const key = `${opportunity.platformId}:${opportunity.externalId}`;
                if (keys.has(key)) {
                  duplicates++;
                  continue;
                }
                keys.add(key);
                state.opportunities.push(opportunity);
                added++;
              }
              platform.lastSyncedAt = now.toISOString();
            } catch {
              errors++;
              addActivity(
                state,
                "error",
                "discovery",
                `${platform.name}: mock discovery failed. Retry on the next scan.`,
                now,
              );
            }
          }
          addActivity(
            state,
            errors ? "warning" : "success",
            "discovery",
            `Mock scan finished: ${added} new, ${duplicates} duplicates skipped, ${errors} errors.`,
            now,
          );
          if (state.settings.modules.notifications && added > 0)
            addActivity(
              state,
              "info",
              "notifications",
              `${added} new mock opportunities are ready to review.`,
              now,
            );
          return { added, duplicates, errors, scannedAt: now.toISOString() };
        });
      } finally {
        running = false;
      }
    },
  };
}
export function startScheduler(engine, config) {
  if (!config.scheduler) return () => {};
  const timer = setInterval(() => {
    engine.run().catch((error) => {
      if (error.status !== 409)
        console.error(
          "Scheduled mock scan failed; inspect local configuration.",
        );
    });
  }, config.scanIntervalMinutes * 60000);
  timer.unref();
  return () => clearInterval(timer);
}
