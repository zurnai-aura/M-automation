import { randomBytes, createCipheriv } from "node:crypto";
import { mkdir, readFile, writeFile, chmod, access } from "node:fs/promises";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import mongoose from "mongoose";

const root = fileURLToPath(new URL("../", import.meta.url));
const directory = path.join(root, ".local/secure-mongo");
const port = 27018,
  database = "income_hub_private";
const credentialsPath = path.join(directory, "credentials.json");
const ca = path.join(directory, "ca.pem");
const client = (uri, extra = {}) =>
  new mongoose.mongo.MongoClient(uri, {
    tls: true,
    tlsCAFile: ca,
    serverSelectionTimeoutMS: 4000,
    ...extra,
  });
const uri = (name, password, authSource) =>
  `mongodb://${encodeURIComponent(name)}:${encodeURIComponent(password)}@127.0.0.1:${port}/${database}?authSource=${authSource}&authMechanism=SCRAM-SHA-256&tls=true`;
async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}
async function secret(file, content) {
  await writeFile(file, content, { mode: 0o600 });
  await chmod(file, 0o600);
}
await mkdir(directory, { recursive: true, mode: 0o700 });
await chmod(directory, 0o700);
await mkdir(path.join(directory, "data"), { recursive: true, mode: 0o700 });
let credentials;
if (await exists(credentialsPath))
  credentials = JSON.parse(await readFile(credentialsPath, "utf8"));
else {
  credentials = {
    version: 1,
    port,
    database,
    owner: {
      name: "workspace_owner",
      password: randomBytes(36).toString("base64url"),
    },
    app: {
      name: "income_hub_app",
      password: randomBytes(36).toString("base64url"),
    },
    backupKey: randomBytes(32).toString("base64"),
  };
  await secret(credentialsPath, JSON.stringify(credentials));
}
if (!(await exists(ca))) {
  const openssl = (args) =>
    execFileSync("/usr/bin/openssl", args, { stdio: "ignore" });
  openssl([
    "req",
    "-x509",
    "-newkey",
    "rsa:3072",
    "-sha256",
    "-nodes",
    "-days",
    "365",
    "-keyout",
    path.join(directory, "ca.key"),
    "-out",
    ca,
    "-subj",
    "/CN=Income Hub Local CA",
  ]);
  openssl([
    "req",
    "-newkey",
    "rsa:3072",
    "-nodes",
    "-keyout",
    path.join(directory, "server.key"),
    "-out",
    path.join(directory, "server.csr"),
    "-subj",
    "/CN=localhost",
  ]);
  await secret(
    path.join(directory, "server.ext"),
    "subjectAltName=DNS:localhost,IP:127.0.0.1\nextendedKeyUsage=serverAuth\n",
  );
  openssl([
    "x509",
    "-req",
    "-in",
    path.join(directory, "server.csr"),
    "-CA",
    ca,
    "-CAkey",
    path.join(directory, "ca.key"),
    "-CAcreateserial",
    "-CAserial",
    path.join(directory, "ca.srl"),
    "-out",
    path.join(directory, "server.crt"),
    "-days",
    "365",
    "-sha256",
    "-extfile",
    path.join(directory, "server.ext"),
  ]);
  await secret(
    path.join(directory, "server.pem"),
    Buffer.concat([
      await readFile(path.join(directory, "server.key")),
      await readFile(path.join(directory, "server.crt")),
    ]),
  );
  for (const name of [
    "ca.key",
    "server.key",
    "server.csr",
    "server.crt",
    "ca.pem",
  ])
    await chmod(path.join(directory, name), 0o600);
}
const configPath = path.join(directory, "mongod.json");
await secret(
  configPath,
  JSON.stringify(
    {
      storage: { dbPath: path.join(directory, "data") },
      net: {
        port,
        bindIp: "127.0.0.1",
        unixDomainSocket: { enabled: false },
        tls: {
          mode: "requireTLS",
          certificateKeyFile: path.join(directory, "server.pem"),
          CAFile: ca,
          allowConnectionsWithoutCertificates: true,
        },
      },
      security: { authorization: "enabled" },
      systemLog: {
        destination: "file",
        path: path.join(directory, "mongod.log"),
        logAppend: true,
      },
      processManagement: { pidFilePath: path.join(directory, "mongod.pid") },
    },
    null,
    2,
  ),
);
let probe = client(`mongodb://127.0.0.1:${port}/admin`),
  reachable = false;
