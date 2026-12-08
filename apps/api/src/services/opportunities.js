export function hourlyRate(opportunity) {
  const { rewardCents, durationMinutes, currency } = opportunity;
  if (
    currency !== "EUR" ||
    !Number.isSafeInteger(rewardCents) ||
    rewardCents < 0 ||
    !Number.isFinite(durationMinutes) ||
    durationMinutes <= 0
  )
    return null;
  return Math.round((rewardCents * 60) / durationMinutes);
}
export function isAvailable(opportunity, now = new Date()) {
  return (
    opportunity.status === "available" &&
    (!opportunity.expiresAt || new Date(opportunity.expiresAt) > now)
  );
}
export function rankOpportunities(opportunities, enabled = true) {
  const result = opportunities.map((o) => ({
    ...o,
    hourlyCents: hourlyRate(o),
  }));
  return enabled
    ? result.sort((a, b) => (b.hourlyCents ?? -1) - (a.hourlyCents ?? -1))
    : result;
}
export function summarize(state, now = new Date()) {
  const available = rankOpportunities(
    state.opportunities.filter((o) => isAvailable(o, now)),
    state.settings.modules.ranking,
  );
  const paid = state.payments.filter((p) => p.status === "paid");
  const pending = state.payments.filter((p) => p.status === "pending");
  const known = available.filter((o) => o.hourlyCents !== null);
  return {
    totalEarningsCents: paid.reduce((sum, p) => sum + p.amountCents, 0),
    pendingEarningsCents: pending.reduce((sum, p) => sum + p.amountCents, 0),
    availableSurveys: available.length,
    connectedPlatforms: state.platforms.filter(
      (p) => p.enabled && p.connection === "mock",
    ).length,
    estimatedHourlyCents: known.length
      ? Math.round(
          (known.reduce((sum, o) => sum + o.rewardCents, 0) * 60) /
            known.reduce((sum, o) => sum + o.durationMinutes, 0),
        )
      : 0,
    completedSurveys: state.opportunities.filter(
      (o) => o.status === "completed",
    ).length,
    available,
  };
}
