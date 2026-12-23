# Backup & restore

What must be backed up: **(1) the PostgreSQL database** and **(2) uploaded media** (`UPLOAD_DIR`, or your S3 bucket). `.env` (secrets) should be stored separately in a password manager.

## Recommended: pg_dump based (`scripts/backup.sh`)
```bash
npm run backup                      # -> backups/nst-<UTC timestamp>/{database.dump, uploads.tar.gz, SHA256SUMS}
scripts/backup.sh /var/backups/northstar   # custom folder; keeps the newest 14
```
Needs `pg_dump` (`sudo apt install postgresql-client`). Schedule it: see `deploy/crontab.example`. **Copy the backup folder off the server** (another machine, object storage, `rclone`, etc.). With `STORAGE_DRIVER=s3` enable bucket versioning/replication instead of the tar archive.

### Restore
```bash
sudo systemctl stop north-star
scripts/restore.sh backups/nst-2026-12-19T02-30-00Z --yes     # verifies checksums, replaces DB contents, unpacks uploads
sudo systemctl start north-star
```
Restore into a **new empty database** to rehearse: set `DATABASE_URL` to it first. Then browse the site and sign in to `/admin`.

## Portable alternative (no pg_dump): `backup:node` / `restore:node`
```bash
npm run backup:node                              # same folder layout, database.ndjson.gz + uploads.tar.gz + manifest.json
npm run restore:node -- backups/nst-<timestamp> --yes
```
It exports every table in one consistent snapshot, restores in foreign-key order inside a single transaction, re-aligns ID sequences and verifies row counts against the manifest (and refuses to restore into a database whose migrations are older than the backup). On a production install use `npm run backup:node:prod -w server` / `npm run restore:node:prod -w server -- <dir> --yes`. This path was verified in a round-trip test (all table checksums identical after restore). Use pg_dump for very large databases (millions of page views).

User sessions are intentionally not backed up – everyone signs in again after a restore.

## Disaster recovery in short
1. Provision server, install Node/PostgreSQL, deploy the code (docs/DEPLOYMENT.md), copy `.env`.
2. Create an empty database, run `npm run migrate:prod`.
3. Restore the latest backup, start the service, check `/admin`, then point DNS at the new server.
