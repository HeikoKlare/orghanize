#!/usr/bin/env bash
# Builds the server's image and checks what only the real container can show.
set -euo pipefail
cd "$(dirname "$0")/.."
name=orghanize-test-$$
trap 'docker rm -f "$name" >/dev/null 2>&1; docker volume rm "$name" >/dev/null 2>&1; docker image rm -f "$name:one" "$name:two" >/dev/null 2>&1' EXIT

fail() { echo "FAIL  $1"; docker logs "$name" 2>&1 || true; exit 1; }

start() { # <version>
  docker build --quiet --build-arg "VERSION=$1" -t "$name:$1" apps/server >/dev/null
  docker run -d --name "$name" --read-only --health-interval 1s -v "$name:/data" -e ENVIRONMENT=test "$name:$1" >/dev/null
  for _ in {1..60}; do
    [[ $(docker inspect -f '{{.State.Health.Status}}' "$name") == healthy ]] && return
    sleep 0.5
  done
  fail "version $1 does not become healthy"
}

request() { # <method> <path>
  docker exec "$name" node -e \
    'fetch("http://127.0.0.1:8080" + process.argv[2], { method: process.argv[1] }).then((r) => r.text()).then(console.log)' "$@"
}

start one
request POST /count | grep -q 'Version: one' || fail "the page shows the version"
[[ $(docker exec "$name" id -u) != 0 ]] || fail "the server does not run as root"
docker stop "$name" >/dev/null
[[ $(docker inspect -f '{{.State.ExitCode}}' "$name") == 0 ]] || fail "the container stops cleanly"
docker rm "$name" >/dev/null
echo "ok    runs without root, shows its version and stops cleanly"

start two
page=$(request GET /)
grep -q 'Version: two' <<<"$page" || fail "an update shows the new version"
grep -q '<output>1</output>' <<<"$page" || fail "the counter survives an update"
echo "ok    the counter survives an update"
docker rm -f "$name" >/dev/null

start one
page=$(request GET /)
grep -q 'Version: one' <<<"$page" || fail "going back shows the old version"
grep -q '<output>1</output>' <<<"$page" || fail "the counter survives going back"
echo "ok    the counter survives going back to the previous version"
