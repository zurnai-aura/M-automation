# RTK for this Codex project

Installed on 10 December 2026: **RTK OSS 1.3.0**, Apache-2.0 edition. This is a
development tool for reducing terminal output consumed by Codex. It does not
change the application, OpenRouter, prompts, models, approval policy or budgets.

The binary and its license live in ignored `.local/tools/rtk/`. The official
release archive was checked against its SHA-256 digest before extraction.
`scripts/install-rtk.mjs` pins the version and macOS arm64/x64 archive hashes for
reproducible, explicit reinstallation. It is not an npm dependency or install hook.

```sh
node scripts/install-rtk.mjs
sh scripts/rtk.sh --version
sh scripts/rtk.sh git status
sh scripts/rtk.sh test npm test
sh scripts/rtk.sh err npm run build
sh scripts/rtk.sh gain
```

The wrapper sets `RTK_DB_PATH` to this repository's `.local/rtk/history.db` and
forces `RTK_TELEMETRY_DISABLED=1`. Statistics and retained recovery output stay
outside Git. Do not pass secrets or environment dumps through RTK; stored output
may contain whatever the underlying command prints.

## Codex integration

The root `AGENTS.md` tells Codex to use the wrapper for supported noisy commands
and retain ordinary reads/diffs when exact details matter. This explicit route
works in this chat without a global binary, shell changes or automatic command
rewriting. No local/global Codex hook, approval bypass, API proxy or extra AI
service is installed. It can be used in the current chat; future chats in this
repository load the project guidance normally.

RTK also offers `rtk init --codex`, which creates a local command-rewrite hook.
That hook needs a compatible local Codex host and an executable on its PATH.
OpenAI documents that cloud-orchestrated sessions do not use local command hooks.
We therefore use the explicit project wrapper rather than claiming automatic
interception is active here. A later hook installation needs its own host/path
check; do not run the global initializer for this project-only setup.

## Preserve quality and measure honestly

RTK filters output; it is not guaranteed lossless. If a failure is unclear,
rerun the specific command normally and inspect the original output. No check
is skipped because its output is shortened. The verification included a passing
test run and an intentional failing command to check nonzero exit preservation.

`gain` reports approximate savings on terminal output processed by RTK. These
are not the exact Codex token counter, total conversation cost or an assurance
of unchanged model quality. Compare complete tasks, including extra debugging,
before claiming a percentage reduction in Codex usage.

To stop using RTK, run ordinary commands and remove the RTK guidance from
`AGENTS.md`. The ignored `.local/tools/rtk/` installation and `.local/rtk/` history
can then be removed if no longer needed. No global installation must be undone.

Sources: [official RTK repository](https://github.com/rtk-ai/rtk),
[Codex integration](https://github.com/rtk-ai/rtk/blob/v1.3.0/hooks/codex/README.md),
[OpenAI hook support](https://learn.chatgpt.com/docs/hooks).
