#!/bin/sh
# Replaces the data with a backup: sh restore.sh <staging|production> <weekday, 0 is Sunday>
set -eu
cd "$(dirname "$0")"
export HOME=/root PATH="$PATH:/usr/local/bin"
service=$1 data=$1/orghanize.db backup=$1/backup/$2.db
[ -f "$backup" ] || { echo "There is no $backup"; exit 1; }
exec 9>lock
flock 9

# Also starts the server again if a step below fails, then with the old data.
restart() {
  result=$?
  docker compose up --detach --no-recreate --wait --wait-timeout 120 "$service" || {
    echo "$service does not start. Try another backup."
    result=1
  }
  exit "$result"
}
docker compose stop "$service"
trap restart EXIT

# The server can write to its folder. A link there could lead root to any file.
for file in "$data" "$data-journal" "$service/backup" "$backup"; do
  if [ -L "$file" ]; then echo "$file must not be a link"; exit 1; fi
done

# The journal holds a change that was interrupted by a crash. It belongs to the old data only.
replaced=before-restore-$service-$(date +%Y%m%d-%H%M%S).db
if [ -e "$data" ]; then cp "$data" "$replaced"; fi
if [ -e "$data-journal" ]; then cp "$data-journal" "$replaced-journal"; fi

cp "$backup" restoring.db
chown 1000:1000 restoring.db
chmod 600 restoring.db
rm -f "$data-journal"
mv restoring.db "$data" # replaces the data at once or not at all
