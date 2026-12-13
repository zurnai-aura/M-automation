import { readFile, mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fingerprint } from "../apps/api/src/ai/runtime/policy.js";
const proposal = JSON.parse(
    await readFile(".local/production-v2/paid-benchmark-proposal.json", "utf8"),
  ),
  base = "http://127.0.0.1:3001/api/ai/runtime";
async function api(path, body) {
  const r = await fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: body ? { "content-type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error?.message || "Runtime API unavailable");
  return d;
}
async function authorized() {
  const s = await api(""),
    p = s.policies.find(
      (p) => p.id === s.activePolicyId && p.status === "approved",
    );
  if (!p?.policy.paidEnabled || p.hash !== fingerprint(proposal.proposedPolicy))
    throw Error(
      "Paid benchmark NOT AUTHORIZED: configure and owner-approve the exact reviewed proposal first. No inference sent.",
    );
  return s;
}
await authorized();
const results = [];
for (const plan of proposal.plans) {
  let baselinePassed = false;
  for (const revision of [false, true]) {
    if (revision && !baselinePassed) continue;
    await authorized();
    const queued = await api("/production", {
      benchmarkId: plan.benchmarkId,
      projectId: plan.projectId,
      requestId: randomUUID(),
      modelId: plan.modelId,
      gateway: "openrouter",
      privacy: "standard",
      revision,
    });
    console.log(
      JSON.stringify({
        model: plan.modelId,
        brief: plan.benchmarkId,
        revision,
        ...queued,
      }),
    );
    const end = Date.now() + 930000;
    let complete = false;
    while (Date.now() < end) {
      const state = await api(""),
        task = state.tasks.find((t) => t.id === queued.id);
      if (!["queued", "running"].includes(task.status)) {
        results.push({
          plan,
          revision,
          task,
          project: state.projects.find((p) => p.id === plan.projectId),
          calls: state.calls.filter((c) => c.executionId === queued.id),
        });
        baselinePassed = task.status === "awaiting-review";
        await mkdir(".local/production-v2", { recursive: true });
        await writeFile(
          ".local/production-v2/paid-results.json",
          JSON.stringify({ results, commercialLaunchApproved: false }, null, 2),
          { mode: 0o600 },
        );
        console.log(
          JSON.stringify({
            status: task.status,
            metrics: task.metrics,
            error: task.error,
          }),
        );
        if (state.emergencyStop)
          throw Error(
            "Emergency stop: review financial/production records before any further calls",
          );
        complete = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (!complete)
      throw Error("Wait timed out; inspect persistent state before retrying");
  }
}
