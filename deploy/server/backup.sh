#!/bin/sh
# Copies the data into <installation>/backup, one file per weekday (0 is Sunday, in UTC).
cd "$(dirname "$0")" || exit 1
export HOME=/root PATH="$PATH:/usr/local/bin"
exec 9>lock
flock 9 || exit 1
failed=0

for service in staging production; do
  docker compose exec -T "$service" node src/backup.ts || failed=1
done
exit $failed
