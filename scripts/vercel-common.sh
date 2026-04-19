#!/usr/bin/env bash

set -euo pipefail

setup_vercel_state() {
  local state_root="${VERCEL_STATE_DIR:-$PWD/.vercel/state}"
  local home_root="${VERCEL_HOME_DIR:-$PWD/.vercel/home}"
  mkdir -p "${state_root}/config" "${state_root}/cache"
  mkdir -p "${home_root}"
  export HOME="${home_root}"
  export XDG_CONFIG_HOME="${state_root}/config"
  export XDG_CACHE_HOME="${state_root}/cache"
  export VERCEL_DISABLE_AUTO_UPDATE=1
  export VERCEL_DISABLE_TELEMETRY=1
}

require_vercel() {
  if ! command -v vercel >/dev/null 2>&1; then
    echo "Vercel CLI is not installed. Run 'npm install' first."
    exit 1
  fi
}
