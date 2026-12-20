import { randomUUID } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
const base = "http://127.0.0.1:3001/api/ai/runtime";
async function api(path, body) {
  const r = await fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: body
      ? {
          "content-type": "application/json",
          ...(path.includes("/approve")
            ? {
                authorization:
                  "Bearer " + (await readFile(".local/owner-auth/key", "utf8")),
              }
            : {}),
        }
      : {},
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error?.message || "Runtime API failed");
  return d;
}
let state = await api("");
if (process.argv.includes("--approve-local-only")) {
  const c = await api("/catalog", {}),
    local = c.models
      .filter(
        (m) =>
          m.gateway === "ollama" && m.supportedParameters.includes("tools"),
      )
      .sort(
        (a, b) =>
          Number(b.id.includes("instruct")) -
            Number(a.id.includes("instruct")) || a.id.localeCompare(b.id),
      )[0];
  if (!local) throw Error("No installed local tool model");
  const p = state.defaultPolicy;
  p.gateways = ["ollama"];
  p.preferredModels = [local.id];
  p.escalation = false;
  p.limits.maxSteps = 4;
  p.limits.maxOutputTokens = 4096;
  if (
    p.paidEnabled ||
    Object.entries(p.budgets).some(([k, v]) => typeof v === "number" && v !== 0)
  )
    throw Error(
      "This command may authorize local zero-API-cost execution only",
    );
  const row = await api("/policies", {
    policy: p,
    note: "User-requested local synthetic production benchmarks; paid usage and cloud data transmission remain disabled.",
  });
  await api("/policies/" + row.id + "/approve", {
    hash: row.hash,
    note: "Authorized scope: installed local model, synthetic data, zero API spend, bounded real file/browser tools only.",
  });
  state = await api("");
}
const one = process.argv.find((a) => a.startsWith("--one="))?.split("=")[1];
const existingProject = process.argv
  .find((arg) => arg.startsWith("--revise="))
  ?.slice(9);
if (
  existingProject &&
  !state.projects.some(
    (p) => p.id === existingProject && p.brief?.id === one && p.currentRevision,
  )
)
  throw Error("Use --one=<brief> and --revise=<matching verified project ID>");
if (one && !state.briefs.some((b) => b.id === one))
  throw Error("Unknown brief");
const briefs = state.briefs.filter((b) => !one || b.id === one),
  results = [];
for (const brief of briefs) {
  // Reuse an unsuccessful local workspace, retaining previous attempts in numbered directories.
  let projectId =
    existingProject ||
    state.projects.find(
      (p) =>
        p.brief.id === brief.id &&
        p.status === "failed" &&
        p.currentRevision === 0 &&
        state.tasks.some(
          (t) => t.id === p.latestTaskId && t.routing.gateway === "ollama",
        ),
    )?.id;
  for (const revision of existingProject ? [true] : [false, true]) {
    if (revision && !projectId) break;
    const queued = await api("/production", {
      benchmarkId: brief.id,
      requestId: randomUUID(),
      gateway: "ollama",
      privacy: "local-only",
      revision,
      ...(projectId ? { projectId } : {}),
    });
    console.log(JSON.stringify({ brief: brief.id, revision, ...queued }));
    const end = Date.now() + 930000;
    let task;
    while (Date.now() < end) {
      const s = await api("");
      task = s.tasks.find((t) => t.id === queued.id);
      if (!["queued", "running"].includes(task.status)) {
        const p = s.projects.find((p) => p.id === queued.projectId);
        results.push({ brief: brief.id, revision, task, project: p });
        console.log(
          JSON.stringify({
            brief: brief.id,
            revision,
            status: task.status,
            elapsedMs: task.elapsedMs,
            error: task.error,
            metrics: task.metrics,
            previewUrl: p?.previewUrl,
            sourceDirectory: p?.sourceDirectory,
          }),
        );
        if (task.status === "awaiting-review") projectId = queued.projectId;
        else {
          projectId = null;
          process.exitCode = 1;
        }
        break;
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (!task || ["queued", "running"].includes(task.status))
      throw Error(
        "Benchmark wait timed out; inspect persisted task before retrying",
      );
    await mkdir(".local/production-v2", { recursive: true });
    await writeFile(
      existingProject
        ? `.local/production-v2/revision-${queued.id}.json`
        : ".local/production-v2/benchmarks.json",
      JSON.stringify(
        {
          at: new Date().toISOString(),
          results,
          scope:
            "local synthetic benchmarks, no paid calls, no owner artifact approval or commercial launch",
        },
        null,
        2,
      ),
      { mode: 0o600 },
    );
  }
}
