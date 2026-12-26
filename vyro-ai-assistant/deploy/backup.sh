#!/bin/bash
# Backups of both databases with pg_dump (spec section 3.2).
#   backup.sh once   one backup now
#   backup.sh loop   one backup every night at BACKUP_HOUR, old files removed after BACKUP_KEEP_DAYS
# Restore (example):  gunzip -c backups/app-2026-12-26.sql.gz | docker compose exec -T app-db psql -U vyro vyro_app
set -euo pipefail

DIR=/backups
KEEP="${BACKUP_KEEP_DAYS:-7}"
HOUR="${BACKUP_HOUR:-3}"
ODOO_DB="${ODOO_DB:-vyro}"

run_backup() {
  local stamp
  stamp="$(date +%F)"
  mkdir -p "$DIR"
  PGPASSWORD="$APP_DB_PASSWORD" pg_dump -h app-db -U vyro vyro_app | gzip > "$DIR/app-$stamp.sql.gz.part"
  mv "$DIR/app-$stamp.sql.gz.part" "$DIR/app-$stamp.sql.gz"
  PGPASSWORD="$ODOO_DB_PASSWORD" pg_dump -h odoo-db -U odoo "$ODOO_DB" | gzip > "$DIR/odoo-$stamp.sql.gz.part"
  mv "$DIR/odoo-$stamp.sql.gz.part" "$DIR/odoo-$stamp.sql.gz"
  find "$DIR" -name '*.sql.gz' -mtime +"$KEEP" -delete
  find "$DIR" -name '*.part' -mtime +1 -delete
  echo "$(date -Is) backup done: $(ls "$DIR" | wc -l) files in $DIR"
}

if [ "${1:-once}" = "once" ]; then
  run_backup
  exit 0
fi

echo "$(date -Is) backup service started: every night at ${HOUR}:00, keeping ${KEEP} days"
last=""
while true; do
  today="$(date +%F)"
  if [ "$(date +%-H)" -ge "$HOUR" ] && [ "$last" != "$today" ] && [ ! -f "$DIR/app-$today.sql.gz" ]; then
    run_backup || echo "$(date -Is) backup FAILED"
    last="$today"
  fi
  sleep 600
done
