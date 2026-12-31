import test from "node:test";
import assert from "node:assert/strict";
import { benchmarkOptions } from "../../../scripts/router-design-policy.mjs";
test("synthetic sharing requires a dedicated switch, a free model and no other input", () => {
  const model = "google/gemma-4-31b-it:free";
  for (const args of [
    [],
    ["--run", model],
    ["--synthetic-only"],
    ["--synthetic-only", "vendor/paid"],
    ["--synthetic-only", model, "customer.json"],
  ])
    assert.throws(() => benchmarkOptions(args));
  const strict = benchmarkOptions(["--run"]);
  const trial = benchmarkOptions(["--synthetic-only", model]);
  assert.equal(strict.routing.data_collection, "deny");
  assert.equal(strict.routing.zdr, true);
  assert.equal(strict.maxTokens, 4096);
  assert.equal(trial.routing.data_collection, "allow");
  assert.equal(trial.routing.zdr, false);
  assert.equal(trial.maxTokens, 16384);
  for (const { routing } of [strict, trial]) {
    assert.equal(routing.allow_fallbacks, false);
    assert.deepEqual(routing.max_price, {
      prompt: 0,
      completion: 0,
      request: 0,
      image: 0,
    });
  }
});
