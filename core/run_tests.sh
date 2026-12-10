#!/usr/bin/env bash

set -euo pipefail
cd "$(dirname "$0")"

if ! command -v yarn >/dev/null 2>&1; then
  corepack enable
fi

yarn install --immutable
yarn typecheck
yarn build
yarn test
