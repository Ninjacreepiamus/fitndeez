#!/usr/bin/env bash

set -euo pipefail

source "$(dirname "$0")/vercel-common.sh"

setup_vercel_state
require_vercel

PROJECT_NAME="${VERCEL_PROJECT_NAME:-fitndeez}"

if [[ -n "${VERCEL_SCOPE:-}" ]]; then
  vercel link --yes --project "${PROJECT_NAME}" --scope "${VERCEL_SCOPE}"
else
  vercel link --yes --project "${PROJECT_NAME}"
fi
