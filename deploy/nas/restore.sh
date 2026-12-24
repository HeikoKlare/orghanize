#!/bin/sh
# Replaces the data with a backup: sh restore.sh <staging|production> <weekday, 0 is Sunday>
set -eu
cd "$(dirname "$0")"
export HOME=/root PATH="$PATH:/usr/local/bin"
service=$1 data=$1/orghanize.db backup=$1/backup/$2.db
[ -f "$backup" ] || { echo "There is no $backup"; exit 1; }
# The server can write to its folder. A link there could lead root to any file.
if [ -L "$data" ] || [ -L "$service/backup" ] || [ -L "$backup" ]; then
  echo "Links are not allowed in $service"
  exit 1
fi
exec 9>lock
flock 9

docker compose stop "$service"
trap 'docker compose start "$service"' EXIT # also if a copy fails, with the old data

if [ -e "$data" ]; then cp "$data" "before-restore-$service-$(date +%Y%m%d-%H%M%S).db"; fi
cp "$backup" restoring.db
chown 1000:1000 restoring.db
mv restoring.db "$data" # replaces the data at once or not at all
