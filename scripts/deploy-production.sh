#!/usr/bin/env bash

set -euo pipefail

source "$(dirname "$0")/vercel-common.sh"

setup_vercel_state
require_vercel

vercel deploy --prod --force
