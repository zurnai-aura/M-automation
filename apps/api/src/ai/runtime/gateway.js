import { randomUUID } from "node:crypto";
import { HttpError } from "../../middleware/errors.js";
import { activePolicy, assertNoSecrets, classify } from "./policy.js";
import { assertBudget } from "./costs.js";
import { rankModels } from "./router.js";
import { addUsage } from "../accounting.js";
export function createGateway(store, config, catalog) {
  const ready = store.mutate((s) => {
    for (const c of s.ai.runtime.calls)
      if (["reserved", "inflight"].includes(c.status)) {
        c.status = "uncertain";
        s.ai.emergencyStop = true;
        s.ai.stopReason = "Runtime restart retained unresolved reservations";
      }
  });
  function allowed(s) {
    if (config.storage !== "mongodb" || !config.mongoRequireAuth)
      throw new HttpError(
        409,
        "Live runtime requires authenticated persistent MongoDB",
      );
    if (s.ai.emergencyStop || s.production.emergencyStop)
      throw new HttpError(409, "AI/production emergency stop active");
  }
  return {
    catalog,
    async quote(task, messages, tools = [], options = {}) {
      await ready;
      classify(task);
      assertNoSecrets({ messages, tools }, config);
      const row = activePolicy(store.read()),
        maxOutputTokens =
          task.maxOutputTokens ?? row.policy.limits.maxOutputTokens;
      if (
        !Number.isSafeInteger(maxOutputTokens) ||
        maxOutputTokens < 64 ||
        maxOutputTokens > row.policy.limits.maxOutputTokens
      )
        throw new HttpError(400, "Output limit outside approved policy");
      const localReview =
        task.category === "vision" &&
        task.gateway === "ollama" &&
        task.privacy === "local-only" &&
        task.dataClass === "synthetic" &&
        options.review;
      if (
        !localReview &&
        !["general", "coding", "reasoning"].includes(task.category)
      )
        throw new HttpError(
          409,
          "Media execution needs a separately implemented cost/transport adapter; catalog discovery is available",
        );
      const prepared = {
        ...task,
        maxOutputTokens,
        toolsRequired: tools.length > 0,
        payloadBytes:
          Buffer.byteLength(JSON.stringify({ messages, tools })) +
          (localReview ? 6000 : 0),
      };
      return {
        policyId: row.id,
        policyHash: row.hash,
        task: prepared,
        ...(await rankModels(
          catalog,
          row.policy,
          prepared,
          store.read(),
          options,
        )),
      };
    },
    async execute(
      task,
      messages,
      tools = [],
      { signal, excludeModels = [], review } = {},
    ) {
      if (
        review &&
        (task.category !== "vision" ||
          tools.length ||
          !Array.isArray(review.images) ||
          ![1, 2].includes(review.images.length) ||
          !review.images.every(
            (image) =>
              Buffer.isBuffer(image) &&
              image.length <= 2000000 &&
              image[0] === 255 &&
              image[1] === 216,
          ))
      )
        throw new HttpError(
          400,
          "Review requires bounded local JPEG screenshots",
        );
      const quoted = await this.quote(task, messages, tools, {
          review: !!review,
        }),
        candidate =
          quoted.candidates.find((c) => !excludeModels.includes(c.model.id)) ||
          quoted.candidates[0];
      if (!candidate)
        throw new HttpError(
          409,
          "No model meets capability, privacy and spending permissions",
        );
      const id = randomUUID(),
        call = {
          id,
          executionId: task.executionId,
          projectId: task.projectId,
          automationId: task.automationId,
          policyId: quoted.policyId,
          policyHash: quoted.policyHash,
          modelId: candidate.model.id,
          gateway: candidate.model.gateway,
          endpointTag: candidate.endpoint.tag,
          category: task.category,
          privacy: task.privacy,
          dataClass: task.dataClass,
          createdAt: new Date().toISOString(),
          status: "reserved",
          reservedMicros: candidate.cost.reserveMicros,
          estimateMicros: candidate.cost.estimateMicros,
          inputTokenUpperBound: candidate.cost.inputTokenUpperBound,
          maxOutputTokens: quoted.task.maxOutputTokens,
        };
      for (const key of ["executionId", "projectId", "automationId"])
        if (
          typeof call[key] !== "string" ||
          !/^[a-zA-Z0-9._-]{1,100}$/.test(call[key])
        )
          throw new HttpError(
            400,
            "Stable execution/project/automation scopes required",
          );
      await store.mutate((s) => {
        allowed(s);
        const p = activePolicy(s);
        if (p.id !== quoted.policyId)
          throw new HttpError(
            409,
            "Policy changed during routing; quote again",
          );
        assertBudget(s, p.policy, call);
        s.ai.runtime.calls.unshift(call);
        const attempt = {
          id,
          runtimeCallId: id,
          taskId: task.executionId,
          projectId: task.projectId,
          agentId: task.agentId || "development",
          experimentId: task.automationId,
          mode: call.gateway,
          modelId: call.modelId,
          status: "inflight",
          iteration: task.iteration || 1,
          startedAt: call.createdAt,
          reservedCostMicros: call.reservedMicros,
        };
        s.ai.attempts.unshift(attempt);
        addUsage(s.ai, attempt, { requests: 1 });
        s.ai.runtime.audit.push({
          action: "budget-reserved",
          callId: id,
          micros: call.reservedMicros,
          policyHash: call.policyHash,
          at: call.createdAt,
        });
      });
      try {
        await store.mutate((s) => {
          allowed(s);
          if (activePolicy(s).id !== call.policyId)
            throw new HttpError(409, "Policy changed before dispatch");
          s.ai.runtime.calls.find((c) => c.id === id).status = "inflight";
        });
        const start = Date.now(),
          result = await catalog.complete(candidate, {
            ...(review && { review }),
            messages,
            tools: tools.length ? tools : undefined,
            maxTokens: call.maxOutputTokens,
            signal: AbortSignal.any([
              AbortSignal.timeout(
                activePolicy(store.read()).policy.limits.timeoutMs,
              ),
              ...(signal ? [signal] : []),
            ]),
          });
        const u = result.usage;
        if (
          !u ||
          !["inputTokens", "outputTokens", "totalTokens", "costMicros"].every(
            (k) => Number.isSafeInteger(u[k]) && u[k] >= 0,
          )
        )
          throw Error("Missing accounting");
        await store.mutate((s) => {
          const c = s.ai.runtime.calls.find((c) => c.id === id),
            a = s.ai.attempts.find((a) => a.id === id);
          Object.assign(c, {
            status: "settled",
            usage: u,
            elapsedMs: Date.now() - start,
            finishedAt: new Date().toISOString(),
            providerRequestId: result.providerRequestId || null,
          });
          Object.assign(a, {
            status: "completed",
            usage: u,
            finishedAt: c.finishedAt,
            providerRequestId: c.providerRequestId,
          });
          addUsage(s.ai, a, u);
          if (u.costMicros > c.reservedMicros) {
            s.ai.emergencyStop = true;
            s.ai.stopReason =
              "Actual runtime cost exceeded reservation; audit required";
            s.ai.stopEpoch++;
            c.overrun = true;
          }
          s.ai.runtime.audit.push({
            action: "cost-reconciled",
            callId: id,
            reservedMicros: c.reservedMicros,
            actualMicros: u.costMicros,
            at: c.finishedAt,
          });
        });
        if (u.costMicros > call.reservedMicros)
          throw new HttpError(409, "Cost overrun; emergency stop activated");
        return {
          ...result,
          callId: id,
          provider: call.gateway,
          modelId: call.modelId,
        };
      } catch (error) {
        await store.mutate((s) => {
          const c = s.ai.runtime.calls.find((c) => c.id === id);
          if (c.status === "settled") return;
          const beforeDispatch = c.status === "reserved",
            knownNotCharged = beforeDispatch || error.uncertain === false;
          const uncertain = c.gateway === "openrouter" && !knownNotCharged;
          c.status = uncertain ? "uncertain" : "failed";
          if (error.providerRequestId)
            c.providerRequestId = error.providerRequestId;
          c.error =
            error instanceof HttpError
              ? error.message
              : "Provider response unavailable; token usage unmeasured";
          c.finishedAt = new Date().toISOString();
          const a = s.ai.attempts.find((a) => a.id === id);
          a.status = uncertain ? "uncertain" : "failed";
          a.code = c.error;
          a.finishedAt = c.finishedAt;
          if (uncertain) {
            s.ai.emergencyStop = true;
            s.ai.stopReason =
              "Uncertain runtime usage; reservation held until verified reconciliation";
            s.ai.stopEpoch++;
          }
        });
        throw error;
      }
    },
    async reconcile(callId, body) {
      if (typeof body.generationId !== "string")
        throw new HttpError(400, "Provider generation reference required");
      const c = store.read().ai.runtime.calls.find((c) => c.id === callId);
      if (!c || c.status !== "uncertain" || c.gateway !== "openrouter")
        throw new HttpError(
          409,
          "Only uncertain cloud calls can use provider reconciliation",
        );
      if (!c.providerRequestId || c.providerRequestId !== body.generationId)
        throw new HttpError(
          409,
          "Exact dispatch generation reference required; unresolved requests without a reference remain held",
        );
      const d = await catalog.cloud.generation(body.generationId);
      if (
        d.model !== c.modelId ||
        typeof d.created_at !== "string" ||
        Math.abs(Date.parse(d.created_at) - Date.parse(c.createdAt)) > 300000
      )
        throw new HttpError(
          409,
          "Generation does not match model and dispatch time",
        );
      const cost = Math.ceil(d.total_cost * 1e6);
      if (
        typeof d.total_cost !== "number" ||
        !Number.isSafeInteger(cost) ||
        cost < 0
      )
        throw new HttpError(409, "Verified provider cost unavailable");
      return store.mutate((s) => {
        if (
          s.ai.runtime.calls.some(
            (x) => x.id !== callId && x.providerRequestId === body.generationId,
          )
        )
          throw new HttpError(409, "Generation already assigned");
        const row = s.ai.runtime.calls.find((x) => x.id === callId);
        if (row.status !== "uncertain")
          throw new HttpError(409, "Already reconciled");
        const input = d.tokens_prompt,
          output = d.tokens_completion;
        if (![input, output].every((n) => Number.isSafeInteger(n) && n >= 0))
          throw new HttpError(409, "Verified token usage unavailable");
        row.status = "settled";
        row.usage = {
          inputTokens: input,
          outputTokens: output,
          totalTokens: input + output,
          reasoningTokens: 0,
          costMicros: cost,
        };
        row.providerRequestId = body.generationId;
        const a = s.ai.attempts.find((a) => a.id === callId);
        a.status = "completed";
        a.usage = row.usage;
        addUsage(s.ai, a, row.usage);
        s.ai.runtime.audit.push({
          action: "provider-reconciliation",
          callId,
          providerRequestId: body.generationId,
          actualMicros: cost,
          at: new Date().toISOString(),
        });
        return {
          status: row.status,
          usage: row.usage,
          note: "Emergency stop remains until owner reviews and resumes",
        };
      });
    },
  };
}
