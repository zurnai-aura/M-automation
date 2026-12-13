import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile, chmod } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { HttpError } from "../../middleware/errors.js";
export const ownerKeyPath = fileURLToPath(
  new URL("../../../../../.local/owner-auth/key", import.meta.url),
);
export async function ensureOwnerKey() {
  await mkdir(path.dirname(ownerKeyPath), {
    recursive: true,
    mode: 0o700,
  });
  try {
    await writeFile(ownerKeyPath, randomBytes(32).toString("base64url"), {
      flag: "wx",
      mode: 0o600,
    });
  } catch (e) {
    if (e.code !== "EEXIST") throw e;
  }
  await chmod(ownerKeyPath, 0o600);
}
export async function requireOwner(req, res, next) {
  try {
    const expected = await readFile(ownerKeyPath, "utf8"),
      token = (req.headers.authorization || "").replace(/^Bearer /, "");
    if (
      !/^[-_a-zA-Z0-9]{43}$/.test(token) ||
      Buffer.byteLength(token) !== Buffer.byteLength(expected) ||
      !timingSafeEqual(Buffer.from(token), Buffer.from(expected))
    )
      throw new HttpError(
        401,
        "Owner key required for policy or final-delivery approval; paste the local key only into this private app",
      );
    next();
  } catch (e) {
    next(
      e instanceof HttpError
        ? e
        : new HttpError(503, "Owner approval key unavailable"),
    );
  }
}
