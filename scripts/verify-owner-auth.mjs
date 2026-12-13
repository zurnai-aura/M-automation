import { readFile } from "node:fs/promises";
const base = "http://127.0.0.1:3001/api/ai/runtime",
  before = await (await fetch(base)).json(),
  key = await readFile(".local/owner-auth/key", "utf8");
async function probe(path, authenticated) {
  return (
    await fetch(base + path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(authenticated ? { authorization: "Bearer " + key } : {}),
      },
      body: JSON.stringify({
        hash: "unmatched",
        note: "Non-mutating authentication verification",
        decision: "approved",
      }),
    })
  ).status;
}
// Already-approved/nonexistent IDs ensure even the authenticated probes cannot approve or change anything.
const id = before.activePolicyId || "nonexistent";
const noOwner = await probe("/policies/" + id + "/approve", false),
  owner = await probe("/policies/" + id + "/approve", true),
  delivery = await probe("/projects/nonexistent/review", false);
const after = await (await fetch(base)).json();
const result = {
  unauthenticatedPolicyApprovalBlocked: noOwner === 401,
  ownerKeyAuthenticated: owner === 400 || owner === 409,
  unauthenticatedDeliveryApprovalBlocked: delivery === 401,
  policyAndAuditUnchanged:
    before.activePolicyId === after.activePolicyId &&
    before.audit.length === after.audit.length,
  secretPrinted: false,
};
console.log(JSON.stringify(result));
if (
  Object.values(result)
    .filter((v, i) => i < 4)
    .some((v) => !v)
)
  process.exitCode = 1;
