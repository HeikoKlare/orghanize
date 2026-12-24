#!/bin/sh
# Replaces the data with a backup: sh restore.sh <staging|production> <weekday, 0 is Sunday>
set -eu
cd "$(dirname "$0")"
export HOME=/root PATH="$PATH:/usr/local/bin"
service=$1 backup=$1/backup/$2.db
[ -f "$backup" ] || { echo "There is no $backup"; exit 1; }

docker compose stop "$service"
cp "$service/orghanize.db" "$service/before-restore.db" || echo "There was no data to keep."
rm -f "$service/orghanize.db-journal"
cp "$backup" "$service/orghanize.db"
chown 1000:1000 "$service/orghanize.db"
docker compose start "$service"
