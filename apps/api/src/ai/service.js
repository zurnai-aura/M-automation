import { randomUUID, createHash } from "node:crypto";
import { HttpError } from "../middleware/errors.js";
import { OpenRouterProvider, ProviderError } from "./openrouter.js";
import { MockAIProvider } from "./mock.js";
import { selectModels } from "./models.js";
import { agentRoles } from "./state.js";
import {
  validateBriefInput,
  briefMessages,
  validateBriefOutput,
} from "./workflow.js";
import { fields, text, integer } from "../portfolio/validation.js";
const blank = () => ({
  requests: 0,
  inputTokens: 0,
  outputTokens: 0,
  totalTokens: 0,
  reasoningTokens: 0,
  costMicros: 0,
});
function windows(at) {
  const iso = new Date(at).toISOString();
  return { day: iso.slice(0, 10), month: iso.slice(0, 7) };
}
function counter(state, mode, at) {
  const { day, month } = windows(at);
  state.usageByDay ??= {};
  state.usageByMonth ??= {};
  return [
    (state.usageByDay[`${mode}:${day}`] ??= {
      ...blank(),
      byAgent: {},
      byExperiment: {},
    }),
    (state.usageByMonth[`${mode}:${month}`] ??= {
      ...blank(),
      byAgent: {},
      byExperiment: {},
    }),
  ];
}
function addUsage(ai, attempt, delta) {
  for (const window of counter(ai, attempt.mode, attempt.startedAt)) {
    for (const target of [
      window,
      (window.byAgent[attempt.agentId] ??= blank()),
      (window.byExperiment[attempt.experimentId] ??= blank()),
    ]) {
      for (const [key, value] of Object.entries(delta)) target[key] += value;
    }
  }
}
function stopState(ai, reason) {
  ai.emergencyStop = true;
  ai.stopReason = reason;
  ai.stopEpoch++;
}
export function createAIService(
  store,
  config,
  { provider, now = () => Date.now() } = {},
) {
  const settings = config.ai;
  const chosen =
    provider ??
    (settings.mode === "mock"
      ? new MockAIProvider()
      : new OpenRouterProvider(settings));
  const liveConnection = new OpenRouterProvider(settings);
  const controllers = new Map();
  let catalog = null,
    refreshAt = 0;
  const ready = store.mutate((s) => {
    s.ai.usageByDay ??= {};
    s.ai.usageByMonth ??= {};
    const interrupted = s.ai.attempts.filter((a) => a.status === "inflight");
    for (const a of interrupted) a.status = "uncertain";
    for (const t of s.ai.tasks)
      if (t.status === "running") t.status = "interrupted";
    if (interrupted.length)
      stopState(
        s.ai,
        "Interrupted provider request; reconcile usage before resuming",
      );
  });
  async function models(force = false) {
    await ready;
    if (!catalog || force || now() - refreshAt > 300000) {
      catalog = await chosen.listModels();
      refreshAt = now();
    }
    return catalog;
  }
  function publicConfig() {
    const { apiKey, ...safe } = settings;
    return {
      ...safe,
      keyConfigured: Boolean(apiKey),
      provider: chosen.id,
      durable: config.storage === "mongodb",
      paidExecutionEnabled: false,
      privacy:
        "Only public/synthetic input; cloud requests require no data collection and ZDR. No guarantee of EU residency.",
      budgetsCurrency: "USD",
      budgetTimezone: "UTC",
      externalActionsEnabled: false,
    };
  }
  function limits() {
    const saved = store.read().ai.limits || {};
    return Object.fromEntries(
      [
        "dailyBudgetMicros",
        "monthlyBudgetMicros",
        "maxRequestsPerDay",
        "maxRequestsPerTask",
        "maxIterationsPerTask",
        "maxOutputTokens",
      ].map((key) => [
        key,
        Math.min(settings[key], saved[key] ?? settings[key]),
      ]),
    );
  }
  async function overview() {
    await ready;
    const s = store.read(),
      a = s.ai,
      { day, month } = windows(now());
    const current = (mode) => ({
      day: a.usageByDay[`${mode}:${day}`] || blank(),
      month: a.usageByMonth[`${mode}:${month}`] || blank(),
    });
    return {
      config: publicConfig(),
      limits: limits(),
      emergencyStop: a.emergencyStop,
      stopReason: a.stopReason,
      agents: agentRoles.map(([id, name]) => ({
        id,
        name,
        implemented: id === "sales",
        ...a.assignments[id],
      })),
      usage: { live: current("openrouter"), mock: current("mock") },
      models: catalog || [],
      catalogUpdatedAt: refreshAt ? new Date(refreshAt).toISOString() : null,
      tasks: a.tasks,
      attempts: a.attempts,
      approvals: a.approvals,
      permissions: {
        modelTools: false,
        outreach: false,
        contracts: false,
        spending: false,
        finalDelivery: false,
      },
      experiments: s.portfolio.experiments.map((e) => ({
        id: e.id,
        name: e.name,
        stage: e.stage,
      })),
      evidence: [...s.portfolio.evidence, ...(s.ai.demoEvidence || [])].map(
        (e) => ({
          id: e.id,
          experimentId: e.experimentId,
          kind: e.kind,
          note: e.note,
          sourceUrl: e.sourceUrl,
        }),
      ),
    };
  }
  function assertAllowed(s, experimentId, epoch) {
    const a = s.ai;
    if (a.emergencyStop || (epoch !== undefined && epoch !== a.stopEpoch))
      throw new HttpError(
        409,
        "AI emergency stop is active or this run was cancelled",
      );
    if (a.attempts.some((r) => r.status === "uncertain"))
      throw new HttpError(409, "Uncertain usage must be reconciled first");
    if (settings.mode !== "mock" && config.storage !== "mongodb")
      throw new HttpError(
        409,
        "Live AI requires MongoDB so usage limits survive restarts",
      );
    const experiment = s.portfolio.experiments.find(
      (e) => e.id === experimentId,
    );
    if (!experiment || ["paused", "stopped"].includes(experiment.stage))
      throw new HttpError(409, "Experiment is unavailable or paused/stopped");
    const mode = settings.mode,
      { day, month } = windows(now());
    const dayUsage = a.usageByDay[`${mode}:${day}`] || blank(),
      monthUsage = a.usageByMonth[`${mode}:${month}`] || blank();
    if (dayUsage.requests >= limits().maxRequestsPerDay)
      throw new HttpError(429, "Local daily AI request limit reached");
    if (
      mode !== "mock" &&
      (dayUsage.costMicros > limits().dailyBudgetMicros ||
        monthUsage.costMicros > limits().monthlyBudgetMicros)
    )
      throw new HttpError(409, "AI spending limit exceeded");
  }
  async function settle(
    attemptId,
    { usage, status, code, providerRequestId, reportedModel } = {},
  ) {
    await store.mutate((s) => {
      const a = s.ai,
        attempt = a.attempts.find((r) => r.id === attemptId);
      if (!attempt || attempt.status !== "inflight")
        throw new HttpError(409, "Attempt already settled");
      attempt.status = status;
      attempt.finishedAt = new Date(now()).toISOString();
      if (code) attempt.code = code;
      if (providerRequestId) attempt.providerRequestId = providerRequestId;
      if (reportedModel) attempt.reportedModel = reportedModel;
      if (usage) {
        attempt.usage = usage;
        addUsage(a, attempt, usage);
      }
      if (status === "uncertain")
        stopState(
          a,
          "Provider usage is uncertain; reconcile with provider before resuming",
        );
      if (usage?.costMicros > 0)
        stopState(
          a,
          "Non-zero cost observed in free-only mode; execution stopped for owner review",
        );
    });
  }
  return {
    overview,
    models,
    async setLimits(body) {
      await ready;
      const allowed = [
        "dailyBudgetMicros",
        "monthlyBudgetMicros",
        "maxRequestsPerDay",
        "maxRequestsPerTask",
        "maxIterationsPerTask",
        "maxOutputTokens",
      ];
      fields(body, allowed);
      for (const [key, value] of Object.entries(body))
        integer(
          value,
          key,
          key.endsWith("Micros") ? 0 : key === "maxOutputTokens" ? 64 : 1,
          settings[key],
        );
      await store.mutate((s) => {
        s.ai.limits = { ...s.ai.limits, ...body };
      });
      return { limits: limits(), paidExecutionEnabled: false };
    },
    async connection() {
      await ready;
      if (!settings.apiKey)
        throw new HttpError(
          409,
          "Add OPENROUTER_API_KEY to the local root .env file",
        );
      return liveConnection.status(); // Read-only, even while inference mode remains mock.
    },
    async assign(agentId, body) {
      await ready;
      fields(body, ["primaryModel", "fallbackModels", "enabled"]);
      if (!agentRoles.some(([id]) => id === agentId))
        throw new HttpError(404, "Unknown agent role");
      if (
        typeof body.enabled !== "boolean" ||
        (body.primaryModel !== null && typeof body.primaryModel !== "string") ||
        !Array.isArray(body.fallbackModels) ||
        body.fallbackModels.length > 2 ||
        body.fallbackModels.some((v) => typeof v !== "string")
      )
        throw new HttpError(400, "Invalid agent assignment");
      if (!body.primaryModel && body.fallbackModels.length)
        throw new HttpError(400, "Fallbacks need a primary model");
      const assignment = {
        primaryModel: body.primaryModel,
        fallbackModels: body.fallbackModels,
        enabled: body.enabled,
      };
      if (
        new Set(
          [assignment.primaryModel, ...assignment.fallbackModels].filter(
            Boolean,
          ),
        ).size !==
        [assignment.primaryModel, ...assignment.fallbackModels].filter(Boolean)
          .length
      )
        throw new HttpError(400, "Duplicate assigned model");
      if (assignment.primaryModel)
        selectModels(await models(true), assignment, "simple", 3);
      await store.mutate((s) => {
        s.ai.assignments[agentId] = assignment;
      });
      return assignment;
    },
    async emergencyStop(stopped, reason) {
      await ready;
      if (typeof stopped !== "boolean")
        throw new HttpError(400, "stopped must be boolean");
      text(reason, "Owner stop/resume reason", 300);
      if (
        !stopped &&
        (controllers.size ||
          store
            .read()
            .ai.attempts.some((a) =>
              ["uncertain", "inflight"].includes(a.status),
            ))
      )
        throw new HttpError(
          409,
          "Wait for active requests and reconcile uncertain usage before resuming",
        );
      await store.mutate((s) => {
        s.ai.emergencyStop = stopped;
        s.ai.stopReason = reason;
        s.ai.stopEpoch++;
      });
      if (stopped)
        for (const controller of controllers.values()) controller.abort();
      return { stopped };
    },
    async runBrief(body) {
      await ready;
      const initial = store.read(),
        input = validateBriefInput(body, initial),
        assignment = initial.ai.assignments.sales;
      if (!assignment.enabled)
        throw new HttpError(409, "Sales Agent is disabled");
      const maxAttempts = Math.min(
        limits().maxRequestsPerTask,
        limits().maxIterationsPerTask,
        input.maxIterations ?? limits().maxIterationsPerTask,
      );
      const taskId = randomUUID();
      // Reserve task identity before asynchronous discovery: repeat requests cannot create loops.
      await store.mutate((s) => {
        assertAllowed(s, input.context.experimentId);
        if (s.ai.tasks.some((t) => t.requestId === input.requestId))
          throw new HttpError(
            409,
            "Task request already used; inspect the saved task rather than retrying it",
          );
        if (s.ai.tasks.some((t) => t.status === "running"))
          throw new HttpError(
            409,
            "One AI task at a time in this single-process foundation",
          );
        s.ai.tasks.unshift({
          id: taskId,
          requestId: input.requestId,
          agentId: "sales",
          experimentId: input.context.experimentId,
          mode: settings.mode,
          status: "running",
          contextHash: input.hash,
          createdAt: new Date(now()).toISOString(),
        });
      });
      const epoch = initial.ai.stopEpoch,
        controller = new AbortController();
      controllers.set(taskId, controller);
      let finalCode = "No verified-free capable model available";
      try {
        const candidates = selectModels(
          await models(true),
          assignment,
          input.context.complexity,
          maxAttempts,
        );
        if (
          candidates.some(
            (m) =>
              m.contextLength <
              Buffer.byteLength(
                JSON.stringify(briefMessages(input.context)),
                "utf8",
              ) +
                limits().maxOutputTokens,
          )
        )
          throw new HttpError(
            409,
            "Task context exceeds the conservative model context bound",
          );
        if (!candidates.length) throw new HttpError(409, finalCode);
        for (const [index, model] of candidates.entries()) {
          const attemptId = randomUUID();
          await store.mutate((s) => {
            assertAllowed(s, input.context.experimentId, epoch);
            if (
              index >=
              Math.min(
                limits().maxRequestsPerTask,
                limits().maxIterationsPerTask,
              )
            )
              throw new HttpError(
                409,
                "Task limit was reduced; stopping further iterations",
              );
            if (!s.ai.assignments.sales.enabled)
              throw new HttpError(409, "Sales Agent disabled");
            // Revalidate the actual selected entry and zero pricing before each request.
            if (!model.isFree)
              throw new HttpError(403, "Paid fallback is prohibited");
            const attempt = {
              id: attemptId,
              taskId,
              agentId: "sales",
              experimentId: input.context.experimentId,
              mode: settings.mode,
              modelId: model.id,
              status: "inflight",
              iteration: index + 1,
              startedAt: new Date(now()).toISOString(),
              reservedCostMicros: 0,
            };
            s.ai.attempts.unshift(attempt);
            addUsage(s.ai, attempt, { requests: 1 });
          });
          let result;
          try {
            result = await chosen.complete({
              model,
              messages: briefMessages(input.context),
              maxTokens: limits().maxOutputTokens,
              signal: controller.signal,
            });
          } catch (error) {
            const uncertain = error.uncertain !== false;
            await settle(attemptId, {
              status: uncertain ? "uncertain" : "failed",
              code:
                error instanceof ProviderError
                  ? error.code
                  : "Provider request failed",
              ...(!uncertain
                ? {
                    usage: {
                      inputTokens: 0,
                      outputTokens: 0,
                      totalTokens: 0,
                      reasoningTokens: 0,
                      costMicros: 0,
                    },
                  }
                : {}),
            });
            finalCode =
              error instanceof ProviderError
                ? error.code
                : "Provider request failed";
            if (
              uncertain ||
              controller.signal.aborted ||
              error.status === 401 ||
              /HTTP (402|403)/.test(finalCode)
            )
              throw new HttpError(502, finalCode);
            continue; // Only an explicitly zero-charge failure can try another free model.
          }
          await settle(attemptId, {
            status: "succeeded",
            usage: result.usage,
            providerRequestId: result.providerRequestId,
            reportedModel: result.reportedModel,
          });
          if (result.usage.costMicros > 0)
            throw new HttpError(
              409,
              "Non-zero free-model charge detected; emergency stop activated",
            );
          if (store.read().ai.stopEpoch !== epoch || controller.signal.aborted)
            throw new HttpError(
              409,
              "Run cancelled; generated content was not published",
            );
          let brief;
          try {
            brief = validateBriefOutput(result.content, input.context);
          } catch {
            finalCode =
              "Model produced an invalid brief; bounded free escalation exhausted";
            continue;
          }
          const approvalId = randomUUID(),
            artifactHash = createHash("sha256")
              .update(JSON.stringify(brief))
              .digest("hex");
          await store.mutate((s) => {
            if (s.ai.stopEpoch !== epoch || s.ai.emergencyStop)
              throw new HttpError(409, "Run stopped before draft storage");
            const experiment = s.portfolio.experiments.find(
              (e) => e.id === input.context.experimentId,
            );
            if (!experiment || ["paused", "stopped"].includes(experiment.stage))
              throw new HttpError(
                409,
                "Experiment paused before draft storage",
              );
            const task = s.ai.tasks.find((t) => t.id === taskId);
            Object.assign(task, {
              status: "draft",
              finishedAt: new Date(now()).toISOString(),
              brief,
              approvalId,
              artifactHash,
              modelId: model.id,
            });
            s.ai.approvals.unshift({
              id: approvalId,
              taskId,
              artifactHash,
              type: "internal-draft-review",
              status: "pending",
              externalExecutionAuthorized: false,
              createdAt: new Date(now()).toISOString(),
            });
            s.ai.memories.unshift({
              id: randomUUID(),
              taskId,
              experimentId: task.experimentId,
              evidenceIds: input.context.evidence.map((e) => e.id),
              contextHash: input.hash,
              outcome: "draft-needs-owner-review",
              createdAt: new Date(now()).toISOString(),
            });
          });
          return {
            taskId,
            approvalId,
            brief,
            mode: settings.mode,
            modelId: model.id,
            externalExecutionAuthorized: false,
          };
        }
        throw new HttpError(502, finalCode);
      } catch (error) {
        await store.mutate((s) => {
          const task = s.ai.tasks.find((t) => t.id === taskId);
          task.status = "failed";
          task.failure =
            error instanceof HttpError ? error.message : "Task failed";
          task.finishedAt = new Date(now()).toISOString();
        });
        throw error;
      } finally {
        controllers.delete(taskId);
      }
    },
    async review(approvalId, decision, note) {
      await ready;
      if (!["approved", "rejected"].includes(decision))
        throw new HttpError(400, "Invalid review decision");
      text(note, "Review note", 500);
      await store.mutate((s) => {
        const approval = s.ai.approvals.find((a) => a.id === approvalId);
        if (!approval) throw new HttpError(404, "Approval not found");
        if (approval.status !== "pending")
          throw new HttpError(409, "Draft already reviewed");
        const task = s.ai.tasks.find((t) => t.id === approval.taskId);
        if (
          !task?.brief ||
          approval.artifactHash !==
            createHash("sha256")
              .update(JSON.stringify(task.brief))
              .digest("hex")
        )
          throw new HttpError(409, "Draft changed; approval is invalid");
        Object.assign(approval, {
          status: decision,
          note,
          reviewedAt: new Date(now()).toISOString(),
        });
        task.status = decision === "approved" ? "reviewed" : "rejected";
      });
      return {
        decision,
        externalExecutionAuthorized: false,
        note: "Internal draft review only; no message, contract, expense or delivery was executed.",
      };
    },
    async reconcile(attemptId, body) {
      await ready;
      fields(body, [
        "costMicros",
        "inputTokens",
        "outputTokens",
        "evidenceRef",
      ]);
      integer(body.costMicros, "Actual provider USD micro-cost", 0, 1000000000);
      integer(body.inputTokens, "Input tokens", 0, 10000000);
      integer(body.outputTokens, "Output tokens", 0, 10000000);
      text(body.evidenceRef, "Provider reconciliation reference", 200);
      await store.mutate((s) => {
        const a = s.ai.attempts.find((r) => r.id === attemptId);
        if (!a || a.status !== "uncertain")
          throw new HttpError(409, "Only uncertain attempts may be reconciled");
        a.status = "owner-reconciled";
        a.reconciliationRef = body.evidenceRef;
        a.usage = {
          costMicros: body.costMicros,
          inputTokens: body.inputTokens,
          outputTokens: body.outputTokens,
          totalTokens: body.inputTokens + body.outputTokens,
          reasoningTokens: 0,
        };
        addUsage(s.ai, a, a.usage);
        if (body.costMicros > 0)
          stopState(s.ai, "Owner-recorded charge requires budget review");
      });
      return {
        reconciled: true,
        source: "owner-recorded, not independently provider-verified",
      };
    },
  };
}