try {
  await probe.connect();
  await probe.db("admin").command({ ping: 1 });
  reachable = true;
} catch {
} finally {
  await probe.close();
}
if (!reachable) {
  const process = spawn("/opt/homebrew/bin/mongod", ["--config", configPath], {
    detached: true,
    stdio: "ignore",
    env: { PATH: "/opt/homebrew/bin:/usr/bin:/bin" },
  });
  process.unref();
  for (let attempt = 0; attempt < 20; attempt++) {
    probe = client(`mongodb://127.0.0.1:${port}/admin`);
    try {
      await probe.connect();
      await probe.db("admin").command({ ping: 1 });
      reachable = true;
      break;
    } catch {
    } finally {
      await probe.close();
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  if (!reachable)
    throw new Error(
      "Secure MongoDB did not start. Inspect the private mongod.log; credentials are not logged.",
    );
}
const ownerUri = uri(
  credentials.owner.name,
  credentials.owner.password,
  "admin",
);
let owner = client(ownerUri);
try {
  await owner.connect();
  await owner.db("admin").command({ connectionStatus: 1 });
} catch {
  await owner.close();
  const bootstrap = client(`mongodb://127.0.0.1:${port}/admin`);
  try {
    await bootstrap.connect();
    await bootstrap
      .db("admin")
      .command({
        createUser: credentials.owner.name,
        pwd: credentials.owner.password,
        roles: [{ role: "root", db: "admin" }],
        mechanisms: ["SCRAM-SHA-256"],
      });
  } finally {
    await bootstrap.close();
  }
  owner = client(ownerUri);
  await owner.connect();
}
try {
  const info = await owner
    .db(database)
    .command({ usersInfo: credentials.app.name });
  if (!info.users.length)
    await owner
      .db(database)
      .command({
        createUser: credentials.app.name,
        pwd: credentials.app.password,
        roles: [{ role: "readWrite", db: database }],
        mechanisms: ["SCRAM-SHA-256"],
      });
  const target = owner.db(database).collection("workspacesnapshots");
  if (!(await target.findOne({ _id: "demo-workspace" }))) {
    const source = new mongoose.mongo.MongoClient(
      "mongodb://127.0.0.1:27017/income_hub_customer_acquisition",
      { serverSelectionTimeoutMS: 3000 },
    );
    try {
      await source.connect();
      const snapshot = await source
        .db()
        .collection("workspacesnapshots")
        .findOne({ _id: "demo-workspace" });
      if (snapshot) {
        const iv = randomBytes(12),
          cipher = createCipheriv(
            "aes-256-gcm",
            Buffer.from(credentials.backupKey, "base64"),
            iv,
          );
        const encrypted = Buffer.concat([
          cipher.update(JSON.stringify(snapshot)),
          cipher.final(),
        ]);
        await secret(
          path.join(directory, "migration-backup.enc.json"),
          JSON.stringify({
            version: 1,
            algorithm: "aes-256-gcm",
            iv: iv.toString("base64"),
            tag: cipher.getAuthTag().toString("base64"),
            ciphertext: encrypted.toString("base64"),
          }),
        );
        await target.insertOne(snapshot);
      }
    } catch (error) {
      if (error.name !== "MongoServerSelectionError") throw error;
      console.log(
        "Optional legacy source unavailable; secure database starts empty.",
      );
    } finally {
      await source.close();
    }
  }
} finally {
  await owner.close();
}
const appUri = uri(credentials.app.name, credentials.app.password, database);
const app = client(appUri);
let leads = 0;
try {
  await app.connect();
  const auth = await app.db().command({ connectionStatus: 1 });
  if (auth.authInfo.authenticatedUsers.length !== 1)
    throw new Error("Application authentication not active");
  try {
    await app.db("admin").command({ usersInfo: 1 });
    throw new Error("Application role is too broad");
  } catch (error) {
    if (error.code !== 13) throw error;
  }
  const snapshot = await app
    .db()
    .collection("workspacesnapshots")
    .findOne({ _id: "demo-workspace" });
  leads = snapshot?.state?.acquisition?.leads?.length || 0;
} finally {
  await app.close();
}
const anonymous = client(`mongodb://127.0.0.1:${port}/${database}`);
try {
  await anonymous.connect();
  try {
    await anonymous.db().collection("workspacesnapshots").findOne({});
    throw new Error("Anonymous access is not blocked");
  } catch (error) {
    if (error.code !== 13) throw error;
  }
} finally {
  await anonymous.close();
}
const envPath = path.join(root, ".env");
let env = (await exists(envPath)) ? await readFile(envPath, "utf8") : "";
for (const [key, value] of Object.entries({
  STORAGE: "mongodb",
  MONGODB_URI: appUri,
  MONGODB_TLS_CA_FILE: ca,
  MONGODB_REQUIRE_AUTH: "true",
})) {
  const expression = new RegExp(`^${key}=.*$`, "m");
  env = expression.test(env)
    ? env.replace(expression, `${key}=${value}`)
    : `${env.trimEnd()}\n${key}=${value}\n`;
}
await secret(envPath, env);
await secret(
  path.join(directory, "verification.json"),
  JSON.stringify(
    {
      verifiedAt: new Date().toISOString(),
      port,
      database,
      tlsRequired: true,
      authenticated: true,
      anonymousReadBlocked: true,
      appAdminAccessBlocked: true,
      appRole: "readWrite on one database",
      migratedLeadCount: leads,
      legacyInstanceModified: false,
    },
    null,
    2,
  ),
);
console.log(
  JSON.stringify({
    secureDatabaseReady: true,
    port,
    tlsRequired: true,
    authenticated: true,
    anonymousReadBlocked: true,
    appAdminAccessBlocked: true,
    migratedLeadCount: leads,
    envUpdatedWithoutPrintingSecrets: true,
    legacyInstanceModified: false,
  }),
);
