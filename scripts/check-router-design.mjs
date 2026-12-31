import { examples } from "./design-examples.mjs";
import { freeBrief } from "../apps/api/src/production/design/free.js";
import { inspectWebsite } from "../apps/api/src/production/browser-qa.js";
import { copyFile, readFile, access } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import path from "node:path";
import { once } from "node:events";
const run = process.argv[2];
if (!/^\d{13}$/.test(run)) throw Error("Expected numeric run ID");
const base = path.resolve("apps/api/src/production");
for (const [image, input] of examples) {
  const dir = path.resolve(".local/router-design", run, input.name);
  try {
    await access(dir + "/src/style.css");
  } catch {
    console.log(input.name, "incomplete");
    process.exitCode = 1;
    continue;
  }
  await copyFile(base + "/restaurant/app.js", dir + "/src/app.js");
  if (image !== "none")
    await copyFile(base + "/design/" + image + ".jpg", dir + "/src/cover.jpg");
  execFileSync(process.execPath, [base + "/custom-runtime/build.mjs"], {
    cwd: dir,
    env: {},
  });
  const types = {
    "/index.html": "text/html; charset=utf-8",
    "/cover.jpg": "image/jpeg",
    "/style.css": "text/css",
    "/app.js": "text/javascript",
  };
  const server = createServer(async (req, res) => {
    try {
      if (!Object.hasOwn(types, req.url)) throw Error();
      const data = await readFile(dir + "/dist" + req.url);
      res.writeHead(200, {
        "Content-Type": types[req.url],
        "Content-Security-Policy":
          "default-src 'self'; connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'",
      });
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const qa = await inspectWebsite(
      "http://127.0.0.1:" + server.address().port + "/index.html",
      dir,
      freeBrief(input, image),
    );
    console.log(
      input.name,
      qa.passed,
      qa.failures.map((f) => f.name),
    );
    if (!qa.passed) process.exitCode = 1;
  } finally {
    server.close();
  }
}
