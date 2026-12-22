#!/usr/bin/env bash
# Runs the OWASP ZAP baseline scan against the built site. Needs Docker.
set -euo pipefail
cd "$(dirname "$0")/../.."

# zaproxy/zap-stable:2.17.1
image=zaproxy/zap-stable@sha256:d0fa70b1d435b883ed66ab97f8b50a5406dc75e9fbaeef80a8884293c8f9437c

npm run build
node_modules/.bin/vite preview apps/web --port 4174 --strictPort &
server=$!
trap 'kill "$server"' EXIT
curl -sSf --retry 20 --retry-connrefused --retry-delay 1 -o /dev/null http://localhost:4174

# -silent: use the pinned rules instead of downloading newer ones at the start.
docker run --rm --network host -v "$PWD/scripts/security:/zap/wrk:ro" "$image" \
  zap-baseline.py -t http://localhost:4174 -c zap-rules.tsv -z -silent
