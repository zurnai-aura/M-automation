#!/bin/sh
# Project-local RTK. Do not source .env or alter global Codex/shell settings.
set -eu
rtk_project_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
rtk_binary="$rtk_project_root/.local/tools/rtk/rtk"
if [ ! -x "$rtk_binary" ]; then
  printf '%s\n' 'Project RTK is missing. Run: node scripts/install-rtk.mjs' >&2
  exit 127
fi
mkdir -p "$rtk_project_root/.local/rtk"
export RTK_DB_PATH="$rtk_project_root/.local/rtk/history.db"
export RTK_TELEMETRY_DISABLED=1
export RTK_SUPPRESS_HOOK_WARNING=1
exec "$rtk_binary" "$@"
