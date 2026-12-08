import { spawn } from "node:child_process";
const children = [
  spawn(
    process.execPath,
    ["--watch", "--env-file-if-exists=.env", "apps/api/src/server.js"],
    { stdio: "inherit" },
  ),
  spawn(
    process.platform === "win32" ? "npm.cmd" : "npm",
    ["run", "dev", "--workspace", "apps/web"],
    { stdio: "inherit" },
  ),
];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill("SIGTERM");
  process.exitCode = code;
}
for (const child of children) {
  child.on("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on("exit", (code) => stop(code ?? 0));
}
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
