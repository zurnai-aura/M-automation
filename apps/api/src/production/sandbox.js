import { spawn } from "node:child_process";
import { realpath, mkdir, writeFile } from "node:fs/promises";
import { platform } from "node:os";
import path from "node:path";
import { HttpError } from "../middleware/errors.js";
const quote = (value) => JSON.stringify(value);
export function sandboxProfile(directory, nodeBinary) {
  // OS denies network, forking, execution of other binaries and home/volume reads.
  // Node's permission model further limits JS filesystem access to this directory.
  const ancestors = [];
  for (let p = path.dirname(directory); p !== "/"; p = path.dirname(p))
    ancestors.push(`(literal ${quote(p)})`);
  return `(version 1)(allow default)(deny network*)(deny process-fork)(deny process-exec (require-not (literal ${quote(nodeBinary)})))(deny file-read* (require-all (require-any (subpath "/Users") (subpath "/Volumes")) (require-not (subpath ${quote(directory)}))))(allow file-read-metadata ${ancestors.join(" ")})(deny file-write* (require-not (subpath ${quote(directory)})))`;
}
export async function runRestricted(
  directory,
  action,
  { signal, timeoutMs = 15000 } = {},
) {
  if (platform() !== "darwin")
    throw new HttpError(
      503,
      "No approved OS sandbox on this host; execution is disabled",
    );
  const args = {
    build: ["build.mjs"],
    syntax: ["--check", "src/app.js"],
    test: ["--test", "--test-isolation=none", "site.test.mjs"],
    probe: ["isolation-probe.mjs"],
  }[action];
  if (!args) throw new HttpError(403, "Terminal command is not approved");
  const safeDirectory = await realpath(directory),
    node = await realpath(process.execPath);
  const argv = [
    "-p",
    sandboxProfile(safeDirectory, node),
    node,
    "--permission",
    `--allow-fs-read=${safeDirectory}`,
    `--allow-fs-write=${safeDirectory}`,
    ...args,
  ];
  return new Promise((resolve, reject) => {
    const start = Date.now(),
      child = spawn("/usr/bin/sandbox-exec", argv, {
        cwd: safeDirectory,
        env: {
          PATH: "/usr/bin:/bin",
          LANG: "en_US.UTF-8",
          TMPDIR: safeDirectory,
        },
        stdio: ["ignore", "pipe", "pipe"],
        signal,
      });
    let output = "",
      exceeded = false;
    const append = (chunk) => {
      output += chunk.toString();
      if (Buffer.byteLength(output) > 24000) {
        exceeded = true;
        child.kill("SIGKILL");
        output = output.slice(0, 20000);
      }
    };
    child.stdout.on("data", append);
    child.stderr.on("data", append);
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(
        new HttpError(
          502,
          error.name === "AbortError"
            ? "Production execution aborted"
            : "Restricted runner failed to start",
        ),
      );
    });
    child.once("exit", (code, termSignal) => {
      clearTimeout(timer);
      resolve({
        action,
        exitCode: code,
        signal: termSignal,
        passed: code === 0 && !exceeded,
        elapsedMs: Date.now() - start,
        output,
        outputTruncated: exceeded,
        network: "denied by OS",
        filesystem:
          "project-only JavaScript permissions; OS home/volume deny rules",
        arbitraryCodeAllowed: false,
      });
    });
  });
}
export async function verifyIsolation(directory, secretCanary) {
  if (path.basename(secretCanary) !== "forbidden-secret-canary")
    throw new HttpError(400, "Invalid probe canary path");
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await writeFile(secretCanary, "non-sensitive isolation canary", {
    mode: 0o600,
  });
  // Fixed probe code, never model supplied. Verify actual denial, not config flags.
  await writeFile(
    path.join(directory, "isolation-probe.mjs"),
    `import fs from 'node:fs'; import net from 'node:net'; import {spawnSync} from 'node:child_process';
const blocked=e=>['EPERM','EACCES','ERR_ACCESS_DENIED'].includes(e?.code);let denied=0;
try{fs.readFileSync(${JSON.stringify(secretCanary)})}catch(e){if(blocked(e))denied++}
try{fs.writeFileSync(${JSON.stringify(secretCanary + ".write-probe")},'forbidden')}catch(e){if(blocked(e))denied++}
try{const p=spawnSync('/bin/sh',['-c','exit 0']);if(blocked(p.error))denied++}catch(e){if(blocked(e))denied++}
await new Promise(resolve=>{const s=net.connect({host:'127.0.0.1',port:27018});const timer=setTimeout(()=>{s.destroy();resolve()},1500);s.on('error',e=>{clearTimeout(timer);if(blocked(e))denied++;resolve()});s.on('connect',()=>{clearTimeout(timer);s.destroy();resolve()})});
if(denied!==4)throw Error('Isolation checks failed: '+denied);console.log(JSON.stringify({secretReadDenied:true,outsideWriteDenied:true,childProcessDenied:true,networkDenied:true}));`,
  );
  const result = await runRestricted(directory, "probe");
  if (!result.passed || !result.output.includes('"networkDenied":true'))
    throw new HttpError(
      503,
      "OS isolation could not be verified; production stays blocked",
    );
  return result;
}
