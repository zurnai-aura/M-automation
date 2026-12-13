import { spawn } from "node:child_process";
const env = {
  PATH: "/usr/bin:/bin:/opt/homebrew/bin",
  LANG: "en_US.UTF-8",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_CONFIG_GLOBAL: "/dev/null",
};
async function git(directory, args) {
  return new Promise((resolve, reject) => {
    let output = "";
    const child = spawn(
      "/usr/bin/git",
      ["-c", "core.hooksPath=/dev/null", ...args],
      { cwd: directory, env, stdio: ["ignore", "pipe", "pipe"] },
    );
    child.stdout.on("data", (c) => (output += c));
    child.stderr.on("data", (c) => (output += c));
    const timer = setTimeout(() => child.kill("SIGKILL"), 10000);
    child.once("error", reject);
    child.once("exit", (code) => {
      clearTimeout(timer);
      code === 0
        ? resolve(output.trim())
        : reject(new Error("Local Git checkpoint failed"));
    });
  });
}
export async function checkpoint(directory, revision, { custom = false } = {}) {
  await git(directory, ["init", "--initial-branch=main"]);
  if (custom)
    await git(directory, [
      "add",
      "--",
      "src",
      "build.mjs",
      "server.mjs",
      "brief.json",
      "package.json",
      "README.md",
    ]);
  else
    await git(directory, [
      "add",
      "--",
      "src",
      "runtime",
      "build.mjs",
      "schema.mjs",
      "server.mjs",
      "site.test.mjs",
      "brief.json",
      "package.json",
      "README.md",
      "project-plan.json",
    ]);
  await git(directory, [
    "-c",
    "user.name=Production Engine",
    "-c",
    "user.email=production@example.invalid",
    "commit",
    "-m",
    `feat: produce synthetic website revision ${revision}`,
  ]);
  return git(directory, ["rev-parse", "HEAD"]);
}
