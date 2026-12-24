#!/usr/bin/env bash
# Runs the files for the NAS against a local registry, as the NAS does. Needs root, as there.
set -euo pipefail
cd "$(dirname "$0")/.."
name=orghanize-nas-test-$$
folder=$(mktemp -d)
export COMPOSE_PROJECT_NAME=$name STAGING_PORT=18081 PRODUCTION_PORT=18080 IMAGE=localhost:15000/orghanize
trap 'docker compose -f "$folder/compose.yaml" down --timeout 1 >/dev/null 2>&1
  docker rm -f "$name" >/dev/null 2>&1
  docker images -q "$IMAGE" | sort -u | xargs -r docker image rm -f >/dev/null 2>&1
  rm -rf "$folder"' EXIT

publish() { # <version> <tag>...
  local version=$1 tag; shift
  for tag in "$@"; do
    docker build --quiet --build-arg "VERSION=$version" -t "$IMAGE:$tag" apps/server >/dev/null
    docker push --quiet "$IMAGE:$tag" >/dev/null
  done
}
update() { sh "$folder/update.sh" >"$folder/log" 2>&1; }
request() { # <port> <path> [curl option]...
  local port=$1 path=$2; shift 2
  curl -sSfL --retry 20 --retry-all-errors --retry-delay 1 "$@" "http://127.0.0.1:$port$path"
}
expect() { # <description> <port> <version> <counter>
  local page; page=$(request "$2" /)
  if [[ $page == *"Version: $3<"* && $page == *"<output>$4</output>"* ]]; then echo "ok    $1"; return; fi
  printf 'FAIL  %s\n%s\n' "$1" "$page"; cat "$folder/log"; exit 1
}

cp deploy/nas/* "$folder"
docker run -d --name "$name" -p 127.0.0.1:15000:5000 registry:2 >/dev/null
sleep 1

publish one staging
if update; then echo "FAIL  a missing image is reported"; exit 1; fi
expect "staging starts although there is no release yet" 18081 one 0
request 18081 /count -d '' >/dev/null

publish one production v0.0.1
update
expect "a release starts production with its own data" 18080 one 0
request 18080 /count -d '' >/dev/null

publish two staging
update
expect "a merge updates staging and keeps its data" 18081 two 1
expect "a merge does not change production" 18080 one 1

publish two production v0.0.2
update
expect "a release updates production and keeps its data" 18080 two 1

echo PRODUCTION_TAG=v0.0.1 >"$folder/.env"
update
expect "production can go back to an earlier release" 18080 one 1

sh "$folder/backup.sh"
request 18080 /count -d '' >/dev/null
expect "the counter changes after the backup" 18080 one 2
sh "$folder/restore.sh" production "$(date -u +%w)" >/dev/null 2>&1
expect "a backup can be restored" 18080 one 1
request 18080 /count -d '' >/dev/null
expect "restored data can be changed" 18080 one 2
