#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-only
#
# The strong no-network check: runs the whole test suite (`turbo run test`)
# in a container on a Docker network created with `--internal`, so there is
# no route to the internet, and with no .env file or secret inside. The
# in-process guard (scripts/test/no-network.mjs) still runs.
#
# - Linux (cloud VM, CI): the host checkout and its node_modules, bind
#   mounted. Needs an installed node_modules.
# - Elsewhere (macOS): node_modules holds binaries of another system, so the
#   Dockerfile's `deps` stage provides Linux ones and the sources are copied
#   on top of it inside the container.
#
# Usage: bash scripts/test-offline.sh
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

network="monki-roots-offline-$$"
trap 'docker network rm "$network" >/dev/null 2>&1 || true' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Proves there is no route out before the suite runs.
# shellcheck disable=SC2016
no_route='node -e "fetch(\"https://registry.npmjs.org/\", { signal: AbortSignal.timeout(5000) }).then(() => { console.error(\"test-offline: the internet is reachable\"); process.exit(1) }, () => console.log(\"test-offline: no route to the internet\"))"'
suite='npx --no-install turbo run test --force'

if [[ "$(uname -s)" == 'Linux' ]]; then
  if [[ ! -d node_modules ]]; then
    echo 'test-offline: no node_modules; run npm ci --ignore-scripts and npm rebuild --strict-allow-scripts first' >&2
    exit 2
  fi
  image="node:$(tr -d 'v[:space:]' <.nvmrc)-slim"
  # Same uid as the host, so files written to the checkout stay the caller's.
  source_args=(--user "$(id -u):$(id -g)" -v "$PWD:/app")
  prepare='true'
  # An empty file hides the developer's own settings.
  if [[ -f apps/api/.env ]]; then
    source_args+=(-v /dev/null:/app/apps/api/.env:ro)
  fi
else
  image='monki-roots-offline-deps:local'
  docker build --quiet --target deps -t "$image" . >/dev/null
  source_args=(-v "$PWD:/src:ro")
  prepare='tar -C /src --exclude=node_modules --exclude=./.git --exclude=./docs/internal --exclude=dist --exclude=build --exclude=tmp --exclude=.turbo --exclude=.angular --exclude=.env -cf - . | tar -C /app -xf -'
fi

docker network create --internal "$network" >/dev/null
echo "test-offline: suite in ${image} on the internal network ${network}"

status=0
docker run --rm --network "$network" "${source_args[@]}" -w /app \
  -e HOME=/tmp \
  -e CI=true \
  -e TZ=UTC \
  -e TURBO_TELEMETRY_DISABLED=1 \
  -e TURBO_NO_UPDATE_NOTIFIER=1 \
  -e NG_CLI_ANALYTICS=false \
  "$image" bash -c "set -eo pipefail; $prepare; $no_route; $suite" || status=$?

if [[ $status -ne 0 ]]; then
  echo "test-offline: failed (exit ${status})" >&2
  exit "$status"
fi
echo 'test-offline: suite green with no route to the internet'
