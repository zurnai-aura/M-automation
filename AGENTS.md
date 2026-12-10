# Project workflow

Use the project-local RTK wrapper for supported, noisy development commands:

- `sh scripts/rtk.sh git status`
- `sh scripts/rtk.sh git diff --stat`
- `sh scripts/rtk.sh test npm test`
- `sh scripts/rtk.sh err npm run build`
- `sh scripts/rtk.sh gain`

From a subdirectory, use the wrapper's absolute path. If RTK is unavailable,
continue with ordinary commands; do not install or update it automatically.
The explicit installer is `node scripts/install-rtk.mjs`.

Prefer targeted `rg` searches and relevant line ranges over entire files. Keep
tool output bounded and batch independent reads. Do not repeatedly rerun passing
checks unless a change or unresolved failure justifies it.

RTK output is compressed, not complete evidence. Preserve command exit codes,
inspect uncompressed failures when needed, and use ordinary file reads/diffs for
precise edits and final review. Never compress source evidence, legal conditions
or credentials. Do not run environment-dump commands or read `.env` via RTK.

Run only checks appropriate to the change. Keep API keys and private runtime data
outside Git. Use conventional commits. RTK configuration and metrics belong to
this project; do not change global hooks, permissions, model settings or shell
configuration to enable it.

Setup, recovery and measurement limits: [docs/rtk.md](docs/rtk.md).
