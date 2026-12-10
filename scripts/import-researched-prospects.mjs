import { readFile, mkdir, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
const batch = JSON.parse(
  await readFile(
    new URL(
      "../data/research/belgium-small-businesses-2026-12-10.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const base = new URL(
  process.env.ACQUISITION_API_URL || "http://127.0.0.1:3002",
);
if (
  base.protocol !== "http:" ||
  !["127.0.0.1", "localhost"].includes(base.hostname) ||
  base.username ||
  base.password
)
  throw new Error("Use a local CRM URL without credentials");
async function call(path, method = "GET", body) {
  const res = await fetch(new URL(`/api${path}`, base), {
    method,
    headers: method === "GET" ? {} : { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "CRM request failed");
  return data;
}
const start = performance.now(),
  before = await call("/acquisition");
if (!before.meta.durable)
  throw new Error("Real prospect research requires durable storage");
if (!process.argv.includes("--apply")) {
  console.log(
    JSON.stringify({
      mode: "preview",
      count: batch.prospects.length,
      companies: batch.prospects.map((p) => p.companyName),
      apply: "node scripts/import-researched-prospects.mjs --apply",
    }),
  );
  process.exit(0);
}
const report = {
  batch: batch.asOf,
  source: "manual public website research",
  added: [],
  existing: [],
  drafts: [],
  externalMessages: 0,
  cloudAiCalls: 0,
  humanPreparationMinutes: null,
};
const domain = (value) =>
  new URL(value).hostname.replace(/^www\./, "").toLowerCase();
let state = before;
for (const prospect of batch.prospects) {
  let lead = state.leads.find(
    (l) => l.website && domain(l.website) === domain(prospect.website),
  );
  if (lead) {
    report.existing.push({ companyName: prospect.companyName, id: lead.id });
    continue;
  }
  const need = [
    ...prospect.facts,
    `Onderzoekshypothese (niet door klant bevestigd): ${prospect.hypothesis}`,
    `Bronnen: ${prospect.additionalSources.join(" ")}`,
    "Onderzoeksbatch: kleine Belgische bedrijven (10 december 2026).",
  ].join("\n");
  lead = await call("/acquisition/leads", "POST", {
    companyName: prospect.companyName,
    website: prospect.website,
    country: prospect.country,
    language: prospect.language,
    sourceUrl: prospect.sourceUrl,
    serviceId: prospect.serviceId,
    sourceType: "website-observation",
    need,
  });
  await call(`/acquisition/leads/${lead.id}/qualification`, "PATCH", {
    fit: "review-required",
    note: `Onderzoeksrang ${prospect.rank}/10, geen eigenaar- of verkoopkwalificatie. ${prospect.evidenceStrength}\nTegenbewijs: ${prospect.counterEvidence}\nNiet-bindende pilotprijs: EUR ${prospect.offer.priceCents.map((c) => c / 100).join("–")}. Scope: ${prospect.offer.scope}`,
    nextAction: prospect.nextAction,
    estimatedProjectValueCents: null,
  });
  report.added.push({ companyName: prospect.companyName, id: lead.id });
  if (prospect.rank <= 3) {
    const draft = await call(`/acquisition/leads/${lead.id}/drafts`, "POST", {
      kind: prospect.serviceId === "website" ? "concept" : "automation-demo",
    });
    report.drafts.push({
      companyName: prospect.companyName,
      id: draft.id,
      status: draft.status,
    });
  }
  state = await call("/acquisition");
}
const after = await call("/acquisition");
report.researchedLeadCount = batch.prospects.filter((p) =>
  after.leads.some((l) => l.website && domain(l.website) === domain(p.website)),
).length;
const batchIds = new Set(
  after.leads
    .filter((l) =>
      batch.prospects.some(
        (p) => l.website && domain(l.website) === domain(p.website),
      ),
    )
    .map((l) => l.id),
);
report.pendingDraftsInCRM = after.drafts.filter(
  (d) => batchIds.has(d.leadId) && d.status === "pending",
).length;
report.leadsWithContactPermission = after.leads.filter(
  (l) => batchIds.has(l.id) && l.permittedContactMethods.length > 0,
).length;
report.elapsedMs = Math.round(performance.now() - start);
report.verifiedAt = new Date().toISOString();
if (report.researchedLeadCount !== 10)
  throw new Error("Expected all ten researched companies in CRM");
await mkdir(".local", { recursive: true });
await writeFile(
  ".local/researched-prospects-import.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(
  JSON.stringify({
    added: report.added.length,
    existing: report.existing.length,
    researchedLeadCount: report.researchedLeadCount,
    draftCount: report.drafts.length,
    pendingDraftsInCRM: report.pendingDraftsInCRM,
    leadsWithContactPermission: report.leadsWithContactPermission,
    externalMessages: 0,
    cloudAiCalls: 0,
    elapsedMs: report.elapsedMs,
  }),
);
