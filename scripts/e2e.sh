#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-only
#
# End-to-end run against the real stack, from a clean slate every time:
#   1. the web build copied into the API build, with its compressed copies
#      (same layout as the image)
#   2. migrations on a throwaway SQLite file, and an invented family imported
#      with the same commands an owner uses, with patterns as portraits
#   3. Playwright, whose webServers start the API on a free port, and the web
#      development server on another: /__kit exists in development only
# Prefer `npm run e2e` from the repo root: turbo builds everything first.
# Extra arguments go to Playwright after turbo's own `--`:
# `npm run e2e -- -- --project=mobile-chromium`.
#
# E2E_PORT fixes the port; otherwise the first free one from 3334 is used.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

API_BUILD="$ROOT/apps/api/build"
WEB_DIST="$ROOT/apps/web/dist/web/browser"

if [[ ! -f "$API_BUILD/bin/server.js" || ! -f "$WEB_DIST/index.html" ]]; then
  echo "e2e: builds not found. Run 'npm run e2e' from the repo root (it builds first)." >&2
  exit 1
fi

# First port from $1 nobody listens on.
free_port() {
  node -e '
    const { createServer } = require("node:net")
    const attempt = (port) => {
      const server = createServer()
      server.once("error", () => (port < 3600 ? attempt(port + 1) : process.exit(1)))
      server.listen(port, "127.0.0.1", () => server.close(() => console.log(port)))
    }
    attempt(Number(process.argv[1]))
  ' "$1"
}

RUN_DIR="$(mktemp -d "${TMPDIR:-/tmp}/monkiroots-e2e.XXXXXX")"
trap 'rm -rf "$RUN_DIR"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

rm -rf "$API_BUILD/public"
mkdir -p "$API_BUILD/public"
cp -R "$WEB_DIST/." "$API_BUILD/public/"
(cd "$API_BUILD" && node ace static:compress)
node -p "require('./package.json').version" >"$API_BUILD/.app-version"

set -a
# shellcheck source=e2e/e2e.env disable=SC1091
source e2e/e2e.env
set +a
PORT="${E2E_PORT:-$(free_port 3334)}"
export PORT
export APP_URL="http://127.0.0.1:$PORT"
KIT_PORT="$(free_port "$((PORT + 1))")"
export KIT_PORT
export DB_PATH="$RUN_DIR/monki-roots.sqlite"

echo "e2e: migrating a throwaway database"
(cd "$API_BUILD" && node ace migration:run --force)

echo "e2e: importing two invented families"
root_person_id="$(node e2e/write-tree-document.mjs "$RUN_DIR/family.json")"
(
  cd "$API_BUILD"
  node ace tree:create "$E2E_TREE_SLUG" --name="$E2E_TREE_NAME" --root="$root_person_id"
  node ace tree:import "$E2E_TREE_SLUG" "$RUN_DIR/family.json"
  node ace tree:policy "$E2E_TREE_SLUG" --assistants=allowed
)
echo "e2e: loading patterns in place of portraits"
node e2e/write-portrait-pack.mjs "$RUN_DIR/family.json" "$RUN_DIR/portraits.tar"
(cd "$API_BUILD" && node ace tree:portraits "$E2E_TREE_SLUG" "$RUN_DIR/portraits.tar")
echo "e2e: correcting one place"
node e2e/write-place-corrections.mjs "$RUN_DIR/corrections.json"
(cd "$API_BUILD" && node ace tree:places "$E2E_TREE_SLUG" "$RUN_DIR/corrections.json")
braces_root_id="$(node e2e/write-braces-document.mjs "$RUN_DIR/braces.json")"
(
  cd "$API_BUILD"
  node ace tree:create "$E2E_BRACES_SLUG" --name="{{name}}" --root="$braces_root_id"
  node ace tree:import "$E2E_BRACES_SLUG" "$RUN_DIR/braces.json"
)
echo "e2e: importing the family twice more for each project: its inbox and its first visits"
for project in mobile-chromium desktop-chromium mobile-webkit; do
  for slug in "$E2E_INBOX_SLUG-$project" "$E2E_ENTRY_SLUG-$project"; do
    (
      cd "$API_BUILD"
      node ace tree:create "$slug" --name="$E2E_TREE_NAME" --root="$root_person_id"
      node ace tree:import "$slug" "$RUN_DIR/family.json"
    )
  done
done

echo "e2e: running Playwright on port $PORT"
(cd e2e && npx --no-install playwright test "$@")
