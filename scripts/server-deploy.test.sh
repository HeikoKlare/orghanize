#!/usr/bin/env bash
# Runs the files in deploy/server against a local registry. Needs root, as in real use, and the
# image from "npm run build:image".
set -euo pipefail
cd "$(dirname "$0")/.."
name=orghanize-deploy-test-$$
folder=$(mktemp -d)
export COMPOSE_PROJECT_NAME=$name STAGING_PORT=18081 PRODUCTION_PORT=18080 IMAGE=localhost:15000/orghanize
export HOST_NAMES=server.example GITHUB_USER='' GITHUB_TOKEN=''
trap 'docker compose -f "$folder/compose.yaml" down --timeout 1 >/dev/null 2>&1
  docker rm -fv "$name" >/dev/null 2>&1
  docker images -q "$IMAGE" | sort -u | xargs -r docker image rm -f >/dev/null 2>&1
  rm -rf "$folder"' EXIT

# The tested image with a file that tells the versions apart.
publish() { # <version> <tag>...
  local version=$1 tag; shift
  for tag in "$@"; do
    docker build --quiet -t "$IMAGE:$tag" - >/dev/null <<DOCKERFILE
FROM orghanize
USER root
RUN echo $version >../web/dist/version.txt
USER node
DOCKERFILE
    docker push --quiet "$IMAGE:$tag" >/dev/null
  done
}
digest() { # <tag>
  docker buildx imagetools inspect "$IMAGE:$1" --format '{{.Manifest.Digest}}'
}
release() { # <commit> <version>
  scripts/release-image.sh "$IMAGE" "$1" "$2" >"$folder/log" 2>&1
}
must_release() { release "$@" || { echo "FAIL  release $*"; cat "$folder/log"; exit 1; }; }
must_not_release() { # <description> <message> <commit> <version>
  local before after; before=$(digest production)
  if release "$3" "$4" || ! grep -q "$2" "$folder/log"; then echo "FAIL  $1"; cat "$folder/log"; exit 1; fi
  after=$(digest production)
  [[ $after == "$before" ]] || { echo "FAIL  $1, but production changed"; exit 1; }
  echo "ok    $1"
}
expect_installation() { # <description> <port> <JSON>
  local found; found=$(request "$2" /installation.json) || true
  if [[ $found == "$3" ]]; then echo "ok    $1"; return; fi
  printf 'FAIL  %s\n%s\n' "$1" "$found"; cat "$folder/log"; exit 1
}
run() { # <script> [argument]...
  local script=$1; shift
  sh "$folder/$script.sh" "$@" >"$folder/log" 2>&1
}
must() { run "$@" || { echo "FAIL  $*"; cat "$folder/log"; exit 1; }; }
must_fail() { # <description> <script> [argument]...
  local description=$1; shift
  if run "$@"; then echo "FAIL  $description"; cat "$folder/log"; exit 1; fi
  echo "ok    $description"
}
request() { # <port> <path> [curl option]...
  local port=$1 path=$2; shift 2
  curl -sSfL --retry 20 --retry-all-errors --retry-delay 1 "$@" "http://127.0.0.1:$port$path"
}
count() { # <port>
  request "$1" /count -d '' -H "Origin: http://127.0.0.1:$1" >/dev/null
}
expect() { # <description> <port> <version> <counter>
  local found; found="$(request "$2" /version.txt) $(request "$2" /count)" || true
  if [[ $found == "$3 $4" ]]; then echo "ok    $1"; return; fi
  printf 'FAIL  %s\n%s\n' "$1" "$found"; cat "$folder/log"; exit 1
}

