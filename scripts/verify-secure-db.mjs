import mongoose from "mongoose";
import { readFile } from "node:fs/promises";
import {
  createDecipheriv,
  randomUUID,
  createHash,
  X509Certificate,
} from "node:crypto";
import { readConfig } from "../apps/api/src/config/env.js";
async function verify() {
  const config = readConfig();
  if (
    !config.mongoRequireAuth ||
    !config.mongoTlsCAFile ||
    !config.mongoUri.includes("tls=true")
  )
    throw Error("Authenticated TLS configuration required");
  const client = new mongoose.mongo.MongoClient(config.mongoUri, {
    tls: true,
    tlsCAFile: config.mongoTlsCAFile,
    serverSelectionTimeoutMS: 4000,
  });
  const collection = "restore_verification_" + randomUUID().replaceAll("-", "");
  let backupRestored = false;
  try {
    await client.connect();
    const db = client.db(),
      auth = await db.command({ connectionStatus: 1 });
    if (auth.authInfo.authenticatedUsers.length !== 1)
      throw Error("Authentication not active");
    try {
      await client.db("admin").command({ usersInfo: 1 });
      throw Error("Admin access allowed");
    } catch (e) {
      if (e.code !== 13) throw e;
    }
    const target = new URL(config.mongoUri);
    target.username = "";
    target.password = "";
    target.searchParams.delete("authMechanism");
    target.searchParams.delete("authSource");
    const anonymous = new mongoose.mongo.MongoClient(target.href, {
      tls: true,
      tlsCAFile: config.mongoTlsCAFile,
      serverSelectionTimeoutMS: 4000,
    });
    try {
      await anonymous.connect();
      try {
        await anonymous.db().collection("workspacesnapshots").findOne({});
        throw Error("Anonymous read allowed");
      } catch (e) {
        if (e.code !== 13) throw e;
      }
    } finally {
      await anonymous.close();
    }
    let backup;
    try {
      backup = JSON.parse(
        await readFile(".local/secure-mongo/migration-backup.enc.json", "utf8"),
      );
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
    if (backup) {
      const c = JSON.parse(
        await readFile(".local/secure-mongo/credentials.json", "utf8"),
      );
      const decipher = createDecipheriv(
        "aes-256-gcm",
        Buffer.from(c.backupKey, "base64"),
        Buffer.from(backup.iv, "base64"),
      );
      decipher.setAuthTag(Buffer.from(backup.tag, "base64"));
      const snapshot = JSON.parse(
        Buffer.concat([
          decipher.update(Buffer.from(backup.ciphertext, "base64")),
          decipher.final(),
        ]).toString(),
      );
      await db.collection(collection).insertOne(snapshot);
      const restored = await db
        .collection(collection)
        .findOne({ _id: snapshot._id });
      const hash = (v) =>
        createHash("sha256").update(JSON.stringify(v)).digest("hex");
      if (hash(restored) !== hash(snapshot)) throw Error("Restore mismatch");
      backupRestored = true;
    }
    const cert = new X509Certificate(
      await readFile(".local/secure-mongo/server.crt"),
    );
    if (Date.parse(cert.validTo) < Date.now())
      throw Error("Certificate expired");
    console.log(
      JSON.stringify({
        authenticated: true,
        tlsCertificateVerified: true,
        anonymousReadsBlocked: true,
        appAdminAccessBlocked: true,
        migrationBackupRestoreVerified: backupRestored,
        certificateExpires: cert.validTo,
        productionSnapshotModified: false,
      }),
    );
  } finally {
    try {
      await client.db().collection(collection).drop();
    } catch (e) {
      if (e.code !== 26) throw e;
    } finally {
      await client.close();
    }
  }
}
try {
  await verify();
} catch (error) {
  console.error({ type: error.name, code: error.code });
  console.error(
    "Database verification failed; no credentials printed. Inspect local configuration and permissions.",
  );
  process.exitCode = 1;
}
