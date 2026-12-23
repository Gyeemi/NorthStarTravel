#!/usr/bin/env bash
# Restore a backup made by scripts/backup.sh. DESTROYS current data in the target database.
# Usage: scripts/restore.sh backups/nst-<timestamp> --yes
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a
DIR="${1:-}"; CONFIRM="${2:-}"
[ -d "$DIR" ] && [ "$CONFIRM" = "--yes" ] || { echo "Usage: $0 <backup-dir> --yes   (replaces ALL data in \$DATABASE_URL)"; exit 2; }
: "${DATABASE_URL:?DATABASE_URL is not set}"
( cd "$DIR" && sha256sum -c SHA256SUMS )
echo "Stop the application before restoring (e.g. systemctl stop north-star). Continuing in 5 s - Ctrl+C to abort."; sleep 5
pg_restore --clean --if-exists --no-owner --no-privileges --single-transaction --dbname "$DATABASE_URL" "$DIR/database.dump"
if [ -f "$DIR/uploads.tar.gz" ]; then
  UP="${UPLOAD_DIR:-storage/uploads}"
  mkdir -p "$(dirname "$UP")"
  tar -xzf "$DIR/uploads.tar.gz" -C "$(dirname "$UP")"
fi
echo "Restore complete. Start the application again and check /admin."
