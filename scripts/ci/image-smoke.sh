#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-only
#
# Runs a built image the way production does (non-root, named volume on
# /data) and checks /api/health, / and the HEALTHCHECK.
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

docker run -d --name "$name" -v "$name:/data" -p 127.0.0.1::3333 \
  -e APP_KEY="$(openssl rand -base64 32)" "$image" >/dev/null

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

shell="$(curl -fsS -D - "$base/")" || fail 'GET / failed'
grep -q '<app-root' <<<"$shell" || fail 'GET / is not the web app'
grep -qi '^cache-control: no-cache' <<<"$shell" || fail 'the shell may be cached'
grep -qi '^x-robots-tag: noindex, nofollow' <<<"$shell" || fail 'the shell may be indexed'
grep -qi "^content-security-policy: default-src 'self'; script-src 'self';" <<<"$shell" ||
  fail 'the shell has no content security policy'
grep -oiE '<script[^>]*>' <<<"$shell" | grep -qv ' src=' && fail 'the shell has an inline script'
echo 'GET / -> web app shell, no-cache, noindex, policy without inline scripts'

docker exec "$name" test -f /data/monki-roots.sqlite || fail 'no database on the volume'
[[ "$(docker exec "$name" id -un)" == 'node' ]] || fail 'not running as node'

mb=$(($(docker image inspect --format '{{.Size}}' "$image") / 1024 / 1024))
echo "image size: ${mb} MB (limit ${max_mb} MB)"
((mb < max_mb)) || fail 'image too large'