cp deploy/server/* "$folder"
# Compose reads this file as well. It shortens the waiting and keeps the test away from GitHub.
cat >"$folder/compose.override.yaml" <<'YAML'
services:
  staging: &fast
    healthcheck: { interval: 1s, start_period: 20s, start_interval: 200ms }
    environment: { GITHUB_API_URL: 'http://127.0.0.1:12345' }
  production: *fast
YAML
docker run -d --name "$name" -p 127.0.0.1:15000:5000 registry:2 >/dev/null
sleep 1

publish one staging sha-1111111
must_fail "a missing image is reported" update
expect "staging starts although there is no release yet" 18081 one 0
count 18081

must_release 1111111aaaa v0.0.1
staged=$(digest sha-1111111)
[[ $(digest production) == "$staged" && $(digest v0.0.1) == "$staged" ]] ||
  { echo "FAIL  a release is the identical image"; exit 1; }
echo "ok    a release is the identical image"
must update
expect "a release starts production with its own data" 18080 one 0
expect_installation "production shows the version of the release" 18080 '{"environment":"production","release":"v0.0.1"}'
expect_installation "staging shows no release" 18081 '{"environment":"staging"}'

address=$(hostname -I | cut -d ' ' -f 1)
for port in 18081 18080; do
  curl -sSf --noproxy '*' "http://$address:$port" >/dev/null || { echo "FAIL  port $port is open to the home network"; exit 1; }
done
echo "ok    both can be reached from the home network"

for port in 18081 18080; do
  names=$(for host in server.example:8443 evil.example; do
    curl -s -o /dev/null -w '%{http_code} ' -H "Host: $host" "http://127.0.0.1:$port"
  done)
  [[ $names == "200 403 " ]] || { echo "FAIL  only configured host names work: $names"; exit 1; }
done
echo "ok    only configured host names work"

for service in staging production; do
  if docker compose -f "$folder/compose.yaml" logs "$service" 2>&1 | grep -q 'Loading the pull'; then
    echo "FAIL  without a token, $service asks GitHub"; exit 1
  fi
done
echo "ok    without a token, nobody asks GitHub"
printf 'GITHUB_USER=octocat\nGITHUB_TOKEN=secret-token\n' >"$folder/.env"
env -u GITHUB_USER -u GITHUB_TOKEN sh "$folder/update.sh" >"$folder/log" 2>&1 || { cat "$folder/log"; exit 1; }
for service in staging production; do
  for _ in {1..20}; do
    log=$(docker compose -f "$folder/compose.yaml" logs "$service" 2>&1)
    [[ $log == *'Loading the pull requests failed'* ]] && break
    sleep 0.5
  done
  [[ $log == *'Loading the pull requests failed'* && $log != *secret-token* ]] ||
    { echo "FAIL  $service uses the token from .env and does not log it: $log"; exit 1; }
done
echo "ok    both use the token from .env and do not log it"
expect "the app works although GitHub cannot be reached" 18081 one 1
rm "$folder/.env"

count 18080

publish two staging sha-2222222
must update
expect "a merge updates staging and keeps its data" 18081 two 1
expect "a merge does not change production" 18080 one 1

expect_installation "and not its version" 18080 '{"environment":"production","release":"v0.0.1"}'

must_not_release "a commit without a staging image cannot be released" \
  'no staging image of commit 3333333' 3333333aaaa v0.0.2
must_not_release "a tag that is no version cannot be released" 'not a version' 2222222aaaa staging
must update
expect "a failed release does not change production" 18080 one 1

if IMAGE=localhost:1/orghanize release 2222222aaaa v0.0.2 || ! grep -q 'could not be asked' "$folder/log"; then
  echo "FAIL  an unreachable registry is not taken for a missing image"; cat "$folder/log"; exit 1
fi
echo "ok    an unreachable registry is not taken for a missing image"

mkdir "$folder/no-push"
cat >"$folder/no-push/docker" <<SHIM
#!/bin/sh
case "\$*" in push*production-version) exit 1 ;; esac
exec $(command -v docker) "\$@"
SHIM
chmod +x "$folder/no-push/docker"
if PATH="$folder/no-push:$PATH" release 2222222aaaa v0.0.2 || ! grep -q 'Production gets v0.0.2, but' "$folder/log"; then
  echo "FAIL  a release without its version says that production changes"; cat "$folder/log"; exit 1
fi
echo "ok    a release without its version says that production changes"
must_release 2222222aaaa v0.0.2 # repeating it repairs that
must update
expect "a release updates production and keeps its data" 18080 two 1
expect_installation "and shows its version" 18080 '{"environment":"production","release":"v0.0.2"}'
count 18080

mkdir "$folder/no-version"
cat >"$folder/no-version/docker" <<SHIM
#!/bin/sh
case "\$*" in pull*production-version) exit 1 ;; esac
exec $(command -v docker) "\$@"
SHIM
chmod +x "$folder/no-version/docker"
PATH="$folder/no-version:$PATH" must_fail "a version that cannot be fetched is reported" update
expect_installation "and production keeps showing the last one" 18080 '{"environment":"production","release":"v0.0.2"}'

echo PRODUCTION_TAG=v0.0.1 >"$folder/.env"
must update
expect "production can go back to an earlier release and keeps what was entered since" 18080 one 2
expect_installation "and shows the version of that" 18080 '{"environment":"production","release":"v0.0.1"}'

must backup
today=$(date -u +%w)
count 18080
expect "the counter changes after the backup" 18080 one 3

mkdir "$folder/full-disk"
printf '#!/bin/sh\nexit 1\n' >"$folder/full-disk/cp"
chmod +x "$folder/full-disk/cp"
PATH="$folder/full-disk:$PATH" must_fail "a restore that cannot copy is reported" restore production "$today"
expect "and leaves the server running with its data" 18080 one 3
must_fail "a restore without a backup is reported" restore production 9

must restore production "$today"
expect "a backup can be restored" 18080 one 2
expect_installation "a restore keeps the version" 18080 '{"environment":"production","release":"v0.0.1"}'
count 18080
count 18080
expect "restored data can be changed" 18080 one 4
sleep 1 # the names of the replaced data contain the second
must restore production "$today"
replaced=("$folder"/before-restore-production-*.db)
values=$(for file in "${replaced[@]}"; do
  docker run --rm --user 0 -v "$file:/data/orghanize.db:ro" "$IMAGE:v0.0.1" node -p \
    'new (require("node:sqlite").DatabaseSync)("/data/orghanize.db", { readOnly: true }).prepare("SELECT value FROM counter").get().value' 2>/dev/null
done)
[[ $values == $'3\n4' ]] || { echo "FAIL  every restore keeps the replaced data: $values"; exit 1; }
echo "ok    every restore keeps the replaced data"

printf 'no database' >"$folder/production/backup/damaged.db"
must_fail "a restore after which the server does not start is reported" restore production damaged
must restore production "$today"
expect "and can be repeated with another backup" 18080 one 2

docker compose -f "$folder/compose.yaml" stop staging >/dev/null 2>&1
echo unfinished >"$folder/staging/orghanize.db-journal"
must restore staging "$today"
if [[ -e $folder/staging/orghanize.db-journal ]] || ! grep -q unfinished "$folder"/before-restore-staging-*.db-journal; then
  echo "FAIL  an unfinished change is set aside with the replaced data"; exit 1
fi
expect "an unfinished change does not get into the restored data" 18081 two 1

mkdir "$folder/no-flock"
printf '#!/bin/sh\nexit 127\n' >"$folder/no-flock/flock"
chmod +x "$folder/no-flock/flock"
PATH="$folder/no-flock:$PATH" must_fail "a missing flock is reported" update

flock "$folder/lock" sleep 3 &
sleep 0.5
must update
grep -q 'still running' "$folder/log" || { echo "FAIL  an update waits its turn"; cat "$folder/log"; exit 1; }
echo "ok    an update does not disturb another script"
wait

rm "$folder/.env"
printf 'FROM %s\nCMD ["false"]\n' "$IMAGE:v0.0.1" |
  docker build --quiet -t "$IMAGE:production" - >/dev/null
docker push --quiet "$IMAGE:production" >/dev/null
must_fail "a version that does not start is reported" update
