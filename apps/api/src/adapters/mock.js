import { PlatformAdapter } from "./base.js";
import { platformCatalog } from "./catalog.js";
const fixtures = [
  ["prolific", "Decision-making in everyday life", 350, 12, "Research"],
  ["prolific", "How we interact with new technology", 520, 20, "Technology"],
  ["attapoll", "Your next weekend getaway", 110, 6, "Lifestyle"],
  ["toluna", "A fresh perspective on food", 240, 15, "Consumer"],
  ["yougov", "The world around us", 150, 10, "Current affairs"],
  ["mobrog", "Small habits, greener homes", 190, 9, "Lifestyle"],
  ["ipsos", "Your shopping experience", 225, 15, "Consumer"],
  ["lifepoints", "Entertainment, your way", 175, 14, "Entertainment"],
];
export class MockPlatformAdapter extends PlatformAdapter {
  constructor(platformId, now = new Date()) {
    super(platformId);
    this.mode = "mock";
    this.now = now;
  }
  async discover() {
    return fixtures
      .filter(([id]) => id === this.platformId)
      .map(
        (
          [platformId, title, rewardCents, durationMinutes, category],
          index,
        ) => ({
          id: `${platformId}-demo-${index}`,
          externalId: `demo-${index}`,
          platformId,
          title,
          rewardCents,
          durationMinutes,
          category,
          currency: "EUR",
          source: "mock",
          status: "available",
          discoveredAt: this.now.toISOString(),
          expiresAt: new Date(+this.now + 7 * 86400000).toISOString(),
          url: platformCatalog.find((p) => p.id === platformId).website,
        }),
      );
  }
}
export function createAdapters(now) {
  return platformCatalog.map((p) => new MockPlatformAdapter(p.id, now));
}
