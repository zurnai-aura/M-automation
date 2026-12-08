import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { createStore } from "../src/db/store.js";
import { readConfig } from "../src/config/env.js";
import { createEngine } from "../src/automation/engine.js";
// Always create a uniquely named disposable database. Never drop a supplied database.
test("MongoDB persists workspace changes across reconnection and rolls back failed mutations", async () => {
  const uri = new URL(
    process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27017",
  );
  uri.pathname = `/income_hub_test_${randomUUID().replaceAll("-", "")}`;
  const config = readConfig({
    STORAGE: "mongodb",
    MONGODB_URI: uri.toString(),
  });
  let store;
  try {
    store = await createStore(config);
    await store.mutate((s) => {
      s.settings.minHourlyCents = 1234;
      s.platforms[0].enabled = false;
    });
    const first = await createEngine(store).run();
    assert.equal(first.duplicates, 6);
    await assert.rejects(
      store.mutate((s) => {
        s.settings.minHourlyCents = 9999;
        throw new Error("Rejected update");
      }),
    );
    assert.equal(store.read().settings.minHourlyCents, 1234);
    await store.close();
    store = await createStore(config);
    assert.equal(store.read().settings.minHourlyCents, 1234);
    assert.equal(store.read().platforms[0].enabled, false);
    assert.match(store.read().activities[0].message, /6 duplicates/);
    assert.equal(store.read().payments.length, 48);
  } finally {
    if (mongoose.connection.readyState === 1)
      await mongoose.connection.dropDatabase();
    await store?.close();
  }
});
