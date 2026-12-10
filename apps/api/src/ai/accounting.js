export const blank = () => ({
  requests: 0,
  inputTokens: 0,
  outputTokens: 0,
  totalTokens: 0,
  reasoningTokens: 0,
  costMicros: 0,
});
export function windows(at) {
  const iso = new Date(at).toISOString();
  return { day: iso.slice(0, 10), month: iso.slice(0, 7) };
}
function counter(state, mode, at) {
  const { day, month } = windows(at);
  state.usageByDay ??= {};
  state.usageByMonth ??= {};
  return [
    (state.usageByDay[`${mode}:${day}`] ??= {
      ...blank(),
      byAgent: {},
      byExperiment: {},
    }),
    (state.usageByMonth[`${mode}:${month}`] ??= {
      ...blank(),
      byAgent: {},
      byExperiment: {},
    }),
  ];
}
export function addUsage(ai, attempt, delta) {
  for (const window of counter(ai, attempt.mode, attempt.startedAt)) {
    for (const target of [
      window,
      (window.byAgent[attempt.agentId] ??= blank()),
      (window.byExperiment[attempt.experimentId] ??= blank()),
    ]) {
      for (const [key, value] of Object.entries(delta)) target[key] += value;
    }
  }
}
