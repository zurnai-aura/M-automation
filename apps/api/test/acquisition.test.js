import { test } from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/db/store.js";
import { readConfig } from "../src/config/env.js";
import { createAcquisitionService } from "../src/acquisition/service.js";
import {
  discoveryInput,
  normalizeNotice,
  TedDiscoverySource,
  tedQuery,
  publicUrl,
} from "../src/acquisition/ted.js";
import { createApp } from "../src/app.js";
import { createEngine } from "../src/automation/engine.js";

const config = readConfig({});
const future = new Date(Date.now() + 40 * 86400000).toISOString().slice(0, 10);
function notice(overrides = {}) {
  return {
    "publication-number": "123456-2026",
    "procedure-identifier": "test-procedure",
    "notice-type": "cn-standard",
    "buyer-country": ["BEL"],
    "notice-title": { nld: "België – IT-diensten – Website vernieuwing" },
    "description-proc": {
      nld: "Aanvraag voor een nieuwe website met toegankelijke contactflow.",
    },
    "organisation-name-buyer": {
      nld: ["EXPLICIT UNIT TEST FIXTURE — not a real lead"],
    },
    "deadline-receipt-tender-date-lot": [future],
    "organisation-internet-address-buyer": ["https://fixture.invalid"],
    ...overrides,
  };
}
const input = discoveryInput({});
async function setup(raw = [notice()]) {
  const store = await createStore(config);
  let calls = 0;
  const source = {
    discover: async (i) => {
      calls++;
      return {
        leads: raw.map((n) => normalizeNotice(n, i)).filter(Boolean),
        query: "unit-test-only",
        scanned: raw.length,
        total: raw.length,
      };
    },
  };
  const service = createAcquisitionService(store, config, { source });
  return { store, service, calls: () => calls };
}
test("discovery configuration is bounded, country-aware and cannot inject expert queries", () => {
  assert.equal(input.country, "BE");
  for (const body of [
    { country: "BE OR *" },
    { region: "BE2 OR *" },
    { region: "FR1" },
    { limit: 500 },
    { serviceIds: ["fiction"] },
    { query: "*" },
  ])
    assert.throws(() => discoveryInput(body), { status: 400 });
  const query = tedQuery(discoveryInput({ country: "NL", region: "NL3" }));
  assert.match(query, /buyer-country = NLD/);
  assert.match(query, /place-of-performance = NL3\*/);
  assert.equal(publicUrl("javascript:alert(1)"), null);
  assert.equal(publicUrl("http://127.0.0.1/"), null);
  assert.equal(publicUrl("https://user:pass@example.org/"), null);
});
test("TED evidence requires buyer, actual request, country, open deadline and correct notice type", () => {
  const lead = normalizeNotice(notice(), input);
  assert.equal(lead.qualification, "evidence-screened");
  assert.equal(lead.estimatedProjectValueCents, null);
  assert.deepEqual(lead.permittedContactMethods, []);
  assert.equal(lead.serviceId, "website");
  assert.equal(lead.source.verified, true);
  assert.equal(
    normalizeNotice(
      notice({ "place-of-performance": ["BE100"] }),
      discoveryInput({ region: "BE2" }),
    ),
    null,
  );
  for (const n of [
    notice({ "notice-type": "can-standard" }),
    notice({ "buyer-country": ["FRA"] }),
    notice({ "deadline-receipt-tender-date-lot": ["2020-01-01Z"] }),
    notice({ "deadline-receipt-tender-date-lot": [] }),
    notice({ "organisation-name-buyer": {} }),
    notice({ "description-proc": {} }),
  ])
    assert.equal(normalizeNotice(n, input), null);
  // Generic CPV prefix must not become invented demand for custom software.
  assert.equal(
    normalizeNotice(
      notice({
        "notice-title": {
          eng: "Belgium – IT services: software development – Security team",
        },
        "description-proc": { eng: "We require a CISO." },
      }),
      discoveryInput({ serviceIds: ["software"] }),
    ),
    null,
  );
});
test("official API uses one bounded request, no credentials, latest publications and no site crawling", async () => {
  let called = 0;
  const source = new TedDiscoverySource({
    fetchImpl: async (target, options) => {
      called++;
      assert.equal(target, "https://api.ted.europa.eu/v3/notices/search");
      assert.equal(options.headers.Authorization, undefined);
      assert.equal(options.redirect, "error");
      const body = JSON.parse(options.body);
      assert.equal(body.limit, 100);
      assert.equal(body.onlyLatestVersions, true);
      return new Response(
        JSON.stringify({
          notices: [notice(), notice()],
          totalNoticeCount: 2,
          timedOut: false,
        }),
      );
    },
  });
  const found = await source.discover(input);
  assert.equal(called, 1);
  assert.equal(found.leads.length, 1);
  const rejected = new TedDiscoverySource({
    fetchImpl: async () =>
      new Response("private upstream details", { status: 429 }),
  });
  await assert.rejects(rejected.discover(input), { status: 429 });
});
test("empty and failed discovery never produces fictional leads or retries", async () => {
  const { service, calls } = await setup([]);
  const result = await service.discover({});
  assert.equal(result.added, 0);
  assert.equal(calls(), 1);
  assert.equal(service.overview().leads.length, 0);
  const store = await createStore(config);
  let n = 0;
  const fail = createAcquisitionService(store, config, {
    source: {
      discover: async () => {
        n++;
        throw new Error("test failure");
      },
    },
  });
  await assert.rejects(fail.discover({}));
  assert.equal(n, 1);
  assert.equal(fail.overview().runs[0].status, "failed");
  assert.equal(fail.overview().leads.length, 0);
});
test("duplicate procedures retain owner data and discovery cooldown survives service recreation", async () => {
  const { store, service, calls } = await setup();
  await service.discover({});
  await assert.rejects(service.discover({}), { status: 429 });
  assert.equal(calls(), 1);
  const lead = service.overview().leads[0];
  await service.qualify(lead.id, {
    fit: "partner-required",
    note: "Unit-test scope review only",
    nextAction: "Review partner eligibility",
  });
  await store.mutate((s) => {
    s.acquisition.runs[0].startedAt = new Date(
      Date.now() - 61000,
    ).toISOString();
  });
  const result = await service.discover({});
  assert.equal(result.added, 0);
  assert.equal(result.duplicates, 1);
  assert.equal(service.overview().leads[0].fit, "partner-required");
  const restarted = createAcquisitionService(store, config);
  await assert.rejects(restarted.discover({}), { status: 429 });
});
async function approvedSetup() {
  const x = await setup();
  await x.service.discover({});
  const lead = x.service.overview().leads[0];
  await x.service.qualify(lead.id, {
    fit: "suitable",
    note: "Test qualification on fixture only",
    nextAction: "Test owner review",
  });
  await x.service.contact(lead.id, {
    method: "procurement-portal",
    basis: "Unit-test fixture authorized procedure",
    evidenceRef: "https://example.org/fixture-procedure",
    countryRuleReviewed: true,
  });
  return { ...x, lead };
}
test("non-AI concept has provenance, honest identity, separate estimates and no invented income", async () => {
  const { service, store } = await setup();
  await service.discover({});
  const lead = service.overview().leads[0];
  const draft = await service.draft(lead.id, { kind: "free-audit" });
  assert.equal(draft.engine, "deterministic");
  assert.equal(draft.aiCostMicrosUsd, 0);
  assert.equal(draft.humanPreparationMinutes, null);
  assert.match(draft.content.message, /studeer Digital Experience Design/);
  assert.equal(draft.content.externalAction, "none");
  assert.equal(draft.content.evidence[0].sourceUrl, lead.source.url);
  assert.equal(store.read().portfolio.entries.length, 0);
  await assert.rejects(
    service.review(draft.id, {
      decision: "approved",
      contentHash: draft.contentHash,
      note: "Attempt without qualification or contact rights",
    }),
    { status: 409 },
  );
});
test("approval binds content hash, lead revision and current permission; never sends externally", async () => {
  const { service, lead } = await approvedSetup();
  const draft = await service.draft(lead.id, { kind: "paid-pilot" });
  await assert.rejects(
    service.review(draft.id, {
      decision: "approved",
      contentHash: "wrong",
      note: "Invalid content hash",
    }),
    { status: 409 },
  );
  const review = await service.review(draft.id, {
    decision: "approved",
    contentHash: draft.contentHash,
    note: "Fixture review only",
  });
  assert.equal(review.status, "approved");
  assert.equal(service.overview().meta.sendingEnabled, false);
  await service.qualify(lead.id, {
    fit: "not-suitable",
    note: "Changed scope in fixture",
    nextAction: "Reject",
  });
  assert.equal(service.overview().drafts[0].status, "stale");
  await assert.rejects(
    service.communication(lead.id, {
      direction: "outbound",
      method: "procurement-portal",
      note: "Not actually sent",
      evidenceRef: "test",
      draftId: draft.id,
    }),
    { status: 409 },
  );
});
test("opt-outs propagate to company/domain, invalidate drafts and survive new procedure discovery", async () => {
  const { service, store, lead } = await approvedSetup();
  await service.draft(lead.id, { kind: "sample-report" });
  await service.optOut(lead.id, { reason: "Fixture opt-out" });
  assert.equal(service.overview().leads[0].optedOut, true);
  assert.equal(service.overview().drafts[0].status, "stale");
  await assert.rejects(service.draft(lead.id, { kind: "concept" }), {
    status: 409,
  });
  await assert.rejects(
    service.contact(lead.id, {
      method: "requested-email",
      basis: "Cannot override",
      evidenceRef: "https://example.org/permission",
      countryRuleReviewed: true,
    }),
    { status: 409 },
  );
  await store.mutate((s) => {
    s.acquisition.runs[0].startedAt = new Date(
      Date.now() - 61000,
    ).toISOString();
  });
  const source = {
    discover: async (i) => ({
      leads: [
        normalizeNotice(
          notice({
            "publication-number": "123457-2026",
            "procedure-identifier": "different-procedure",
          }),
          i,
        ),
      ],
      query: "test",
      scanned: 1,
    }),
  };
  const restarted = createAcquisitionService(store, config, { source });
  await restarted.discover({});
  assert.equal(restarted.overview().leads.length, 2);
  assert.equal(restarted.overview().leads[1].optedOut, true);
});
test("cash uses shared real ledger, duplicate references fail and projections create no revenue", async () => {
  const { service, store } = await setup();
  await service.discover({});
  const lead = service.overview().leads[0];
  await service.qualify(lead.id, {
    fit: "suitable",
    note: "Test estimate only",
    nextAction: "Test cash bookkeeping",
    estimatedProjectValueCents: 50000,
    estimateBasis: "Unit test hypothesis",
    conversionStatus: "won",
  });
  assert.equal(service.overview().leads[0].finances.revenueCents, 0);
  const body = {
    kind: "revenue",
    amountCents: 10000,
    reference: "test-payment",
    evidenceRef: "fixture-only",
    occurredAt: new Date().toISOString(),
  };
  const paid = await service.recordCash(lead.id, body);
  await assert.rejects(service.recordCash(lead.id, body), { status: 409 });
  await service.recordCash(lead.id, {
    ...body,
    kind: "expense",
    amountCents: 2000,
    reference: "test-cost",
  });
  await service.recordCash(lead.id, {
    ...body,
    kind: "refund",
    amountCents: 1000,
    reference: "test-refund",
  });
  assert.equal(store.read().portfolio.entries.length, 3);
  assert.equal(service.overview().leads[0].finances.netCents, 7000);
  await store.mutate((s) =>
    s.portfolio.entries.push({
      ...paid,
      id: "reversal-fixture",
      kind: "reversal",
      reversesId: paid.id,
      reference: "reverse-fixture",
    }),
  );
  assert.equal(service.overview().leads[0].finances.revenueCents, -1000);
});
test("owner time and actual communication have unique references and approved outbound requirements", async () => {
  const { service, lead } = await approvedSetup();
  const t = { minutes: 17, category: "preparation", reference: "fixture-time" };
  await service.recordTime(lead.id, t);
  await assert.rejects(service.recordTime(lead.id, t), { status: 409 });
  await service.communication(lead.id, {
    direction: "inbound",
    method: "inbound-reply",
    note: "Fixture only",
    evidenceRef: "fixture",
  });
  const draft = await service.draft(lead.id, { kind: "concept" });
  await service.review(draft.id, {
    decision: "approved",
    contentHash: draft.contentHash,
    note: "Fixture review only",
  });
  const message = {
    direction: "outbound",
    method: "procurement-portal",
    note: "Recorded fixture action; no send",
    evidenceRef: "fixture",
    draftId: draft.id,
  };
  await service.communication(lead.id, message);
  await assert.rejects(service.communication(lead.id, message), {
    status: 409,
  });
  assert.equal(service.overview().leads[0].communicationHistory.length, 2);
});
test("manual inbound preserves provenance and rejects unsafe URLs and duplicate companies", async () => {
  const { service } = await setup([]);
  const body = {
    companyName: "EXPLICIT UNIT TEST",
    website: "https://fixture.invalid",
    country: "BE",
    language: "nl",
    sourceUrl: "https://example.org/fixture-request",
    sourceType: "inbound",
    need: "Unit test request, not real customer data",
    serviceId: "data",
  };
  const lead = await service.addManual(body);
  assert.equal(lead.source.verified, false);
  assert.equal(lead.qualification, "unreviewed");
  await assert.rejects(service.addManual(body), { status: 409 });
  await assert.rejects(
    service.addManual({ ...body, website: "javascript:alert(1)" }),
    { status: 400 },
  );
});

