#!/usr/bin/env bash

set -euo pipefail

source "$(dirname "$0")/vercel-common.sh"

setup_vercel_state
require_vercel

vercel pull --yes --environment production
vercel build --prod
vercel deploy --prebuilt --prod
