import { readAIConfig } from "../ai/config.js";
import { readProductionConfig } from "../production/config.js";
function integer(value, fallback, min, max) {
  const number = value === undefined ? fallback : Number(value);
  if (!Number.isInteger(number) || number < min || number > max)
    throw new Error("Invalid numeric environment configuration");
  return number;
}
export function readConfig(env = process.env) {
  const storage = env.STORAGE || "memory";
  if (!["memory", "mongodb"].includes(storage))
    throw new Error("STORAGE must be memory or mongodb");
  if ((env.DATA_MODE || "mock") !== "mock")
    throw new Error(
      "Only mock data is implemented; live connections are disabled",
    );
  if (env.ENABLE_SCHEDULER && !["true", "false"].includes(env.ENABLE_SCHEDULER))
    throw new Error("ENABLE_SCHEDULER must be true or false");
  if (
    env.MONGODB_REQUIRE_AUTH &&
    !["true", "false"].includes(env.MONGODB_REQUIRE_AUTH)
  )
    throw new Error("Invalid MONGODB_REQUIRE_AUTH");
  const host = env.HOST || "127.0.0.1";
  if (!["127.0.0.1", "localhost", "::1"].includes(host))
    throw new Error("This unauthenticated MVP must bind to loopback only");
  const webOrigin = env.WEB_ORIGIN || "http://localhost:5173";
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(new URL(webOrigin).hostname)
  )
    throw new Error("WEB_ORIGIN must be local");
  return {
    host,
    ai: readAIConfig(env),
    production: readProductionConfig(env),
    port: integer(env.PORT, 3001, 1, 65535),
    webOrigin,
    storage,
    dataMode: "mock",
    mongoUri:
      env.MONGODB_URI || "mongodb://127.0.0.1:27017/income_automation_hub",
    mongoTlsCAFile: env.MONGODB_TLS_CA_FILE || undefined,
    mongoRequireAuth: env.MONGODB_REQUIRE_AUTH === "true",
    scheduler: env.ENABLE_SCHEDULER === "true",
    scanIntervalMinutes: integer(env.SCAN_INTERVAL_MINUTES, 15, 1, 1440),
  };
}
