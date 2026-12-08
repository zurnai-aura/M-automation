import { platformCatalog } from "../adapters/catalog.js";
import { createAdapters } from "../adapters/mock.js";
export async function createSeed(now = new Date()) {
  const opportunities = (
    await Promise.all(createAdapters(now).map((a) => a.discover()))
  ).flat();
  const payments = [];
  for (let day = 29; day >= 0; day--) {
    const count = day % 5 === 0 ? 0 : (day % 3) + 1;
    for (let i = 0; i < count; i++) {
      const p = platformCatalog[(day + i) % platformCatalog.length];
      const id = `history-${day}-${i}`;
      const completedAt = new Date(
        +now - day * 86400000 - i * 3600000,
      ).toISOString();
      const rewardCents = 100 + ((day * 137 + i * 83) % 530);
      opportunities.push({
        id,
        externalId: id,
        platformId: p.id,
        title: [
          "Daily decisions study",
          "Brands and everyday essentials",
          "Digital life & habits",
        ][i],
        rewardCents,
        durationMinutes: 8 + (day % 15),
        currency: "EUR",
        category: "Research",
        source: "mock",
        status: "completed",
        discoveredAt: completedAt,
        completedAt,
      });
      payments.push({
        id: `payment-${id}`,
        opportunityId: id,
        platformId: p.id,
        amountCents: rewardCents,
        currency: "EUR",
        status: day < 3 ? "pending" : "paid",
        completedAt,
        paidAt: day < 3 ? null : completedAt,
      });
    }
  }
  return {
    platforms: platformCatalog.map((p) => ({
      ...p,
      enabled: true,
      connection: "mock",
      lastSyncedAt: now.toISOString(),
    })),
    opportunities,
    payments,
    settings: {
      id: "default",
      minHourlyCents: 800,
      modules: { discovery: true, ranking: true, notifications: false },
    },
    activities: [
      {
        id: "seed-1",
        level: "success",
        module: "discovery",
        message: "Demo workspace ready. 7 mock adapters loaded.",
        createdAt: now.toISOString(),
      },
      {
        id: "seed-2",
        level: "info",
        module: "system",
        message:
          "Live connections are disabled. All earnings and surveys are sample data.",
        createdAt: new Date(+now - 60000).toISOString(),
      },
    ],
    usage: {
      calls: 0,
      costCents: 0,
      limitCallsPerHour: 60,
      provider: "OpenAI",
      enabled: false,
    },
  };
}
