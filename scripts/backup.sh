#!/usr/bin/env bash
# Full backup: PostgreSQL (pg_dump, custom format) + uploaded media (local storage).
# Usage: scripts/backup.sh [output-dir]        (default: ./backups)
# Requires: pg_dump (postgresql-client) and tar. Reads DATABASE_URL and UPLOAD_DIR from .env or the environment.
# No pg_dump? Use the portable alternative:  npm run backup:node
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a
: "${DATABASE_URL:?DATABASE_URL is not set}"
OUT="${1:-backups}"
STAMP="$(date -u +%Y-%m-%dT%H-%M-%SZ)"
DIR="$OUT/nst-$STAMP"
mkdir -p "$DIR"
echo "Dumping database…"
pg_dump --format=custom --no-owner --no-privileges --exclude-table-data=user_sessions --file "$DIR/database.dump" "$DATABASE_URL"
if [ "${STORAGE_DRIVER:-local}" = "local" ]; then
  UP="${UPLOAD_DIR:-storage/uploads}"
  if [ -d "$UP" ]; then
    echo "Archiving uploads from $UP…"
    tar -czf "$DIR/uploads.tar.gz" -C "$(dirname "$UP")" "$(basename "$UP")"
  fi
else
  echo "STORAGE_DRIVER=${STORAGE_DRIVER}: media lives in your object-storage bucket - enable versioning/replication there."
fi
( cd "$DIR" && sha256sum * > SHA256SUMS )
# optional retention: keep the newest 14 backups
ls -1d "$OUT"/nst-* 2>/dev/null | head -n -14 | xargs -r rm -rf
echo "Backup complete: $DIR"
