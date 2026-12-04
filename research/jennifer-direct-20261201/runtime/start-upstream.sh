#!/bin/sh
set -eu

repository=https://github.com/jennifersoft/jennifer-ai-showcase
revision=8392bd99256eaf043a1e15a44cdf817c473033e8
cache_dir=${JENNIFER_COMPARISON_CACHE:-"$HOME/Library/Caches/devday-presentation-kit/jennifer-direct-20261201"}
checkout=$cache_dir/upstream

if [ ! -e "$checkout" ]; then
  mkdir -p "$cache_dir"
  git clone --no-checkout "$repository" "$checkout"
  git -C "$checkout" checkout --detach "$revision"
fi

cd "$checkout"
if [ "$(git remote get-url origin)" != "$repository" ] ||
   [ "$(git rev-parse HEAD)" != "$revision" ] ||
   [ -n "$(git status --porcelain=v1 --untracked-files=all)" ]; then
  printf '%s\n' "The upstream checkout at $checkout must be clean at $revision." >&2
  exit 1
fi

if [ ! -x node_modules/.bin/next ]; then
  npm ci
fi

# Next may exit once to report an advisory. Rerun this script if it asks to retry.
NEXT_TELEMETRY_DISABLED=1 exec npm run dev -- --hostname 127.0.0.1 --port 4333
