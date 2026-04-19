#!/usr/bin/env bash

set -euo pipefail

source "$(dirname "$0")/vercel-common.sh"

setup_vercel_state
require_vercel

ENV_FILE="${1:-.env}"
ALLOWED_KEYS=(
  DATABASE_URL
  DIRECT_URL
  NEXTAUTH_URL
  NEXTAUTH_SECRET
  OPENAI_API_KEY
  OPENAI_MODEL
  USDA_API_KEY
  GOOGLE_CLIENT_ID
  GOOGLE_CLIENT_SECRET
)

if [[ ! -f "${ENV_FILE}" ]]; then
  echo "Env file '${ENV_FILE}' was not found."
  exit 1
fi

TARGET_ENVIRONMENTS=("${@:2}")
if [[ ${#TARGET_ENVIRONMENTS[@]} -eq 0 ]]; then
  TARGET_ENVIRONMENTS=("production" "development")
fi

while IFS='=' read -r raw_key raw_value <&3; do
  key="$(echo "${raw_key}" | xargs)"

  if [[ -z "${key}" ]] || [[ "${key}" == \#* ]]; then
    continue
  fi

  allowed=false
  for allowed_key in "${ALLOWED_KEYS[@]}"; do
    if [[ "${key}" == "${allowed_key}" ]]; then
      allowed=true
      break
    fi
  done

  if [[ "${allowed}" != true ]]; then
    continue
  fi

  value="${raw_value:-}"
  value="${value%\"}"
  value="${value#\"}"

  if [[ -z "${value}" ]]; then
    echo "Skipping ${key} because it has an empty value."
    continue
  fi

  for target in "${TARGET_ENVIRONMENTS[@]}"; do
    echo "Syncing ${key} -> ${target}"
    if [[ "${target}" == "preview" ]]; then
      if [[ ! -t 0 ]]; then
        echo "Skipping ${key} -> preview because this Vercel CLI requires an interactive branch-scope confirmation for preview env vars."
        continue
      fi

      printf '\n' | vercel env add "${key}" "${target}" --value "${value}" --yes --force >/dev/null
    else
      vercel env add "${key}" "${target}" --value "${value}" --yes --force >/dev/null
    fi
  done
done 3< "${ENV_FILE}"

echo "Vercel environment sync complete."
