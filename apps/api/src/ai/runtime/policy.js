import { createHash, randomUUID } from "node:crypto";
import { fields, text } from "../../portfolio/validation.js";
import { HttpError } from "../../middleware/errors.js";
export const fingerprint = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const fail = (message) => {
  throw new HttpError(400, message);
};
function integer(n, min, max) {
  if (!Number.isSafeInteger(n) || n < min || n > max)
    fail("Invalid bounded policy integer");
}
function list(values, max = 30) {
  if (
    !Array.isArray(values) ||
    values.length > max ||
    new Set(values).size !== values.length ||
    values.some((v) => typeof v !== "string" || !v || v.length > 250)
  )
    fail("Invalid policy list");
}
export function validatePolicy(p) {
  fields(p, [
    "version",
    "paidEnabled",
    "permissions",
    "gateways",
    "providerReviews",
    "privacy",
    "budgets",
    "limits",
    "categories",
    "preferredModels",
    "allowedModels",
    "escalation",
    "localFallback",
  ]);
  if (
    p.version !== 1 ||
    [p.paidEnabled, p.escalation, p.localFallback].some(
      (v) => typeof v !== "boolean",
    )
  )
    fail("Invalid policy flags");
  fields(p.permissions, ["workflows", "tools"]);
  list(p.permissions.workflows);
  list(p.permissions.tools);
  list(p.gateways, 2);
  if (
    !p.gateways.length ||
    p.gateways.some((g) => !["openrouter", "ollama"].includes(g))
  )
    fail("Unknown gateway");
  list(p.categories, 5);
  if (
    !p.categories.length ||
    p.categories.some(
      (c) => !["general", "coding", "reasoning", "vision", "image"].includes(c),
    )
  )
    fail("Unknown category");
  list(p.preferredModels);
  list(p.allowedModels);
  fields(p.limits, [
    "maxSteps",
    "maxRequestsPerDay",
    "maxOutputTokens",
    "timeoutMs",
  ]);
  integer(p.limits.maxSteps, 1, 16);
  integer(p.limits.maxRequestsPerDay, 1, 1000);
  integer(p.limits.maxOutputTokens, 64, 16000);
  integer(p.limits.timeoutMs, 1000, 300000);
  fields(p.budgets, [
    "globalMicros",
    "dailyMicros",
    "monthlyMicros",
    "executionMicros",
    "automations",
    "projects",
  ]);
  for (const key of [
    "globalMicros",
    "dailyMicros",
    "monthlyMicros",
    "executionMicros",
  ])
    integer(p.budgets[key], 0, 1e10);
  for (const scope of ["automations", "projects"]) {
    const map = p.budgets[scope];
    if (
      !map ||
      Array.isArray(map) ||
      typeof map !== "object" ||
      Object.keys(map).length > 100
    )
      fail("Invalid scoped budgets");
    for (const [k, v] of Object.entries(map)) {
      if (!/^[a-zA-Z0-9._-]{1,100}$/.test(k)) fail("Invalid budget scope ID");
      integer(v, 0, 1e10);
    }
  }
  if (
    p.paidEnabled &&
    ["globalMicros", "dailyMicros", "monthlyMicros", "executionMicros"].some(
      (k) => p.budgets[k] <= 0,
    )
  )
    fail(
      "Paid activation requires positive global, daily, monthly and execution budgets",
    );
  if (!Array.isArray(p.providerReviews) || p.providerReviews.length > 30)
    fail("Provider review list required");
  for (const r of p.providerReviews) {
    fields(r, [
      "tag",
      "policyUrl",
      "reviewedAt",
      "commercialUseApproved",
      "retentionApproved",
      "confidentialApproved",
      "safeguards",
    ]);
    if (!/^[a-z0-9][a-z0-9._/-]{0,100}$/.test(r.tag))
      fail("Invalid provider endpoint tag");
    if (new URL(r.policyUrl).protocol !== "https:")
      fail("Provider policy must link HTTPS");
    if (
      !Number.isFinite(Date.parse(r.reviewedAt)) ||
      Date.parse(r.reviewedAt) > Date.now()
    )
      fail("Invalid provider review date");
    if (
      [
        r.commercialUseApproved,
        r.retentionApproved,
        r.confidentialApproved,
      ].some((v) => typeof v !== "boolean")
    )
      fail("Provider review flags required");
    text(r.safeguards, "Provider safeguards", 1500);
  }
  fields(p.privacy, ["standard", "confidential"]);
  for (const level of ["standard", "confidential"]) {
    const rule = p.privacy[level];
    fields(rule, ["dataCollection", "zdr", "providerTags"]);
    if (
      !["allow", "deny"].includes(rule.dataCollection) ||
      typeof rule.zdr !== "boolean"
    )
      fail("Invalid privacy routing");
    list(rule.providerTags);
    if (
      (rule.dataCollection === "allow" || !rule.zdr) &&
      !rule.providerTags.length
    )
      fail("Retention requires explicitly reviewed endpoint tags");
    for (const tag of rule.providerTags) {
      const review = p.providerReviews.find(
        (r) => r.tag === tag && r.commercialUseApproved,
      );
      if (!review) fail("Unreviewed provider");
      if (
        (rule.dataCollection === "allow" || !rule.zdr) &&
        !review.retentionApproved
      )
        fail("Retention not approved");
      if (level === "confidential" && !review.confidentialApproved)
        fail("Confidential safeguards not approved");
    }
  }
  if (
    !p.privacy.confidential.zdr ||
    p.privacy.confidential.dataCollection !== "deny"
  )
    fail("Confidential uses strict endpoint safeguards in this first release");
  return structuredClone(p);
}
export function classify(task) {
  if (!["standard", "confidential", "local-only"].includes(task.privacy))
    throw new HttpError(400, "Unknown or ambiguous data classification");
  if (
    !["synthetic", "public-nonsensitive", "confidential"].includes(
      task.dataClass,
    )
  )
    throw new HttpError(400, "Explicit data class required");
  if (task.dataClass === "confidential" && task.privacy === "standard")
    throw new HttpError(403, "Confidential data cannot use Standard");
}
export function assertNoSecrets(input, config) {
  const value = typeof input === "string" ? input : JSON.stringify(input);
  if (
    /sk-(?:or|proj)-|BEGIN [\w ]*PRIVATE KEY|Bearer\s+\S{12,}|mongodb(?:\+srv)?:\/\/[^\s"<>]*@|(?:api[_-]?key|password|secret|access[_-]?token)\s*[=:]\s*["']?[^\s"']{8,}/i.test(
      value,
    )
  )
    throw new HttpError(400, "Credentials are not allowed in model input");
  let mongoPassword;
  try {
    mongoPassword = decodeURIComponent(new URL(config.mongoUri).password);
  } catch {}
  const secrets = [
    mongoPassword,
    config.ai.apiKey,
    config.mongoUri?.includes("@") ? config.mongoUri : null,
  ];
  if (secrets.some((s) => s && s.length > 10 && value.includes(s)))
    throw new HttpError(400, "Configured credentials detected");
}
export function createPolicyService(store) {
  return {
    async draft(body) {
      fields(body, ["policy", "note"]);
      const policy = validatePolicy(body.policy),
        note = text(body.note, "Policy change reason", 1000),
        row = {
          id: randomUUID(),
          hash: fingerprint(policy),
          policy,
          status: "draft",
          note,
          createdAt: new Date().toISOString(),
        };
      await store.mutate((s) => {
        s.ai.runtime.policies.unshift(row);
        s.ai.runtime.audit.push({
          action: "policy-drafted",
          id: row.id,
          hash: row.hash,
          at: row.createdAt,
        });
      });
      return row;
    },
    async approve(id, body) {
      fields(body, ["hash", "note"]);
      const note = text(body.note, "Owner approval note", 1000);
      return store.mutate((s) => {
        const row = s.ai.runtime.policies.find((p) => p.id === id);
        if (!row || row.status !== "draft" || row.hash !== body.hash)
          throw new HttpError(409, "Exact draft policy required");
        row.status = "approved";
        row.approvedAt = new Date().toISOString();
        row.approvalNote = note;
        s.ai.runtime.activePolicyId = id;
        s.ai.runtime.audit.push({
          action: "policy-approved",
          id,
          hash: row.hash,
          at: row.approvedAt,
        });
        return row;
      });
    },
  };
}
export function activePolicy(s) {
  const row = s.ai.runtime.policies.find(
    (p) => p.id === s.ai.runtime.activePolicyId && p.status === "approved",
  );
  if (row && fingerprint(row.policy) !== row.hash)
    throw new HttpError(
      409,
      "Approved policy integrity changed; draft and approve a new exact policy",
    );
  if (!row)
    throw new HttpError(409, "Configure and approve a runtime policy first");
  return row;
}
