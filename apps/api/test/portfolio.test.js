import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createStore } from "../src/db/store.js";
import { readConfig } from "../src/config/env.js";
import { createEngine } from "../src/automation/engine.js";
import { createModuleEngine } from "../src/automation/module-engine.js";
import { createApp } from "../src/app.js";
import { auditFeed, parseCsv } from "../src/modules/feed-audit.js";
import {
  financialSummary,
  portfolioSummary,
  evaluateExperiment,
} from "../src/portfolio/analytics.js";
import { createPortfolioSeed } from "../src/portfolio/seed.js";
const config = readConfig({});
let store, server, base;
before(async () => {
  store = await createStore(config);
  server = createApp(store, createEngine(store), config).listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await store.close();
});
async function call(path, method = "GET", body) {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
  });
  return { status: res.status, data: await res.json() };
}
const csv =
  "id,title,link,image_link,price,availability\nA,One,https://example.com/p,https://example.com/a.jpg,19.95 EUR,in_stock";
test("real portfolio starts empty, survey demo cannot affect finances, new hypotheses are independent", async () => {
  const p = (await call("/portfolio")).data;
  assert.equal(p.entries.length, 0);
  assert.equal(p.summary.all.revenueCents, 0);
  assert.equal(p.summary.currentMonth.operatingCashCents, 0);
  assert.equal(p.summary.milestones.length, 5);
  assert.equal((await call("/workspace")).data.portfolio, undefined);
  const newExperiment = await call("/experiments", "POST", {
    name: "Independent digital service",
    hypothesis: "A real buyer will pay",
    nextStep: "Interview a consenting prospect",
    reviewAfterDays: 14,
  });
  assert.equal(newExperiment.status, 201);
  assert.equal(newExperiment.data.moduleId, null);
  assert.equal(newExperiment.data.budgetCents, 0);
});
test("CSV parsing supports quoted commas, escaped quotes, CRLF and semicolons and rejects ambiguous input", () => {
  const quoted = parseCsv('id,title\r\nA,"One, ""two"""');
  assert.equal(quoted.rows[0].values.title, 'One, "two"');
  assert.equal(parseCsv("id;title\nA;One").rows[0].values.id, "A");
  assert.equal(
    parseCsv('id,title\nA,"Line\nbreak"').rows[0].values.title,
    "Line\nbreak",
  );
  for (const bad of [
    "id,id\nA,B",
    "id,title\nA",
    'id,title\nA,"open',
    'id,title\nA,"ok"text',
  ])
    assert.throws(() => parseCsv(bad), { status: 400 });
  assert.throws(() => parseCsv("x".repeat(12001)), { status: 400 });
});
test("feed checker finds actionable issues without pretending to perform full validation", () => {
  assert.equal(auditFeed(csv).issueCount, 0);
  const result = auditFeed(
    csv + "\nA,Other,ftp://bad,https://example.com/b.jpg,19 euros,available",
  );
  assert.deepEqual(
    result.issues.map((i) => i.code),
    ["duplicate-id", "invalid-url", "price-format", "availability-format"],
  );
  assert.equal(result.rowsChecked, 2);
  assert.equal(result.limitations.length, 4);
  assert.ok(
    auditFeed("id,title\nA,One").issues.some(
      (i) => i.code === "missing-column",
    ),
  );
});
test("cash math separates pending, refunds, costs and reversals; Brussels monthly boundaries are stable", () => {
  const p = createPortfolioSeed();
  const record = (
    id,
    kind,
    amount,
    status = "confirmed",
    date = "2026-11-30T23:30:00Z",
  ) => ({
    id,
    kind,
    amountCents: amount,
    status,
    experimentId: "feed-quality",
    occurredAt: date,
  });
  p.entries.push(
    record("one", "revenue", 1000),
    record("pending", "revenue", 2000, "pending"),
    record("cost", "expense", 200),
    record("refund", "refund", 100),
    record("return", "expense_refund", 50),
    { ...record("reverse", "reversal", 200), reversesId: "cost" },
  );
  const result = financialSummary(p, { monthKey: "2026-12" });
  assert.equal(result.revenueCents, 900);
  assert.equal(result.expenseCents, -50);
  assert.equal(result.operatingCashCents, 950);
  assert.equal(result.pendingRevenueCents, 2000);
  assert.equal(financialSummary(p, { monthKey: "2026-11" }).revenueCents, 0);
});
test("ledger is idempotent and historical overspend is recorded, not hidden; budget blocks local job", async () => {
  const body = {
    experimentId: "feed-quality",
    kind: "expense",
    status: "confirmed",
    amountCents: 200,
    currency: "EUR",
    reference: "cost-one",
    evidenceRef: "invoice-one",
    occurredAt: new Date().toISOString(),
  };
  assert.equal((await call("/ledger", "POST", body)).status, 201);
  assert.equal((await call("/ledger", "POST", body)).status, 409);
  const p = (await call("/portfolio")).data;
  assert.equal(
    p.summary.experiments.find((e) => e.id === "feed-quality").analysis
      .recommendation,
    "pause",
  );
  assert.equal(
    (await call("/modules/feed-audit/run", "POST", { csv, consent: true }))
      .status,
    409,
  );
  const saved = await call("/experiments/feed-quality", "PATCH", {
    budgetCents: 200,
    reason: "Explicit local experiment budget; no spending instruction",
  });
  assert.equal(saved.data.spendingAuthorized, false);
});
test("pending confirmation and reversal count cash once, protect original entry and prevent repeated reversal", async () => {
  const body = {
    experimentId: "feed-quality",
    kind: "revenue",
    status: "pending",
    amountCents: 1000,
    currency: "EUR",
    reference: "income-one",
    evidenceRef: "pending-ref",
    occurredAt: new Date().toISOString(),
  };
  const added = await call("/ledger", "POST", body);
  assert.equal(added.status, 201);
  assert.equal((await call("/portfolio")).data.summary.all.revenueCents, 0);
  const confirmed = await call(`/ledger/${added.data.id}/confirm`, "POST", {
    evidenceRef: "payment-ref",
    occurredAt: new Date().toISOString(),
  });
  assert.equal(confirmed.status, 200);
  assert.equal(
    (
      await call(`/ledger/${added.data.id}/confirm`, "POST", {
        evidenceRef: "payment-ref",
        occurredAt: new Date().toISOString(),
      })
    ).status,
    409,
  );
  assert.equal((await call("/portfolio")).data.summary.all.revenueCents, 1000);
  const reversal = {
    reference: "correction-one",
    evidenceRef: "correction-reason",
    occurredAt: new Date().toISOString(),
  };
  assert.equal(
    (await call(`/ledger/${added.data.id}/reverse`, "POST", reversal)).status,
    201,
  );
  assert.equal(
    (
      await call(`/ledger/${added.data.id}/reverse`, "POST", {
        ...reversal,
        reference: "correction-two",
      })
    ).status,
    409,
  );
  assert.equal((await call("/portfolio")).data.summary.all.revenueCents, 0);
  assert.equal(
    (await call("/portfolio")).data.entries.find((e) => e.id === added.data.id)
      .kind,
    "revenue",
  );
});
test("module engine respects consent, disable/stop state and keeps raw CSV out of persisted run records", async () => {
  assert.equal(
    (await call("/modules/feed-audit/run", "POST", { csv, consent: false }))
      .status,
    400,
  );
  const result = await call("/modules/feed-audit/run", "POST", {
    csv,
    consent: true,
  });
  assert.equal(result.status, 200);
  assert.equal(result.data.result.rowsChecked, 1);
  assert.equal(
    JSON.stringify((await call("/portfolio")).data.runs).includes(
      "example.com",
    ),
    false,
  );
  await call("/modules/feed-audit", "PATCH", { enabled: false });
  assert.equal(
    (await call("/modules/feed-audit/run", "POST", { csv, consent: true }))
      .status,
    409,
  );
  await call("/modules/feed-audit", "PATCH", { enabled: true });
  await call("/experiments/feed-quality", "PATCH", {
    stage: "stopped",
    reason: "No paid demand; stop pilot",
  });
  assert.equal(
    (await call("/modules/feed-audit/run", "POST", { csv, consent: true }))
      .status,
    409,
  );
  await call("/modules/survey-discovery", "PATCH", { enabled: false });
  assert.equal((await call("/automation/run", "POST")).status, 409);
});
test("business rules distinguish incomplete evidence, aging experiment and speculative scale advice", () => {
  const p = createPortfolioSeed(),
    e = p.experiments[0];
  assert.equal(evaluateExperiment(p, e).recommendation, "validate");
  e.startedAt = "2026-01-01";
  assert.equal(
    evaluateExperiment(p, e, new Date("2026-12-01")).recommendation,
    "review-stop",
  );
  assert.equal(portfolioSummary(p).all.revenueCents, 0);
});
test("paid or external modules fail closed; concurrent runs cannot overlap", async () => {
  const isolated = await createStore(config);
  let contacted = false,
    release;
  const external = createModuleEngine(isolated, [
    {
      id: "feed-audit",
      execution: "external",
      estimatedCostCents: 0,
      run: async () => {
        contacted = true;
      },
    },
  ]);
  await assert.rejects(external.run("feed-audit"), { status: 403 });
  assert.equal(contacted, false);
  const paid = createModuleEngine(isolated, [
    {
      id: "feed-audit",
      execution: "local",
      estimatedCostCents: 1,
      run: async () => {
        contacted = true;
      },
    },
  ]);
  await assert.rejects(paid.run("feed-audit"), { status: 403 });
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const engine = createModuleEngine(isolated, [
    {
      id: "feed-audit",
      execution: "local",
      estimatedCostCents: 0,
      run: async () => {
        await gate;
        return {};
      },
    },
  ]);
  const running = engine.run("feed-audit");
  await assert.rejects(engine.run("feed-audit"), { status: 409 });
  release();
  await running;
  await isolated.close();
});
test("financial input rejects unsupported currencies, fabricated module capability and unsafe source links", async () => {
  const body = {
    experimentId: "feed-quality",
    kind: "revenue",
    status: "confirmed",
    amountCents: 100,
    currency: "USD",
    reference: "foreign",
    evidenceRef: "ref",
    occurredAt: new Date().toISOString(),
  };
  assert.equal((await call("/ledger", "POST", body)).status, 400);
  assert.equal(
    (
      await call("/ledger", "POST", {
        ...body,
        currency: "EUR",
        amountCents: 1.5,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await call("/experiments/feed-quality", "PATCH", {
        stage: "scaling",
        reason: "Fake approval",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await call("/experiments/feed-quality/evidence", "POST", {
        kind: "market-signal",
        note: "Source",
        sourceUrl: "javascript:alert(1)",
      })
    ).status,
    400,
  );
});

test("scale review requires recorded active time and stays a non-executing recommendation", () => {
  const p = createPortfolioSeed();
  const experiment = p.experiments[0];
  p.entries = [1, 2, 3].map((n) => ({
    id: `income-${n}`,
    experimentId: experiment.id,
    kind: "revenue",
    status: "confirmed",
    amountCents: 5000,
    counterpartyRef: `customer-${n}`,
    occurredAt: new Date().toISOString(),
  }));
  assert.equal(evaluateExperiment(p, experiment).recommendation, "validate");
  assert.match(
    evaluateExperiment(p, experiment).reason,
    /Ontvangen omzet handmatig geregistreerd/,
  );
  p.timeEntries.push({
    experimentId: experiment.id,
    minutes: 60,
    occurredAt: new Date().toISOString(),
  });
  assert.equal(
    evaluateExperiment(p, experiment).recommendation,
    "review-scale",
  );
  assert.equal(experiment.stage, "proposed");
});
