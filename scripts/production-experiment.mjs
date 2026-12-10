import { writeFile, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
const base = process.env.PRODUCTION_API_URL || "http://127.0.0.1:3001";
if (!["http://127.0.0.1:3001", "http://127.0.0.1:3002"].includes(base))
  throw Error("Use an approved local API");
async function api(route, body) {
  const r = await fetch(base + "/api/production" + route, {
    method: body ? "POST" : "GET",
    headers: body ? { "content-type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error?.message || "Production request failed");
  return d;
}
let initial = await api(""),
  queued;
if (process.argv.includes("--revision")) {
  const p = initial.projects.find((p) => p.currentRevision);
  if (!p) throw Error("No successful project to revise");
  queued = await api("/projects/" + p.id + "/revise", {
    requestId: randomUUID(),
    cta: "Plan een kennismaking",
    feedback:
      "Maak de intro korter en leg in de FAQ uit hoe een kennismaking verloopt. Behoud de drie diensten en houd de teksten bondig.",
  });
} else
  queued = await api("/projects", {
    brief: initial.syntheticBrief,
    requestId: randomUUID(),
  });
console.log(JSON.stringify(queued));
const end = Date.now() + 510000;
while (Date.now() < end) {
  const state = await api(""),
    run = state.runs.find((r) => r.id === queued.runId);
  if (!run) throw Error("Run disappeared");
  if (!["queued", "running"].includes(run.status)) {
    const p = state.projects.find((p) => p.id === queued.projectId),
      report = {
        at: new Date().toISOString(),
        project: p,
        run,
        commercialLaunchApproved: false,
      };
    await mkdir(".local/production", { recursive: true });
    await writeFile(
      ".local/production/last-experiment.json",
      JSON.stringify(report, null, 2),
      { mode: 0o600 },
    );
    console.log(
      JSON.stringify({
        status: run.status,
        error: run.error,
        elapsedMs: run.elapsedMs,
        provider: run.provider,
        model: run.modelId,
        costMicrosUsd: run.costMicrosUsd,
        sourceDirectory: p.sourceDirectory,
        previewUrl: p.previewUrl,
        approval: "pending owner review; no commercial launch",
      }),
    );
    if (run.status !== "awaiting-review") process.exitCode = 1;
    break;
  }
  await new Promise((r) => setTimeout(r, 2000));
}
if (Date.now() >= end)
  throw Error("Polling timed out; inspect persisted run before retrying");
