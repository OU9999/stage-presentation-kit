#!/usr/bin/env bash
set -euo pipefail

if [[ "$#" -ne 1 ]]; then
  echo 'Usage: serve.sh /path/to/isolated-jennifer-checkout' >&2
  exit 2
fi

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
checkout="$(cd "$1" && pwd)"
node "$script_dir/prepare.mjs" "$checkout"
cd "$checkout"
if [[ ! -x node_modules/.bin/next ]]; then
  npm ci --no-audit --no-fund
fi
exec npm run dev -- --hostname 127.0.0.1 --port 4334
