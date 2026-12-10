export function readProductionConfig(env = process.env) {
  const flag = (name, fallback = false) => {
    if (env[name] && !["true", "false"].includes(env[name]))
      throw new Error(`Invalid ${name}`);
    return env[name] === undefined ? fallback : env[name] === "true";
  };
  return {
    enabled: flag("PRODUCTION_ENABLED"),
    localFallbackApproved: flag("PRODUCTION_LOCAL_FALLBACK_APPROVED"),
    localModel: "qwen3:4b-instruct",
    localUrl: "http://127.0.0.1:11435",
    previewPort: 4310,
    maxRunMs: 480000,
    maxTerminalMs: 15000,
    maxAttempts: 2,
    maxProjects: 25,
    approvedDependencies: [],
    securityMode:
      "structured-static-site; trusted compiler only; macOS isolation required",
  };
}
export function createProductionState() {
  return {
    schemaVersion: 1,
    projects: [],
    runs: [],
    reviews: [],
    emergencyStop: false,
    stopReason: null,
    launchPermissions: { website: false },
  };
}
