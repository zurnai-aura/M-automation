/** Adapter contract: discovery returns normalized opportunity metadata only.
 * Never implement answer generation, auto-submission, login scraping or anti-bot bypass.
 * A future live adapter must have documented permission before registration.
 */
export class PlatformAdapter {
  constructor(platformId) {
    this.platformId = platformId;
    this.mode = "disabled";
  }
  async discover() {
    throw new Error("Live integration has not been approved or implemented");
  }
}