test("website research drafts never pretend that the company requested a service", async () => {
  const { service } = await setup([]);
  for (const language of ["nl", "fr", "en"]) {
    const lead = await service.addManual({
      companyName: `EXPLICIT RESEARCH FIXTURE ${language}`,
      website: `https://fixture-${language}.invalid`,
      country: "BE",
      language,
      sourceUrl: `https://example.org/observation-${language}`,
      sourceType: "website-observation",
      need: "Observed public workflow; this is not a customer request.",
      serviceId: "website",
    });
    const draft = await service.draft(lead.id, { kind: "concept" });
    assert.doesNotMatch(
      draft.content.message,
      /uw gepubliceerde vraag|Votre demande publiée|Your published request/,
    );
    assert.match(
      draft.content.evidenceBasis,
      /no customer request or purchase intent/,
    );
    assert.equal(draft.status, "pending");
    assert.equal(draft.content.externalAction, "none");
    assert.deepEqual(
      service.overview().leads.find((l) => l.id === lead.id)
        .permittedContactMethods,
      [],
    );
  }
});

test("HTTP CRM excludes prospects from survey demo and has no send or paid-AI bypass endpoint", async () => {
  const store = await createStore(config);
  const app = createApp(store, createEngine(store), config);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const root = `http://127.0.0.1:${server.address().port}/api`;
  try {
    const request = (path, body, origin) =>
      fetch(root + path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(origin ? { Origin: origin } : {}),
        },
        body: JSON.stringify(body),
      });
    const body = {
      companyName: "EXPLICIT HTTP FIXTURE",
      website: "https://fixture.invalid",
      country: "BE",
      language: "nl",
      sourceUrl: "https://example.org/fixture",
      sourceType: "public-request",
      need: "Unit-test request, not real",
      serviceId: "data",
    };
    assert.equal(
      (await request("/acquisition/leads", body, "https://attacker.invalid"))
        .status,
      403,
    );
    assert.equal(
      (
        await request("/acquisition/leads", {
          ...body,
          optedOut: false,
          qualification: "owner-qualified",
        })
      ).status,
      400,
    );
    assert.equal((await request("/acquisition/leads", body)).status, 201);
    const workspace = await (await fetch(root + "/workspace")).json();
    assert.equal("acquisition" in workspace, false);
    const overview = await (await fetch(root + "/acquisition")).json();
    assert.equal(overview.leads.length, 1);
    assert.equal(overview.meta.sendingEnabled, false);
    assert.equal(
      (await request("/acquisition/send", { paid: true })).status,
      404,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await store.close();
  }
});

