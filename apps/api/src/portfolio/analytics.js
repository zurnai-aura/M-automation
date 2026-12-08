const month = (value) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Brussels",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date(value));
  return `${parts.find((p) => p.type === "year").value}-${parts.find((p) => p.type === "month").value}`;
};
// Cash basis. Values exclude VAT. No accrual-profit or tax-completeness claims.
export function financialSummary(portfolio, { experimentId, monthKey } = {}) {
  const entries = portfolio.entries.filter(
    (e) => !experimentId || e.experimentId === experimentId,
  );
  let revenueCents = 0,
    expenseCents = 0,
    pendingRevenueCents = 0;
  for (const entry of entries) {
    if (monthKey && month(entry.occurredAt) !== monthKey) continue;
    if (entry.status === "pending") {
      if (entry.kind === "revenue") pendingRevenueCents += entry.amountCents;
      continue;
    }
    let kind = entry.kind,
      amount = entry.amountCents;
    if (kind === "reversal") {
      const original = entries.find((e) => e.id === entry.reversesId);
      if (!original) continue;
      kind = original.kind;
      amount = -amount;
    }
    if (kind === "revenue") revenueCents += amount;
    if (kind === "refund") revenueCents -= amount;
    if (kind === "expense") expenseCents += amount;
    if (kind === "expense_refund") expenseCents -= amount;
  }
  const activeMinutes = portfolio.timeEntries
    .filter(
      (e) =>
        (!experimentId || e.experimentId === experimentId) &&
        (!monthKey || month(e.occurredAt) === monthKey),
    )
    .reduce((sum, e) => sum + e.minutes, 0);
  return {
    revenueCents,
    expenseCents,
    pendingRevenueCents,
    operatingCashCents: revenueCents - expenseCents,
    activeMinutes,
  };
}
export function evaluateExperiment(portfolio, experiment, now = new Date()) {
  const all = financialSummary(portfolio, { experimentId: experiment.id });
  const evidence = portfolio.evidence.filter(
    (e) => e.experimentId === experiment.id,
  );
  const ownTimeCents = Math.round(
    (all.activeMinutes * experiment.hourlyValueCents) / 60,
  );
  const confirmedCustomers = new Set(
    portfolio.entries
      .filter(
        (e) =>
          e.experimentId === experiment.id &&
          e.kind === "revenue" &&
          e.status === "confirmed" &&
          !portfolio.entries.some((r) => r.reversesId === e.id),
      )
      .map((e) => e.counterpartyRef)
      .filter(Boolean),
  ).size;
  let recommendation = "validate",
    reason =
      all.revenueCents > 0
        ? "Ontvangen omzet handmatig geregistreerd; er is nog onvoldoende bewijs voor opschalen. Controleer tijd, kosten en herhaalvraag."
        : "Geen eigen betaalbewijs: toets de hypothese met een kleine pilot.";
  if (experiment.stage === "stopped") {
    recommendation = "stopped";
    reason = "Experiment handmatig gestopt; geen nieuwe module-uitvoering.";
  } else if (all.expenseCents > experiment.budgetCents) {
    recommendation = "pause";
    reason =
      "Geregistreerde kosten overschrijden het lokale budget. Historische kosten blijven zichtbaar.";
  } else if (
    experiment.startedAt &&
    (+now - new Date(experiment.startedAt)) / 86400000 >=
      experiment.reviewAfterDays &&
    all.revenueCents <= 0
  ) {
    recommendation = "review-stop";
    reason =
      "Reviewtermijn bereikt zonder ontvangen omzet. Controleer pending en bereik vóór stoppen of verlengen.";
  } else if (
    all.operatingCashCents - ownTimeCents > 0 &&
    confirmedCustomers >= 3 &&
    all.activeMinutes > 0
  ) {
    recommendation = "review-scale";
    reason =
      "Positieve kasbijdrage na tijdswaardering en minstens 3 geregistreerde klantreferenties. Controleer retentie, volledigheid en capaciteit vóór opschalen.";
  }
  return {
    ...all,
    ownTimeCents,
    economicContributionCents: all.operatingCashCents - ownTimeCents,
    confirmedCustomers,
    evidenceCount: evidence.length,
    recommendation,
    reason,
    evidenceLevel:
      all.revenueCents > 0
        ? "user-recorded-payment"
        : evidence.length
          ? "recorded-signals"
          : "hypothesis",
  };
}
export function portfolioSummary(portfolio, now = new Date()) {
  const monthKey = month(now);
  const all = financialSummary(portfolio);
  const currentMonth = financialSummary(portfolio, { monthKey });
  return {
    all,
    currentMonth,
    monthKey,
    currency: "EUR",
    basis:
      "user-recorded cash, excluding VAT, before personal tax and own labour",
    milestones: [
      {
        targetCents: 1000,
        metric: "first-revenue",
        actualCents: all.revenueCents,
      },
      ...[10000, 50000, 100000, 500000].map((targetCents) => ({
        targetCents,
        metric: "monthly-operating-cash",
        actualCents: currentMonth.operatingCashCents,
      })),
    ],
    experiments: portfolio.experiments.map((e) => ({
      ...e,
      analysis: evaluateExperiment(portfolio, e, now),
    })),
  };
}
