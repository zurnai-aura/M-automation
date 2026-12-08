import { randomUUID } from "node:crypto";
import { HttpError } from "../middleware/errors.js";
import { evaluateExperiment } from "../portfolio/analytics.js";
export function createModuleEngine(store, modules) {
  const active = new Set(),
    calls = [];
  return {
    list: () =>
      modules.map(({ run, ...metadata }) => ({
        ...metadata,
        enabled: store.read().portfolio.moduleSettings[metadata.id] === true,
      })),
    async run(id, input = {}) {
      const module = modules.find((m) => m.id === id);
      if (!module) throw new HttpError(404, "Module not found");
      if (active.has(id))
        throw new HttpError(409, "This module is already running");
      // Fail closed: no spending, network publication or risky actions in this release.
      if (module.execution !== "local" || module.estimatedCostCents !== 0)
        throw new HttpError(
          403,
          "External or paid actions require a separately implemented approval workflow",
        );
      const started = Date.now();
      while (calls.length && calls[0] < started - 3600000) calls.shift();
      if (calls.length >= 60)
        throw new HttpError(429, "Module run limit reached; retry in one hour");
      const portfolio = store.read().portfolio;
      if (portfolio.moduleSettings[id] !== true)
        throw new HttpError(409, "Module disabled");
      const experiment = portfolio.experiments.find(
        (e) => e.id === module.experimentId,
      );
      if (
        experiment &&
        (["paused", "stopped"].includes(experiment.stage) ||
          evaluateExperiment(portfolio, experiment).recommendation === "pause")
      )
        throw new HttpError(409, "Experiment paused, stopped or over budget");
      active.add(id);
      calls.push(started);
      const runId = randomUUID();
      try {
        const result = await module.run({ input, store });
        await store.mutate((state) => {
          state.portfolio.runs.unshift({
            id: runId,
            moduleId: id,
            status: "succeeded",
            startedAt: new Date(started).toISOString(),
            durationMs: Date.now() - started,
            costCents: 0,
            rowsChecked: result.rowsChecked ?? null,
            issueCount: result.issueCount ?? null,
          });
          state.portfolio.runs = state.portfolio.runs.slice(0, 200);
        });
        return { runId, result };
      } catch (error) {
        await store.mutate((state) => {
          state.portfolio.runs.unshift({
            id: runId,
            moduleId: id,
            status: "failed",
            startedAt: new Date(started).toISOString(),
            durationMs: Date.now() - started,
            costCents: 0,
          });
          state.portfolio.runs = state.portfolio.runs.slice(0, 200);
        });
        throw error;
      } finally {
        active.delete(id);
      }
    },
  };
}
