import { mkdir, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";

// Operate through the running API: never open a second snapshot writer on its database.
const base = new URL(
  process.env.ACQUISITION_API_URL || "http://127.0.0.1:3002",
);
if (
  !["127.0.0.1", "localhost"].includes(base.hostname) ||
  base.protocol !== "http:"
)
  throw new Error("Use an explicitly local API");
async function call(path, body) {
  const res = await fetch(new URL(`/api${path}`, base), {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(35000),
    redirect: "error",
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.error?.message || "Acquisition verification failed");
  return data;
}
const start = performance.now();
let state = await call("/acquisition");
if (!state.meta.durable)
  throw new Error(
    "Use MongoDB for real validation; memory results would disappear",
  );
const existing = state.runs.find(
  (r) =>
    r.status === "completed" &&
    r.input.country === "BE" &&
    r.input.limit === 10 &&
    r.startedAt.slice(0, 10) === new Date().toISOString().slice(0, 10),
);
const run =
  existing ||
  (await call("/acquisition/discover", {
    country: "BE",
    language: "nl",
    region: "",
    serviceIds: ["website", "automation", "software"],
    limit: 10,
  }));
state = await call("/acquisition");
const candidates = state.leads
  .filter(
    (l) =>
      (!run.leadIds || run.leadIds.includes(l.id)) &&
      l.source.id === "ted" &&
      l.deadline > new Date().toISOString().slice(0, 10),
  )
  .slice(0, 10);
// This only ranks follow-up research. It never certifies sales fit or owner permission.
const rank = (l) => {
  const days = (Date.parse(l.deadline) - Date.now()) / 86400000;
  return (
    (days >= 10 ? 10 : -10) +
    (l.serviceId === "website" ? 8 : l.serviceId === "automation" ? 5 : 0) -
    (/gratis|gratuit|cyber|security|sécurité|medisch|medical|zorgdossier|verkeersregel|ciso|financiële.*systemen/i.test(
      l.need,
    )
      ? 30
      : 0)
  );
};
const strongest = [...candidates].sort((a, b) => rank(b) - rank(a)).slice(0, 3);
const proofs = [];
for (const lead of strongest) {
  const draft =
    state.drafts.find(
      (d) =>
        d.leadId === lead.id &&
        d.leadVersion === lead.version &&
        d.engineVersion === 4 &&
        d.status === "pending",
    ) ||
    (await call(`/acquisition/leads/${lead.id}/drafts`, {
      kind:
        lead.serviceId === "website"
          ? "concept"
          : lead.serviceId === "automation"
            ? "automation-demo"
            : "sample-report",
    }));
  proofs.push({
    leadId: lead.id,
    companyName: lead.companyName,
    sourceUrl: lead.source.url,
    draft,
  });
}
state = await call("/acquisition");
const report = {
  verifiedAt: new Date().toISOString(),
  apiUrl: base.origin,
  storage: state.meta.storage,
  run,
  leads: candidates,
  proofs,
  elapsedMsThisScript: Math.round(performance.now() - start),
  humanPreparationMinutes: null,
  humanTimeNote:
    "Not measured by script. Record actual owner minutes through the CRM; do not substitute execution wall time.",
  cloudAiCalls: 0,
  cloudCostMicrosUsd: 0,
  actualRevenueCents: candidates.reduce(
    (sum, lead) => sum + lead.finances.revenueCents,
    0,
  ),
  sendingEnabled: state.meta.sendingEnabled,
  result:
    "Real published demand screened; owner qualification, procurement eligibility and buyer interest remain unverified.",
};
await mkdir(".local", { recursive: true });
await writeFile(
  ".local/customer-acquisition-validation.json",
  JSON.stringify(report, null, 2),
);
console.log(
  JSON.stringify({
    realDossiers: candidates.length,
    categories: [...new Set(candidates.map((l) => l.serviceId))],
    sampleConcepts: proofs.length,
    cloudAiCalls: 0,
    externalMessages: 0,
    report: ".local/customer-acquisition-validation.json",
    elapsedMs: report.elapsedMsThisScript,
  }),
);
