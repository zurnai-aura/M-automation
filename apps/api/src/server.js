import { ensureOwnerKey } from "./ai/runtime/owner-auth.js";
import { readConfig } from "./config/env.js";
import { createStore } from "./db/store.js";
import { createEngine, startScheduler } from "./automation/engine.js";
import { createApp } from "./app.js";
import { createPreviewServer } from "./production/preview.js";
try {
  const config = readConfig();
  await ensureOwnerKey();
  const store = await createStore(config);
  const engine = createEngine(store);
  const stopScheduler = startScheduler(engine, config);
  const preview = config.production.enabled
    ? createPreviewServer(store).listen(
        config.production.previewPort,
        "127.0.0.1",
      )
    : null;
  preview?.on("error", () => {
    console.error("Private preview unavailable; check port 4310.");
  });
  const server = createApp(store, engine, config).listen(
    config.port,
    config.host,
    () => {
      console.log(
        `Income Hub API: http://${config.host}:${config.port} · mock data · ${config.storage} storage`,
      );
    },
  );
  server.on("error", () => {
    console.error("Cannot start API. Check PORT and local permissions.");
    stopScheduler();
    preview?.close();
    store.close().finally(() => process.exit(1));
  });
  let stopping = false;
  const shutdown = () => {
    if (stopping) return;
    stopping = true;
    stopScheduler();
    preview?.close();
    server.close(async () => {
      await store.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
} catch {
  console.error(
    "Startup failed. Check .env values and MongoDB availability. Credentials are not logged.",
  );
  process.exitCode = 1;
}
