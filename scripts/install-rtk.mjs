import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, copyFile, chmod, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Explicit developer-tool installation only; never runs during npm install/build.
const version = '1.3.0';
const releases = {
  'darwin-arm64': ['aarch64-apple-darwin', 'a6c8188d84e0f412418748febb2fe9ae819bf79974d7822384b072a7f9de10fc'],
  'darwin-x64': ['x86_64-apple-darwin', 'ba587b28643cdb883985b9546a8c919ca115f443c18d423549276f3211ae9fcb'],
};
const release = releases[`${process.platform}-${process.arch}`];
if (!release) throw new Error('This pinned installer supports macOS arm64/x64. Review an official OSS release for other systems.');
const root = fileURLToPath(new URL('../', import.meta.url));
const tools = path.join(root, '.local/tools');
await mkdir(tools, { recursive: true });
const temp = await mkdtemp(path.join(tools, 'rtk-install-'));
try {
  const [target, checksum] = release;
  const asset = `rtk-oss-${target}.tar.gz`;
  const url = `https://github.com/rtk-ai/rtk/releases/download/v${version}/${asset}`;
  const archive = path.join(temp, asset);
  execFileSync('curl', ['--fail', '--silent', '--show-error', '--location', '--proto', '=https', '--proto-redir', '=https', '--max-time', '60', '--output', archive, url], { stdio: 'inherit' });
  const digest = createHash('sha256').update(await readFile(archive)).digest('hex');
  if (digest !== checksum) throw new Error('RTK checksum mismatch; installation refused.');
  execFileSync('tar', ['-xzf', archive, '-C', temp, 'rtk', 'LICENSE']);
  const destination = path.join(tools, 'rtk');
  await mkdir(destination, { recursive: true });
  await copyFile(path.join(temp, 'rtk'), path.join(destination, 'rtk'));
  await chmod(path.join(destination, 'rtk'), 0o755);
  await copyFile(path.join(temp, 'LICENSE'), path.join(destination, 'LICENSE'));
  await writeFile(path.join(destination, 'installation.json'), JSON.stringify({ version, edition: 'oss', url, sha256: checksum }, null, 2) + '\n');
  console.log(`RTK OSS ${version} installed for this project. Use: sh scripts/rtk.sh git status`);
} finally {
  await rm(temp, { recursive: true, force: true });
}
