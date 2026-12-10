import { createHash, randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { HttpError } from "../middleware/errors.js";
import {
  fields,
  text,
  integer,
  choice,
  timestamp,
} from "../portfolio/validation.js";
import { services, countries, languages } from "./catalog.js";
import { discoveryInput, TedDiscoverySource, publicUrl } from "./ted.js";

const now = () => new Date().toISOString();
const hash = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const normalizedName = (name) =>
  name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
function identity(lead) {
  return [
    `name:${lead.country}:${normalizedName(lead.companyName)}`,
    ...(lead.website
      ? [
          `domain:${new URL(lead.website).hostname.toLowerCase().replace(/^www\./, "")}`,
        ]
      : []),
  ];
}
function getLead(state, id) {
  const lead = state.acquisition.leads.find((l) => l.id === id);
  if (!lead) throw new HttpError(404, "Lead not found");
  return lead;
}
function url(value, name) {
  const result = publicUrl(value);
  if (!result)
    throw new HttpError(
      400,
      `${name} must be a public HTTP(S) URL without credentials`,
    );
  return result;
}
function isSuppressed(state, lead) {
  return (
    lead.optedOut ||
    state.acquisition.suppressions.some((s) =>
      identity(lead).some((k) => s.keys.includes(k)),
    )
  );
}
function invalidate(state, lead) {
  lead.version++;
  lead.updatedAt = now();
  for (const draft of state.acquisition.drafts.filter(
    (d) => d.leadId === lead.id && d.status !== "rejected",
  ))
    draft.status = "stale";
}
export function leadFinances(portfolio, leadId) {
  const entries = portfolio.entries.filter(
    (e) => e.leadId === leadId && e.status === "confirmed",
  );
  const signed = (e) => {
    const kind =
      e.kind === "reversal"
        ? portfolio.entries.find((o) => o.id === e.reversesId)?.kind
        : e.kind;
    return (
      (["revenue", "expense_refund"].includes(kind) ? 1 : -1) *
      (e.kind === "reversal" ? -1 : 1) *
      e.amountCents
    );
  };
  let revenueCents = 0,
    costCents = 0;
  for (const e of entries) {
    const original =
      e.kind === "reversal"
        ? portfolio.entries.find((o) => o.id === e.reversesId)
        : e;
    if (["revenue", "refund"].includes(original?.kind))
      revenueCents += signed(e);
    else costCents -= signed(e);
  }
  return {
    revenueCents,
    costCents,
    netCents: revenueCents - costCents,
    currency: "EUR",
    basis:
      "owner-recorded cash; not bank-verified; excludes unrecorded time, tax and overhead",
  };
}
function addLead(state, lead) {
  const row = {
    ...lead,
    id: randomUUID(),
    createdAt: now(),
    updatedAt: now(),
    version: 1,
  };
  if (isSuppressed(state, row)) {
    row.optedOut = true;
    row.conversionStatus = "do-not-contact";
    row.nextAction = "No commercial contact: suppression applies.";
  }
  state.acquisition.leads.push(row);
  return row;
}
function ensureExperiment(state, lead) {
  const id = `acquisition-${lead.serviceId}`;
  if (!state.portfolio.experiments.some((e) => e.id === id))
    state.portfolio.experiments.push({
      id,
      name: `Acquisitie: ${services.find((s) => s.id === lead.serviceId).name}`,
      moduleId: null,
      hypothesis: "A real customer pays for a scoped service",
      nextStep: "Validate margin and delivery time",
      stage: "validating",
      budgetCents: 0,
      reviewAfterDays: 14,
      startedAt: now(),
      stoppedAt: null,
      hourlyValueCents: 2500,
    });
  return id;
}
function offerFor(lead, kind) {
  const service = services.find((s) => s.id === lead.serviceId);
  const formats = {
    "free-audit": {
      scope:
        "One free source-based review page; no systems audit without access and permission.",
      upfrontCents: 0,
    },
    concept: {
      scope:
        "One private user-flow concept based on the request; no publishing, copied branding or claim of a finished redesign.",
      upfrontCents: 0,
    },
    "sample-report": {
      scope:
        "One source-analysis sample with observations, unknowns and acceptance criteria; no invented measurements.",
      upfrontCents: 0,
    },
    "automation-demo": {
      scope:
        "One dry-run workflow specification with inputs, failure cases and human review; no production connection.",
      upfrontCents: 0,
    },
    "paid-pilot": {
      scope:
        "A paid, separately agreed narrow pilot only after a free scoping sample and feasibility check.",
      upfrontCents: null,
    },
    "founding-offer": {
      scope:
        "A founding-customer pilot with fixed limits, no claim of previous clients and no invented discount; price to agree.",
      upfrontCents: null,
    },
  };
  const nl = lead.language === "nl",
    fr = lead.language === "fr";
  const intro = nl
    ? "Ik studeer Digital Experience Design en bouw een digitaal bureau op."
    : fr
      ? "Je suis étudiant en Digital Experience Design et je développe une agence numérique."
      : "I am a Digital Experience Design student building a digital agency.";
  const evidence = lead.evidence.map((e) => ({
    id: e.id,
    observation: e.note,
    sourceUrl: e.sourceUrl,
  }));
  const subject = `${lead.companyName} — ${service.name}`;
  const firstSentence = lead.need.split(/(?<=[.!?;])\s+/)[0];
  const citedNeed =
    firstSentence.length > 360
      ? `${firstSentence.slice(0, 357).trimEnd()}…`
      : firstSentence;
  const sentences = lead.need.split(/(?<=[.!?;])\s+|\n/).filter(Boolean);
  const isWebsiteObservation = lead.source.type === "website-observation";
  const evidenceIntroduction = nl
    ? isWebsiteObservation
      ? `Bij het bekijken van uw website noteerde ik deze mogelijke verbetering, die ik eerst met u wil toetsen: ${citedNeed}`
      : `In de geregistreerde aanvraag staat: ${citedNeed}`
    : fr
      ? isWebsiteObservation
        ? `En consultant votre site, j’ai noté cette piste d’amélioration, à vérifier d’abord avec vous : ${citedNeed}`
        : `La demande enregistrée indique : ${citedNeed}`
      : isWebsiteObservation
        ? `While reviewing your website, I noted this possible improvement to validate with you first: ${citedNeed}`
        : `The recorded request describes: ${citedNeed}`;
  const signals = [
    [
      /buiten de scope|hors du.*périmètre|outside.*scope/i,
      "explicit-exclusion",
      "The source excludes part of the work. Do not pitch that part as requested work.",
    ],
    [
      /profielen|profils|consultancyprofielen/i,
      "staffing-request",
      "A request for qualified profiles is not proof of demand for our fixed-price automation pilot. Verify experience requirements.",
    ],
    [
      /SmartRecruiters|SuccessFactors|SharePoint|SAP/i,
      "specialist-platform",
      "Platform-specific delivery capability and any required partner status are unverified. Do not promise implementation.",
    ],
    [
      /woon.?zorg|médical|medisch|finançabilité|étudiant|personeel|recruitment/i,
      "sensitive-domain",
      "Assess personal-data handling, domain expertise and contractual obligations; use no real records for samples.",
    ],
    [
      /volledig gratis|entièrement gratuit|free of charge/i,
      "monetization-conflict",
      "A paid pilot may conflict with the published commercial model. Establish who pays before spending delivery time.",
    ],
    [
      /onderhoud|maintenance|support|hébergement/i,
      "ongoing-obligation",
      "The published need includes continuing obligations. Our small pilot estimate does not price the full contract.",
    ],
  ];
  const findings = signals.flatMap(([pattern, type, implication]) => {
    const observed = sentences.find((s) => pattern.test(s));
    return observed
      ? [
          {
            type,
            evidenceExcerpt: observed.slice(0, 500),
            sourceUrl: lead.evidence[0].sourceUrl,
            implication,
          },
        ]
      : [];
  });
  const message = nl
    ? `Beste team van ${lead.companyName},\n\n${intro}\n${evidenceIntroduction}\nBron: ${lead.evidence[0].sourceUrl}\n\nIk stel eerst een kosteloze, afgebakende voorbeeldanalyse voor: ${service.proof}. Dit is een voorstel om uw situatie te verkennen; ik heb uw systemen niet onderzocht en claim geen bestaande resultaten. Een eventuele betaalde vervolgstap is ${service.offer}, uitsluitend na scope- en haalbaarheidscontrole.\n\nPast dit binnen uw werkwijze en behoefte? Als dit niet relevant is, volstaat een afwijzing; dan stop ik verdere commerciële opvolging.`
    : fr
      ? `Bonjour à l’équipe de ${lead.companyName},\n\n${intro}\n${evidenceIntroduction}\nSource : ${lead.evidence[0].sourceUrl}\n\nJe propose d’abord un exemple gratuit et limité : ${service.proof} (contenu de travail à adapter en français). Je n’ai pas audité vos systèmes et ne revendique aucun résultat client. Toute prestation payante dépend d’un périmètre et d’une faisabilité validés.\n\nCette approche est-elle compatible avec votre fonctionnement ? En cas de refus, je cesse tout suivi commercial.`
      : `Hello ${lead.companyName} team,\n\n${intro}\n${evidenceIntroduction}\nSource: ${lead.evidence[0].sourceUrl}\n\nI propose a free, limited sample: ${service.proof} (working scope to translate and confirm). I have not audited your systems or established customer results. A paid follow-on would require agreed scope and verified feasibility.\n\nWould this fit your workflow? If it is not relevant, please decline and I will stop commercial follow-up.`;
  return {
    subject,
    message,
    kind,
    introductoryFormat: formats[kind],
    serviceId: service.id,
    evidence,
    evidenceBasis: isWebsiteObservation
      ? "website observation and improvement hypothesis; no customer request or purchase intent established"
      : "recorded request; owner must verify current full specifications",
    offer: service.offer,
    suggestedPriceCents: service.priceCents,
    estimateLabel:
      "Unvalidated price for our limited pilot, not the published contract value or a binding quote",
    preparation: {
      humanMinutesEstimate: [30, 60],
      proofMinutesEstimate: [60, 120],
      cashCostEstimateCents: 0,
      cloudCalls: 0,
    },
    execution: {
      humanHoursEstimate: service.deliveryHours,
      cashCostEstimateCents: [0, 2000],
      labourAssumptionCentsPerHour: 2500,
      includes:
        "one limited pilot; excludes the full tender, hosting, tax and unscoped work",
    },
    proof: {
      title: service.proof,
      status:
        "requirements-based concept; no completed audit, tested prototype or customer outcome",
      observations: evidence,
      sourceAnalysis: {
        method:
          "Executed deterministic checks against the recorded public request, not a website/system audit",
        findings,
        unknown: [
          "Buyer interest in us",
          "Selection/turnover/reference criteria",
          "Budget for a limited pilot",
          "Full specification and current notice version",
        ],
        conclusion: findings.some(
          (f) =>
            f.type === "staffing-request" || f.type === "monetization-conflict",
        )
          ? "Do not pitch the standard pilot until commercial fit is established."
          : "Research candidate only; specialist capability and lawful small-scope participation remain unverified.",
      },
      questions: [
        "Which narrow user task or dataset can be shared lawfully?",
        "What are the selection criteria, budget, deadline and route for a small pilot or subcontract?",
        "Who confirms acceptance and owns delivery approval?",
      ],
      proposedChecks:
        service.id === "data" || service.id === "feed"
          ? [
              "Confirm data rights, source and field definitions.",
              "On an authorized export, count missing, duplicate and invalid records.",
              "Report reproducible examples and limits; never invent measurements.",
            ]
          : service.id === "automation"
            ? [
                "Map the stated request into trigger, input, decision, output and human review.",
                "Test one authorized happy path plus duplicate, missing-input and failure paths.",
                "Compare measured handling time against the manual baseline.",
              ]
            : [
                "Identify the requested user task and evidence for it.",
                "Prepare one scoped flow or review checklist after reading the full specification.",
                "Check accessibility, mobile use and failure states on an authorized preview.",
              ],
      acceptance: [
        "Owner verifies source, scope, language and factual accuracy.",
        "No real customer data, copyrighted brand assets or production access used.",
        "No claims of a finished audit or measurable improvement until tested.",
      ],
    },
    exclusions: [
      "No full tender commitment",
      "No invented defects, testimonials or guaranteed revenue",
      "No external send, published preview, contract or final delivery",
    ],
    ownerReviewRequired: true,
    externalAction: "none",
  };
}
export function createAcquisitionService(
  store,
  config,
  { source = new TedDiscoverySource() } = {},
) {
  let running = false;
  return {
    overview() {
      const state = store.read();
      return {
        ...state.acquisition,
        leads: state.acquisition.leads.map((l) => ({
          ...l,
          optedOut: isSuppressed(state, l),
          deadlineState: !l.deadline
            ? "unknown"
            : l.deadline <= now().slice(0, 10)
              ? "expired-or-same-day"
              : "future-date; verify exact time in source",
          finances: leadFinances(state.portfolio, l.id),
        })),
        services: services.map(({ terms, ...s }) => s),
        countries: Object.keys(countries),
        languages: Object.keys(languages),
        meta: {
          storage: config.storage,
          durable: config.storage === "mongodb",
          sendingEnabled: false,
          aiRequired: false,
          source: "Official TED Search API; bounded manual discovery",
          running,
        },
      };
    },
    async discover(body) {
      const input = discoveryInput(body);
      if (running) throw new HttpError(409, "Discovery already running");
      const start = performance.now();
      running = true;
      const id = randomUUID();
      try {
        await store.mutate((s) => {
          const runs = s.acquisition.runs;
          if (
            runs.filter((r) => r.startedAt.slice(0, 10) === now().slice(0, 10))
              .length >= 10
          )
            throw new HttpError(429, "Daily discovery cap: 10 searches");
          if (runs[0] && Date.now() - Date.parse(runs[0].startedAt) < 60000)
            throw new HttpError(429, "Wait one minute between searches");
          if (s.acquisition.leads.length >= 1000)
            throw new HttpError(
              409,
              "Review existing leads before importing more",
            );
          runs.unshift({
            id,
            status: "running",
            input,
            startedAt: now(),
            costCents: 0,
            costBasis:
              "no-charge public API; excludes electricity, network and owner time",
          });
        });
        const result = await source.discover(input);
        return await store.mutate((s) => {
          const run = s.acquisition.runs.find((r) => r.id === id);
          let added = 0,
            duplicates = 0,
            updated = 0;
          for (const lead of result.leads) {
            const existing = s.acquisition.leads.find(
              (l) => l.sourceKey === lead.sourceKey,
            );
            if (existing) {
              duplicates++;
              // Keep owner fields; replace evidence/deadlines only for a newer official publication.
              if (
                lead.source.publishedAt > (existing.source.publishedAt || "") ||
                (lead.source.publishedAt === existing.source.publishedAt &&
                  (Number(lead.externalId.split("-")[1]) >
                    Number(existing.externalId.split("-")[1]) ||
                    (lead.externalId.split("-")[1] ===
                      existing.externalId.split("-")[1] &&
                      Number(lead.externalId.split("-")[0]) >
                        Number(existing.externalId.split("-")[0]))))
              ) {
                for (const key of [
                  "externalId",
                  "source",
                  "evidence",
                  "deadline",
                  "deadlines",
                  "need",
                  "documentsUrl",
                ])
                  existing[key] = lead[key];
                existing.qualification = "evidence-screened";
                existing.fit = "review-required";
                invalidate(s, existing);
                updated++;
              }
              continue;
            }
            addLead(s, lead);
            added++;
          }
          Object.assign(run, {
            status: "completed",
            leadIds: result.leads
              .map(
                (l) =>
                  s.acquisition.leads.find(
                    (row) => row.sourceKey === l.sourceKey,
                  )?.id,
              )
              .filter(Boolean),
            query: result.query,
            scanned: result.scanned,
            total: result.total,
            added,
            duplicates,
            updated,
            finishedAt: now(),
            elapsedMs: Math.round(performance.now() - start),
          });
          return run;
        });
      } catch (error) {
        await store.mutate((s) => {
          const run = s.acquisition.runs.find((r) => r.id === id);
          if (run)
            Object.assign(run, {
              status: "failed",
              finishedAt: now(),
              error:
                error instanceof HttpError ? error.message : "Discovery failed",
              elapsedMs: Math.round(performance.now() - start),
            });
        });
        throw error;
      } finally {
        running = false;
      }
    },
    async addManual(body) {
      fields(body, [
        "companyName",
        "website",
        "country",
        "language",
        "sourceUrl",
        "need",
        "serviceId",
        "sourceType",
      ]);
      const country = choice(body.country, Object.keys(countries), "country");
      const lead = {
        companyName: text(body.companyName, "Company", 300),
        website: body.website ? url(body.website, "Website") : null,
        country,
        region: [],
        language: choice(body.language, Object.keys(languages), "language"),
        languageBasis: "owner-recorded",
        source: {
          id: "manual",
          url: url(body.sourceUrl, "Source"),
          type: choice(
            body.sourceType,
            ["inbound", "public-request", "website-observation", "referral"],
            "source type",
          ),
          retrievedAt: now(),
          verified: false,
        },
        need: text(body.need, "Specific observation or request", 1800),
        serviceId: choice(
          body.serviceId,
          services.map((s) => s.id),
          "service",
        ),
        qualification: "unreviewed",
        qualificationNote:
          "Owner-recorded source; verify request or observation before qualification",
        fit: "review-required",
        risks: ["Observed issue is not proof of purchase intent."],
        permittedContactMethods: [],
        contactReview: "No permission inferred from public availability",
        communicationHistory: [],
        conversionStatus: "new",
        optedOut: false,
        nextAction: "Verify evidence, feasibility and contact rights",
        estimatedProjectValueCents: null,
        estimateBasis: null,
      };
      lead.evidence = [
        {
          id: randomUUID(),
          kind: lead.source.type,
          note: lead.need,
          excerpt: lead.need,
          sourceUrl: lead.source.url,
          capturedAt: now(),
          provenance: "owner-recorded",
        },
      ];
      lead.sourceKey = `manual:${hash([lead.companyName, lead.source.url])}`;
      return store.mutate((s) => {
        if (s.acquisition.leads.length >= 1000)
          throw new HttpError(409, "Lead limit reached");
        if (
          s.acquisition.leads.some(
            (l) =>
              l.sourceKey === lead.sourceKey ||
              identity(l).some((k) => identity(lead).includes(k)),
          )
        )
          throw new HttpError(
            409,
            "Company/source already recorded; update the existing lead",
          );
        return addLead(s, lead);
      });
    },
    async qualify(id, body) {
      fields(body, [
        "fit",
        "note",
        "nextAction",
        "serviceId",
        "estimatedProjectValueCents",
        "estimateBasis",
        "conversionStatus",
      ]);
      const fit = choice(
        body.fit,
        ["suitable", "partner-required", "not-suitable", "review-required"],
        "fit",
      );
      const note = text(
        body.note,
        "Evidence-backed qualification and scope limits",
        1800,
      );
      const nextAction = text(body.nextAction, "Next action", 600);
      return store.mutate((s) => {
        const lead = getLead(s, id);
        if (isSuppressed(s, lead))
          throw new HttpError(
            409,
            "Suppressed lead cannot be commercially qualified",
          );
        if (
          lead.deadline &&
          lead.deadline <= now().slice(0, 10) &&
          fit !== "not-suitable"
        )
          throw new HttpError(
            409,
            "Deadline expired; reject or obtain fresh evidence",
          );
        lead.fit = fit;
        lead.qualification = ["suitable", "partner-required"].includes(fit)
          ? "owner-qualified"
          : fit === "not-suitable"
            ? "rejected"
            : "evidence-screened";
        lead.qualificationNote = note;
        lead.nextAction = nextAction;
        lead.reviewedAt = now();
        if (body.serviceId)
          lead.serviceId = choice(
            body.serviceId,
            services.map((s) => s.id),
            "service",
          );
        if (body.conversionStatus)
          lead.conversionStatus = choice(
            body.conversionStatus,
            [
              "new",
              "qualified",
              "proposal-prepared",
              "in-discussion",
              "won",
              "lost",
            ],
            "conversion status",
          );
        if ("estimatedProjectValueCents" in body) {
          lead.estimatedProjectValueCents =
            body.estimatedProjectValueCents === null
              ? null
              : integer(
                  body.estimatedProjectValueCents,
                  "Nonbinding estimated project value",
                  0,
                  100000000,
                );
          lead.estimateBasis =
            lead.estimatedProjectValueCents === null
              ? null
              : text(
                  body.estimateBasis,
                  "Estimate basis, not confirmed revenue",
                  600,
                );
        }
        invalidate(s, lead);
        return lead;
      });
    },
    async contact(id, body) {
      fields(body, ["method", "basis", "evidenceRef", "countryRuleReviewed"]);
      const method = choice(
        body.method,
        [
          "procurement-portal",
          "requested-email",
          "inbound-reply",
          "partner-introduction",
        ],
        "contact method",
      );
      const basis = text(
        body.basis,
        "Specific permission/procedure and limitations",
        1000,
      );
      const evidenceRef = url(
        body.evidenceRef,
        "Permission or procedure evidence",
      );
      if (body.countryRuleReviewed !== true)
        throw new HttpError(
          400,
          "Review country, procedure and channel rules first",
        );
      return store.mutate((s) => {
        const lead = getLead(s, id);
        if (isSuppressed(s, lead))
          throw new HttpError(409, "Opt-out blocks contact");
        const permission = {
          method,
          basis,
          evidenceRef,
          country: lead.country,
          reviewedAt: now(),
          expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
          scope:
            "owner-recorded, specific opportunity only; no automatic sending",
        };
        lead.permittedContactMethods = lead.permittedContactMethods.filter(
          (p) => p.method !== method,
        );
        lead.permittedContactMethods.push(permission);
        invalidate(s, lead);
        return permission;
      });
    },
    async optOut(id, body) {
      fields(body, ["reason"]);
      const reason = text(body.reason, "Opt-out reason/reference", 600);
      return store.mutate((s) => {
        const lead = getLead(s, id),
          keys = identity(lead);
        s.acquisition.suppressions.push({
          id: randomUUID(),
          keys,
          reason,
          createdAt: now(),
        });
        for (const row of s.acquisition.leads.filter((l) =>
          identity(l).some((k) => keys.includes(k)),
        )) {
          row.optedOut = true;
          row.conversionStatus = "do-not-contact";
          row.permittedContactMethods = [];
          row.nextAction =
            "Stop commercial contact; retain minimal suppression record.";
          invalidate(s, row);
        }
        return { suppressed: true, externalAction: "none" };
      });
    },
    async draft(id, body) {
      fields(body, ["kind"]);
      const kind = choice(
        body.kind,
        [
          "free-audit",
          "concept",
          "sample-report",
          "automation-demo",
          "paid-pilot",
          "founding-offer",
        ],
        "offer format",
      );
      const start = performance.now();
      return store.mutate((s) => {
        const lead = getLead(s, id);
        if (isSuppressed(s, lead) || lead.fit === "not-suitable")
          throw new HttpError(409, "Suppressed or rejected lead");
        if (lead.deadline && lead.deadline <= now().slice(0, 10))
          throw new HttpError(409, "Deadline expired");
        if (s.acquisition.drafts.length >= 500)
          throw new HttpError(
            409,
            "Review existing drafts before creating more",
          );
        const content = offerFor(lead, kind);
        const draft = {
          id: randomUUID(),
          leadId: id,
          leadVersion: lead.version,
          status: "pending",
          createdAt: now(),
          engine: "deterministic",
          engineVersion: 4,
          aiCostMicrosUsd: 0,
          actualCashCostCents: 0,
          measuredPreparationMs: Math.round(performance.now() - start),
          humanPreparationMinutes: null,
          content,
          contentHash: hash(content),
          review: null,
        };
        for (const previous of s.acquisition.drafts.filter(
          (d) =>
            d.leadId === id &&
            d.content.kind === kind &&
            d.status === "pending",
        ))
          previous.status = "stale";
        s.acquisition.drafts.unshift(draft);
        return draft;
      });
    },
    async review(draftId, body) {
      fields(body, ["decision", "contentHash", "note"]);
      const decision = choice(
        body.decision,
        ["approved", "rejected"],
        "review",
      );
      const note = text(body.note, "Owner review", 1000);
      return store.mutate((s) => {
        const draft = s.acquisition.drafts.find((d) => d.id === draftId);
        if (!draft) throw new HttpError(404, "Draft not found");
        const lead = getLead(s, draft.leadId);
        if (
          draft.status !== "pending" ||
          draft.contentHash !== body.contentHash ||
          hash(draft.content) !== body.contentHash ||
          draft.leadVersion !== lead.version
        )
          throw new HttpError(
            409,
            "Stale or reviewed draft; prepare a new version",
          );
        if (
          decision === "approved" &&
          (isSuppressed(s, lead) ||
            lead.qualification !== "owner-qualified" ||
            !lead.permittedContactMethods.some((p) => p.expiresAt > now()) ||
            (lead.deadline && lead.deadline <= now().slice(0, 10)))
        )
          throw new HttpError(
            409,
            "Verify fit, current deadline, contact rights and opt-outs before approval",
          );
        draft.status = decision;
        draft.review = {
          decision,
          note,
          at: now(),
          contentHash: body.contentHash,
          scope:
            "manual communication preparation only; no external send, contract or final delivery",
        };
        return draft;
      });
    },
    async communication(id, body) {
      fields(body, ["direction", "method", "note", "evidenceRef", "draftId"]);
      const direction = choice(
        body.direction,
        ["inbound", "outbound"],
        "direction",
      );
      const method = text(body.method, "Method", 80);
      const note = text(body.note, "History note", 1500);
      const evidenceRef = text(
        body.evidenceRef,
        "Reference to actual communication",
        300,
      );
      return store.mutate((s) => {
        const lead = getLead(s, id);
        if (direction === "outbound") {
          const draft = s.acquisition.drafts.find(
            (d) => d.id === body.draftId && d.leadId === id,
          );
          if (
            isSuppressed(s, lead) ||
            !draft ||
            draft.status !== "approved" ||
            draft.leadVersion !== lead.version ||
            !lead.permittedContactMethods.some(
              (p) => p.method === method && p.expiresAt > now(),
            ) ||
            (lead.deadline && lead.deadline <= now().slice(0, 10))
          )
            throw new HttpError(
              409,
              "Approved current draft and current permission required; no opt-out allowed",
            );
          if (
            lead.communicationHistory.some(
              (h) => h.draftId === draft.id && h.direction === "outbound",
            )
          )
            throw new HttpError(
              409,
              "This draft is already recorded as communicated",
            );
        }
        const entry = {
          id: randomUUID(),
          direction,
          method,
          note,
          evidenceRef,
          draftId: body.draftId || null,
          recordedAt: now(),
          source: "owner-recorded; app sent nothing",
        };
        lead.communicationHistory.push(entry);
        return entry;
      });
    },
    async recordTime(id, body) {
      fields(body, ["minutes", "category", "reference"]);
      const entry = {
        id: randomUUID(),
        leadId: id,
        minutes: integer(body.minutes, "Measured human minutes", 1, 1440),
        category: choice(
          body.category,
          ["research", "qualification", "preparation", "proof", "delivery"],
          "time category",
        ),
        reference: text(body.reference, "Unique time reference", 120),
        recordedAt: now(),
      };
      return store.mutate((s) => {
        const lead = getLead(s, id);
        if (
          s.acquisition.timeEntries.some(
            (e) => e.reference === entry.reference,
          ) ||
          s.portfolio.timeEntries.some(
            (e) => e.reference === `acquisition:${entry.reference}`,
          )
        )
          throw new HttpError(409, "Time reference already recorded");
        s.acquisition.timeEntries.push(entry);
        // Same measured time appears in the shared business analytics, once.
        s.portfolio.timeEntries.push({
          ...entry,
          experimentId: ensureExperiment(s, lead),
          occurredAt: entry.recordedAt,
          category:
            entry.category === "delivery"
              ? "delivery"
              : entry.category === "research"
                ? "discovery"
                : "sales",
          reference: `acquisition:${entry.reference}`,
        });
        return entry;
      });
    },
    async recordCash(id, body) {
      fields(body, [
        "kind",
        "amountCents",
        "reference",
        "evidenceRef",
        "occurredAt",
      ]);
      const kind = choice(
        body.kind,
        ["revenue", "expense", "refund", "expense_refund"],
        "cash kind",
      );
      const entry = {
        id: randomUUID(),
        leadId: id,
        kind,
        amountCents: integer(
          body.amountCents,
          "Actual EUR cents",
          1,
          100000000,
        ),
        reference: text(body.reference, "Unique payment reference", 120),
        evidenceRef: text(body.evidenceRef, "Receipt/evidence reference", 300),
        occurredAt: timestamp(body.occurredAt),
        status: "confirmed",
        currency: "EUR",
        source: "manual-user-record",
        recordedAt: now(),
      };
      return store.mutate((s) => {
        const lead = getLead(s, id);
        const experimentId = ensureExperiment(s, lead);
        if (s.portfolio.entries.some((e) => e.reference === entry.reference))
          throw new HttpError(409, "Transaction reference already recorded");
        Object.assign(entry, { experimentId, counterpartyRef: id });
        s.portfolio.entries.push(entry);
        return entry;
      });
    },
  };
}
