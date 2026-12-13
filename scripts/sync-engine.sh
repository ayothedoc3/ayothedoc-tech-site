#!/usr/bin/env bash
# Rebuild ./engine from the upstream engine repo. Usage: scripts/sync-engine.sh [git-ref]
set -euo pipefail
REF="${1:-main}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"
git clone --quiet https://github.com/ayothedoc3/ayothedoc-deidentify.git "$TMP/src"
git -C "$TMP/src" checkout --quiet "$REF"
(cd "$TMP/src" && npm ci --silent && npm run build --silent)
rm -rf "$HERE/engine" && mkdir "$HERE/engine"
for f in "$TMP"/src/dist/*.js; do
  b="$(basename "$f")"; [ "$b" = cli.js ] && continue
  sed '/sourceMappingURL/d' "$f" > "$HERE/engine/$b"
done
git -C "$TMP/src" rev-parse HEAD > "$HERE/engine/UPSTREAM_COMMIT"
echo "Synced engine at $(cat "$HERE/engine/UPSTREAM_COMMIT")"
rm -rf "$TMP"
