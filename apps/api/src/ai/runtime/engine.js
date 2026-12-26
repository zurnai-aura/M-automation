import { randomUUID } from "node:crypto";
import { HttpError } from "../../middleware/errors.js";
import { activePolicy, assertNoSecrets } from "./policy.js";
export function createAgentEngine(store, config, gateway) {
  const controllers = new Map(),
    workflows = new Map();
  const ready = store.mutate((s) => {
    for (const t of s.ai.runtime.tasks)
      if (["queued", "running"].includes(t.status)) {
        t.status = "interrupted";
        t.error =
          "Execution interrupted; resume requires an explicit new revision";
      }
  });
  function allowed(s, epoch) {
    if (
      s.ai.emergencyStop ||
      s.production.emergencyStop ||
      (epoch !== undefined && s.ai.stopEpoch !== epoch)
    )
      throw new HttpError(409, "Emergency stop active");
    if (config.storage !== "mongodb" || !config.mongoRequireAuth)
      throw new HttpError(409, "Authenticated persistence required");
    return activePolicy(s);
  }
  async function event(id, kind, detail) {
    await store.mutate((s) => {
      const t = s.ai.runtime.tasks.find((t) => t.id === id);
      t.events.push({ kind, detail, at: new Date().toISOString() });
    });
  }
  async function execute(id) {
    const controller = new AbortController();
    controllers.set(id, controller);
    const timer = setTimeout(() => controller.abort(), 900000),
      started = Date.now();
    let task, workflow, context;
    try {
      const state = store.read();
      allowed(state);
      task = state.ai.runtime.tasks.find((t) => t.id === id);
      workflow = workflows.get(task.workflow);
      await store.mutate((s) => {
        s.ai.runtime.tasks.find((t) => t.id === id).status = "running";
      });
      context = await workflow.prepare(task);
      context.signal = controller.signal;
      context.stopEpoch = store.read().ai.stopEpoch;
      let errors = [],
        used = [];
      const maxSteps = Math.min(
        16,
        activePolicy(store.read()).policy.limits.maxSteps,
      );
      let publishing = false;
      async function publish(qa, modelId, steps) {
        publishing = true;
        const checkPolicy = () => {
          const row = allowed(store.read(), context.stopEpoch);
          if (row.id !== task.policyId || controller.signal.aborted)
            throw new HttpError(409, "Execution stopped or policy changed");
          return row.policy;
        };
        checkPolicy();
        if (task.brief?.visualReview) {
          qa = await workflow.review(
            task,
            context,
            qa,
            async (messages, review) => {
              const policy = checkPolicy();
              if (++steps > maxSteps)
                throw new HttpError(
                  409,
                  "No approved step left for screenshot comparison",
                );
              return gateway.execute(
                {
                  gateway: "ollama",
                  privacy: "local-only",
                  dataClass: "synthetic",
                  category: "vision",
                  agentId: "visual-review",
                  projectId: task.projectId,
                  automationId: task.automationId,
                  executionId: id,
                  iteration: steps,
                  maxOutputTokens: Math.min(450, policy.limits.maxOutputTokens),
                },
                messages,
                [],
                { signal: controller.signal, review },
              );
            },
            maxSteps - steps,
          );
          await event(
            id,
            "visual-review",
            qa.visualReview ?? { skipped: qa.auditSkipped },
          );
        }
        checkPolicy();
        await workflow.finalize(task, context, qa);
        await store.mutate((s) => {
          const t = s.ai.runtime.tasks.find((t) => t.id === id);
          t.status = "awaiting-review";
          t.finishedAt = new Date().toISOString();
          t.elapsedMs = Date.now() - started;
          const calls = s.ai.runtime.calls.filter((c) => c.executionId === id);
          t.metrics = {
            calls: calls.length,
            inputTokens: calls.reduce(
              (n, c) => n + (c.usage?.inputTokens || 0),
              0,
            ),
            outputTokens: calls.reduce(
              (n, c) => n + (c.usage?.outputTokens || 0),
              0,
            ),
            costMicros: calls.reduce(
              (n, c) => n + (c.usage?.costMicros || 0),
              0,
            ),
            humanInterventionsDuringRun: 0,
            measurement:
              "engine-observed run only; excludes setup/engineering and owner review",
          };
          s.ai.runtime.benchmarks.push({
            taskId: id,
            modelId: modelId || qa.visualReview?.critique.model || "chromium",
            category: task.reviewOnly
              ? qa.visualReview
                ? "vision"
                : "browser-qa"
              : task.routing.category,
            workflow: task.workflow,
            passed: true,
            elapsedMs: t.elapsedMs,
            costMicros: t.metrics.costMicros,
            humanInterventions: 0,
            designQuality: qa.visualReview ? "locally-reviewed" : "unmeasured",
            at: t.finishedAt,
          });
        });
      }
      if (task.reviewOnly) {
        const baseline = await workflow.verify(task, context);
        await event(id, "independent-verification", baseline);
        if (!baseline.passed)
          throw new HttpError(422, "Existing design failed recheck");
        await publish(baseline, null, 0);
        return;
      }
      for (let iteration = 1; iteration <= maxSteps; iteration++) {
        const policy = allowed(store.read(), context.stopEpoch);
        if (controller.signal.aborted)
          throw new HttpError(409, "Execution cancelled");
        if (policy.id !== task.policyId)
          throw new HttpError(409, "Policy changed; replan task");
        const messages = await workflow.messages(task, context, errors);
        assertNoSecrets(messages, config);
        const definitions = workflow.registry.definitions(task.permissions);
        const tools =
          workflow.scopeTools?.(definitions, context) ?? definitions;
        let response;
        try {
          response = await gateway.execute(
            {
              ...task.routing,
              executionId: id,
              projectId: task.projectId,
              automationId: task.automationId,
              iteration,
            },
            messages,
            tools,
            {
              signal: controller.signal,
              excludeModels:
                policy.policy.escalation && iteration > 1 ? used : [],
            },
          );
        } catch (error) {
          if (
            error.uncertain === false &&
            policy.policy.localFallback &&
            task.routing.privacy !== "local-only"
          ) {
            task.routing = { ...task.routing, gateway: "ollama" };
            errors = [
              "Approved local fallback after known nonbillable cloud rejection",
            ];
            await event(id, "local-fallback", { reason: error.message });
            continue;
          }
          throw error;
        }
        used.push(response.modelId);
        await event(id, "model-response", {
          iteration,
          callId: response.callId,
          modelId: response.modelId,
          gateway: response.provider,
        });
        await store.mutate((s) => {
          s.ai.runtime.tasks.find((t) => t.id === id).context = {
            iteration,
            lastCallId: response.callId,
            lastErrors: errors,
          };
        });
        try {
          if (
            !Array.isArray(response.toolCalls) ||
            response.toolCalls.length !== 1
          )
            throw new HttpError(
              422,
              "Exactly one authorized tool action required",
            );
          allowed(store.read(), context.stopEpoch);
          const result = await workflow.registry.execute(
            response.toolCalls[0],
            {
              ...context,
              task,
              permissions: task.permissions,
              signal: controller.signal,
            },
          );
          await event(id, "tool-executed", {
            name: response.toolCalls[0].function.name,
            result,
          });
          allowed(store.read(), context.stopEpoch);
          const qa = await workflow.verify(task, context);
          if (qa.pending) {
            await event(id, "implementation-in-progress", {
              missing: qa.missing,
            });
            errors = [];
            continue;
          }
          await event(id, "independent-verification", qa);
          if (!qa.passed)
            throw new HttpError(
              422,
              JSON.stringify(qa.failures).slice(0, 3500),
            );
          await publish(qa, response.modelId, iteration);
          return;
        } catch (error) {
          if (publishing) throw error;
          errors = [
            error instanceof HttpError
              ? error.message
              : "Tool/verification failed; inspect bounded execution evidence",
          ];
          await event(id, "repair-required", { iteration, errors });
          await store.mutate((s) =>
            s.ai.runtime.benchmarks.push({
              taskId: id,
              modelId: response.modelId,
              category: task.routing.category,
              workflow: task.workflow,
              passed: false,
              designQuality: "unmeasured",
              at: new Date().toISOString(),
            }),
          );
          if (!policy.policy.escalation) used = [];
        }
      }
      throw new HttpError(
        422,
        "Approved execution loop exhausted without verified deliverable",
      );
    } catch (error) {
      await store.mutate((s) => {
        const t = s.ai.runtime.tasks.find((t) => t.id === id);
        t.status = controller.signal.aborted ? "cancelled" : "failed";
        t.error =
          error instanceof HttpError
            ? error.message
            : "Execution failed; inspect bounded activity records";
        t.elapsedMs = Date.now() - started;
        t.finishedAt = new Date().toISOString();
      });
      if (workflow?.failed) await workflow.failed(task, context);
    } finally {
      await store.mutate((s) => {
        const t = s.ai.runtime.tasks.find((t) => t.id === id);
        const calls = s.ai.runtime.calls.filter((c) => c.executionId === id);
        t.metrics = {
          calls: calls.length,
          inputTokens: calls.reduce(
            (n, c) => n + (c.usage?.inputTokens || 0),
            0,
          ),
          outputTokens: calls.reduce(
            (n, c) => n + (c.usage?.outputTokens || 0),
            0,
          ),
          costMicros: calls.reduce((n, c) => n + (c.usage?.costMicros || 0), 0),
          apiCostUncertain: calls.some((c) => c.status === "uncertain"),
          tokenUsageIncomplete: calls.some((c) => !c.usage),
          humanInterventionsDuringRun: 0,
          measurement:
            "engine-observed run only; excludes setup/engineering, electricity, hardware and owner review",
        };
      });
      clearTimeout(timer);
      controllers.delete(id);
    }
  }
  return {
    register(workflow) {
      if (workflows.has(workflow.id))
        throw Error("Workflow already registered");
      workflows.set(workflow.id, workflow);
    },
    async start(input) {
      await ready;
      assertNoSecrets(input, config);
      const wf = workflows.get(input.workflow);
      if (!wf) throw new HttpError(404, "Unknown workflow");
      const id = randomUUID();
      await store.mutate((s) => {
        const policy = allowed(s);
        if (
          !policy.policy.permissions.workflows.includes(wf.id) ||
          wf.permissions.some(
            (name) => !policy.policy.permissions.tools.includes(name),
          )
        )
          throw new HttpError(
            403,
            "Workflow tools are not in the owner-approved policy",
          );
        if (s.ai.runtime.tasks.length >= 100)
          throw new HttpError(409, "Task cap reached");
        if (s.ai.runtime.tasks.some((t) => t.requestId === input.requestId))
          throw new HttpError(409, "Duplicate execution request");
        if (
          s.ai.runtime.tasks.some((t) =>
            ["queued", "running"].includes(t.status),
          )
        )
          throw new HttpError(409, "One project execution at a time");
        s.ai.runtime.tasks.unshift({
          ...input,
          id,
          status: "queued",
          policyId: policy.id,
          policyHash: policy.hash,
          permissions: wf.permissions,
          plan: wf.plan,
          events: [],
          createdAt: new Date().toISOString(),
        });
      });
      setImmediate(() => void execute(id));
      return { id, status: "queued" };
    },
    stop() {
      for (const c of controllers.values()) c.abort();
    },
  };
}