test("changed official notices replace stale evidence and invalidate prior qualification", async () => {
  const { service, store } = await setup();
  await service.discover({});
  const lead = service.overview().leads[0];
  await service.qualify(lead.id, {
    fit: "suitable",
    note: "Fixture review",
    nextAction: "Fixture only",
  });
  const draft = await service.draft(lead.id, { kind: "sample-report" });
  await store.mutate((s) => {
    s.acquisition.runs[0].startedAt = new Date(
      Date.now() - 61000,
    ).toISOString();
  });
  const changed = normalizeNotice(
    notice({
      "publication-number": "123457-2026",
      "publication-date": new Date().toISOString().slice(0, 10),
      "description-proc": {
        nld: "Nieuwe website met expliciete aangepaste scope.",
      },
    }),
    input,
  );
  const newService = createAcquisitionService(store, config, {
    source: {
      discover: async () => ({
        leads: [changed],
        query: "unit-test-only",
        scanned: 1,
      }),
    },
  });
  // Original fixture has no publication date; supply one to represent a known older publication.
  await store.mutate((s) => {
    s.acquisition.leads[0].source.publishedAt = "2026-01-01";
  });
  const run = await newService.discover({});
  assert.equal(run.updated, 1);
  assert.equal(newService.overview().leads[0].fit, "review-required");
  assert.equal(
    newService.overview().drafts.find((d) => d.id === draft.id).status,
    "stale",
  );
});
