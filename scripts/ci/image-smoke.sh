#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-only
#
# Runs a built image the way production does (non-root, named volume on
# /data) and checks /api/health, /, a script, their headers, the door of the
# assistants and the HEALTHCHECK.
# Removes its container and volume.
#
# Usage: bash scripts/ci/image-smoke.sh <image> [max size in MB]
set -euo pipefail

image="${1:?usage: image-smoke.sh <image> [max MB]}"
max_mb="${2:-450}"
name="monki-roots-smoke-$$"

cleanup() {
  docker rm -f "$name" >/dev/null 2>&1 || true
  docker volume rm "$name" >/dev/null 2>&1 || true
}
trap cleanup EXIT
fail() {
  echo "image-smoke: $1" >&2
  docker logs --tail 50 "$name" >&2 || true
  exit 1
}

# The values of apps/api/app/domain/protective_headers.ts and of its spec.
csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"

# header <answer> <name>: its values in an answer that starts with the headers.
header() {
  tr -d '\r' <<<"$1" | sed '/^$/q' | awk -v name="$2" \
    'tolower(substr($0, 1, length(name) + 1)) == name ":" { sub(/^[^:]*: */, ""); print }'
}
# expect_header <where> <answer> <name> <value>: exactly once, with that value.
expect_header() {
  local value
  value="$(header "$2" "$3")"
  [[ "$value" == "$4" ]] || fail "$1: $3 is '$value', expected '$4'"
}
expect_protected() {
  expect_header "$1" "$2" content-security-policy "$csp"
  expect_header "$1" "$2" x-content-type-options nosniff
  expect_header "$1" "$2" referrer-policy no-referrer
  expect_header "$1" "$2" cross-origin-opener-policy same-origin
  expect_header "$1" "$2" cross-origin-resource-policy same-origin
  expect_header "$1" "$2" x-robots-tag 'noindex, nofollow'
}

docker run -d --name "$name" -v "$name:/data" -p 127.0.0.1::3333 \
  -e APP_KEY="$(openssl rand -base64 32)" \
  -e MCP_ENABLED=true -e APP_URL=https://trees.example.com "$image" >/dev/null

state=''
for _ in $(seq 1 60); do
  state="$(docker inspect --format '{{.State.Status}} {{.State.Health.Status}}' "$name")"
  [[ "$state" == 'running starting' ]] || break
  sleep 1
done
[[ "$state" == 'running healthy' ]] || fail "container is '$state'"

base="http://$(docker port "$name" 3333/tcp | head -n 1)"
health="$(curl -fsS "$base/api/health")" || fail 'GET /api/health failed'
echo "GET /api/health -> $health"
grep -qE '^\{"status":"ok","version":"[0-9]+\.[0-9]+\.[0-9]+[^"]*","sha":"[^"]+"\}$' <<<"$health" ||
  fail 'unexpected health body'
expect_protected '/api/health' "$(curl -fsS -D - -o /dev/null "$base/api/health")"

shell="$(curl -fsS -D - "$base/")" || fail 'GET / failed'
grep -q '<app-root' <<<"$shell" || fail 'GET / is not the web app'
grep -qi '^cache-control: no-cache' <<<"$shell" || fail 'the shell may be cached'
expect_protected '/' "$shell"
grep -oiE '<script[^>]*>' <<<"$shell" | grep -qv ' src=' && fail 'the shell has an inline script'
echo 'GET / -> web app shell, no-cache, noindex, policy without inline scripts'

script="$(grep -oE 'src="main-[^"]+\.js"' <<<"$shell" | cut -d '"' -f 2)"
[[ -n "$script" ]] || fail 'the shell names no main script'
for encoding in br gzip identity; do
  answer="$(curl -fsS -D - -o /dev/null -H "Accept-Encoding: $encoding" "$base/$script")" ||
    fail "GET /$script failed"
  expect_protected "/$script" "$answer"
  expect_header "/$script" "$answer" vary 'Accept-Encoding'
  expect_header "/$script" "$answer" cache-control 'public, max-age=31536000, immutable'
  expect_header "/$script" "$answer" content-encoding "${encoding/identity/}"
  echo "GET /$script as $encoding -> $(header "$answer" content-length) bytes"
done

# The MCP SDK is loaded only for these: missing from the image, they answer 500.
for document in oauth-protected-resource/mcp oauth-authorization-server; do
  answer="$(curl -fsS "$base/.well-known/$document")" || fail "GET /.well-known/$document failed"
  grep -q 'https://trees.example.com' <<<"$answer" || fail "/.well-known/$document names no address"
done
door="$(curl -sS -D - -X POST -H 'Content-Type: application/json' -d '{}' "$base/mcp")" ||
  fail 'POST /mcp failed'
head -n 1 <<<"$door" | grep -q ' 401' || fail "POST /mcp is not 401: $(head -n 1 <<<"$door")"
header "$door" www-authenticate |
  grep -q '^Bearer .*resource_metadata="https://trees.example.com/.well-known/oauth-protected-resource/mcp"' ||
  fail 'POST /mcp does not say where to get a token'
echo 'POST /mcp -> 401 with the address of its metadata'

docker exec "$name" test -f /data/monki-roots.sqlite || fail 'no database on the volume'
[[ "$(docker exec "$name" id -un)" == 'node' ]] || fail 'not running as node'

mb=$(($(docker image inspect --format '{{.Size}}' "$image") / 1024 / 1024))
echo "image size: ${mb} MB (limit ${max_mb} MB)"
((mb < max_mb)) || fail 'image too large'
