#!/bin/sh
# Fetches new images and restarts what has changed. Runs every few minutes as a scheduled task.
cd "$(dirname "$0")" || exit 1
export HOME=/root PATH="$PATH:/usr/local/bin" # scheduled tasks may lack both
exec 9>lock
flock -n -E 75 9 || {
  [ $? = 75 ] || exit 1
  echo "Another script is still running."
  exit 0
}
failed=0

# An empty image next to the one for production tells which release that is.
version=${IMAGE:-ghcr.io/heikoklare/orghanize}:production-version
docker pull --quiet "$version" >/dev/null || failed=1
# Without a connection, the one fetched last still applies. Otherwise production would restart.
LATEST_RELEASE=$(docker image inspect --format \
  '{{index .Config.Labels "org.opencontainers.image.version"}}' "$version") || failed=1
export LATEST_RELEASE

for service in staging production; do
  # The server runs as user 1000, not as root.
  mkdir -p "$service" && chown 1000:1000 "$service" && chmod 700 "$service" &&
    docker compose pull --quiet "$service" &&
    docker compose up --detach --wait --wait-timeout 120 "$service" || failed=1
done

# Removes replaced images of this project only.
docker image prune --force \
  --filter label=org.opencontainers.image.source=https://github.com/HeikoKlare/orghanize
exit $failed
