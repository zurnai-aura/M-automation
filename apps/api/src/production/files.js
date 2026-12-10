import {
  mkdir,
  readFile,
  writeFile,
  copyFile,
  realpath,
  lstat,
} from "node:fs/promises";
import { randomUUID, createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { HttpError } from "../middleware/errors.js";
import { validateSite } from "./runtime/schema.mjs";
const root = fileURLToPath(new URL("../../../../", import.meta.url));
export const productionRoot = path.join(root, ".local/production/projects");
const runtime = fileURLToPath(new URL("./runtime/", import.meta.url));
export const idPattern = /^[a-f0-9-]{36}$/;
export function projectPath(id) {
  if (!idPattern.test(id)) throw new HttpError(400, "Invalid project ID");
  return path.join(productionRoot, id);
}
export async function makeWorkspace(id, brief, revision) {
  const project = projectPath(id),
    directory = path.join(project, `revision-${revision}`);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await mkdir(path.join(directory, "src"), { mode: 0o700 });
  await mkdir(path.join(directory, "runtime"), { mode: 0o700 });
  for (const [source, target] of [
    ["build.mjs", "build.mjs"],
    ["schema.mjs", "schema.mjs"],
    ["server.mjs", "server.mjs"],
    ["site.test.mjs", "site.test.mjs"],
    ["style.css", "runtime/style.css"],
    ["app.js", "runtime/app.js"],
    ["garden.svg", "runtime/garden.svg"],
  ])
    await copyFile(path.join(runtime, source), path.join(directory, target));
  await writeFile(
    path.join(directory, "brief.json"),
    JSON.stringify(brief, null, 2),
  );
  await writeFile(
    path.join(directory, "package.json"),
    JSON.stringify(
      {
        name: `synthetic-website-${id}`,
        private: true,
        version: "0.1.0",
        type: "module",
        scripts: {
          build: "node build.mjs",
          test: "node --test --test-isolation=none site.test.mjs",
          start: "node server.mjs",
        },
      },
      null,
      2,
    ),
  );
  await writeFile(
    path.join(directory, "README.md"),
    "# Synthetic website production experiment\n\nNo runtime dependencies. Requires Node >=22.12.\n\nRun `npm run build`, `npm test`, `npm start`; open http://127.0.0.1:4321.\n\nThe source of content is `src/site.json`; the approved renderer and assets are included. This is a genuine runnable static project, generated from a synthetic brief. It is not a real company, completed customer work, or an approved commercial delivery.\n\nContact validation and a local summary work; no email is sent or stored. Real company details, contact delivery integration, legal copy, content rights and owner approval remain necessary before commercial launch.\n",
  );
  return directory;
}
export async function writeModelFile(directory, args) {
  if (
    !args ||
    Object.keys(args).some((k) => !["path", "content"].includes(k)) ||
    args.path !== "src/site.json"
  )
    throw new HttpError(
      403,
      "Only the approved src/site.json file is writable; no shell/code/dependencies",
    );
  const encoded = JSON.stringify(args.content);
  if (!encoded || Buffer.byteLength(encoded) > 16000)
    throw new HttpError(400, "Site document exceeds production limit");
  validateSite(args.content);
  const src = path.join(directory, "src");
  if ((await lstat(src)).isSymbolicLink() || (await realpath(src)) !== src)
    throw new HttpError(403, "Symlink workspace rejected");
  const target = path.join(src, "site.json");
  try {
    if ((await lstat(target)).isSymbolicLink())
      throw new HttpError(403, "Symlink target rejected");
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  await writeFile(target, encoded, { mode: 0o600 });
  return {
    path: args.path,
    bytes: Buffer.byteLength(encoded),
    sha256: createHash("sha256").update(encoded).digest("hex"),
  };
}
export const deliveredFiles = [
  "package.json",
  "README.md",
  "brief.json",
  "build.mjs",
  "schema.mjs",
  "server.mjs",
  "site.test.mjs",
  "src/site.json",
  "runtime/app.js",
  "runtime/style.css",
  "runtime/garden.svg",
  "dist/index.html",
  "dist/diensten.html",
  "dist/contact.html",
  "dist/privacy.html",
  "dist/style.css",
  "dist/app.js",
  "dist/garden.svg",
];
export async function artifactManifest(directory) {
  const files = [];
  for (const name of deliveredFiles) {
    const data = await readFile(path.join(directory, name));
    files.push({
      path: name,
      bytes: data.byteLength,
      sha256: createHash("sha256").update(data).digest("hex"),
    });
  }
  return {
    files,
    hash: createHash("sha256").update(JSON.stringify(files)).digest("hex"),
  };
}
export async function savePlan(directory, brief) {
  const tasks = [
    "Validate the synthetic brief and owner limits",
    "Use an approved model tool call to write src/site.json",
    "Build four actual HTML pages and local assets",
    "Execute trusted functional/source checks in the OS-restricted runner",
    "Commit a local Git revision, expose a loopback preview, await owner review",
  ];
  await writeFile(
    path.join(directory, "project-plan.json"),
    JSON.stringify(
      {
        id: randomUUID(),
        requirements: brief,
        tasks,
        dependencies: [],
        deployment: "private loopback only",
        commercialLaunchApproved: false,
      },
      null,
      2,
    ),
  );
  return tasks;
}
