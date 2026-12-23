# Deployment guide

The app is one Node process + PostgreSQL + a persistent folder (or bucket) for uploads. Any VPS (Ubuntu 22.04/24.04 shown), PaaS with a persistent disk, or Docker host works.

## 1. Requirements
* Node.js 20+ (22 recommended), PostgreSQL 14+, `nginx` or `caddy` for HTTPS.
* A persistent place for uploads: a disk/volume (`UPLOAD_DIR`) **or** an S3-compatible bucket.
* External services (all optional except the database): SMTP server for e-mail, S3-compatible storage, a CDN that adds a country header (e.g. Cloudflare), Google Maps embed on the contact page (no API key needed; remove the map query in Admin → Contact Info to disable).

## 2. Server set-up (Ubuntu example)
```bash
sudo apt update && sudo apt install -y postgresql nginx certbot python3-certbot-nginx git
# Node 22 via NodeSource or nvm, then:
sudo adduser --system --group --home /var/www/northstar northstar

# database
sudo -u postgres psql -c "CREATE USER nst_user WITH PASSWORD 'a-long-random-password';"
sudo -u postgres psql -c "CREATE DATABASE northstar OWNER nst_user;"

# application
sudo -u northstar git clone <your-repo-url> /var/www/northstar
cd /var/www/northstar
sudo -u northstar cp .env.example .env && sudo chmod 600 .env && sudo -u northstar nano .env   # fill in DATABASE_URL, SESSION_SECRET (openssl rand -hex 48), PUBLIC_URL …
sudo -u northstar npm ci && sudo -u northstar npm run build
sudo -u northstar npm run migrate:prod
sudo -u northstar npm run create-admin:prod -- --email you@yourdomain.com --name "Your Name"   # first Super Admin
sudo -u northstar npm run seed:prod      # OPTIONAL demo content – skip for a clean site
sudo cp deploy/north-star.service /etc/systemd/system/ && sudo systemctl enable --now north-star
sudo journalctl -u north-star -f          # logs
```
Migrations also run automatically each time the service starts, so updating is: `git pull && npm ci && npm run build && sudo systemctl restart north-star`.

### Persistence
* **Database:** all data lives in PostgreSQL – include it in backups.
* **Uploads:** `UPLOAD_DIR` (default `storage/uploads`) must live on a persistent disk and be backed up. With Docker it is the `uploads` volume. Re-deploying code never touches it.
* Never store anything in `client/dist` or `server/dist`; they are rebuilt each deploy.

## 3. Domain & SSL
1. Buy/choose a domain. At your DNS provider create **A** (and **AAAA** if you have IPv6) records for `example.com` and `www.example.com` pointing at the server's public IP.
2. Copy `deploy/nginx.conf.example` to `/etc/nginx/sites-available/northstar`, replace `example.com`, enable it, and run `sudo nginx -t && sudo systemctl reload nginx`.
3. Obtain a free Let's Encrypt certificate and let it auto-renew: `sudo certbot --nginx -d example.com -d www.example.com` (renewal runs from a systemd timer – check `systemctl list-timers | grep certbot`).
   *Prefer less work?* Use Caddy (`deploy/Caddyfile.example`) – it obtains and renews certificates automatically.
4. In `.env` set `PUBLIC_URL=https://www.example.com`, `COOKIE_SECURE=true`, `TRUST_PROXY=1`, then `sudo systemctl restart north-star`. The sitemap, canonical links, Open Graph URLs and password-reset links all use `PUBLIC_URL`.
5. Submit `https://www.example.com/sitemap.xml` in Google Search Console (optionally paste the verification code under Admin → SEO Settings).
6. Behind Cloudflare: set SSL mode to *Full (strict)*; country statistics then work automatically via `CF-IPCountry`.

## 4. S3-compatible media storage (optional)
Set `STORAGE_DRIVER=s3` and the `S3_*` variables from `.env.example` (works with AWS S3, Cloudflare R2, Backblaze B2, MinIO, DigitalOcean Spaces). The bucket must be publicly readable (or fronted by a CDN) at `S3_PUBLIC_BASE_URL`. Uploads are still optimised with sharp before being sent to the bucket. Existing local files are not migrated automatically – copy `storage/uploads/*` into the bucket under the `S3_PREFIX` path (same relative paths) before switching.

## 5. E-mail
Without SMTP the site works, but password-reset links are only written to the server log and enquiry notifications are not e-mailed (enquiries always appear in Admin → Enquiries). To enable, set `SMTP_*`, `MAIL_FROM` and `ENQUIRY_NOTIFY_EMAIL`.

## 6. Docker (alternative)
`docker compose up -d --build` with `DB_PASSWORD`, `SESSION_SECRET`, `PUBLIC_URL` in a `.env` file. Create the first admin with
`docker compose exec app node server/dist/scripts/createAdmin.js --email you@yourdomain.com --name "Your Name"`. Put nginx/Caddy in front for HTTPS. *(These files were not built in the authoring environment.)*

## 7. Go-live checklist
- [ ] `SESSION_SECRET` set (≥32 chars), `.env` is `chmod 600` and not in Git
- [ ] HTTPS works and HTTP redirects to it; `PUBLIC_URL` correct
- [ ] First Super Admin created with a strong password; the dev account (`admin@example.com`) does **not** exist
- [ ] Contact info, About text, SEO defaults and social links filled in (all `[bracketed]` placeholders replaced)
- [ ] Demo content reviewed/removed; **seed photo licences verified or replaced (see ATTRIBUTION.md)**
- [ ] Nightly backup scheduled **and a test restore done** (docs/BACKUP.md)
- [ ] Test enquiry submitted and received; password reset e-mail received (if SMTP configured)
- [ ] If using S3 or SMTP: tested with real credentials
- [ ] Firewall allows only 80/443/SSH; PostgreSQL not exposed to the internet

## 8. Troubleshooting
| Symptom | Likely cause |
|---|---|
| Server exits with "SESSION_SECRET must be set" | missing/short `SESSION_SECRET` in production |
| Can log in over HTTP but not HTTPS (or vice-versa) | `COOKIE_SECURE`/`PUBLIC_URL`/`TRUST_PROXY` mismatch with the proxy |
| "Too many requests" for everybody | `TRUST_PROXY` not set behind a proxy (all clients share the proxy IP) |
| Upload fails with 413 | proxy `client_max_body_size` smaller than the file |
| Images 404 after redeploy | `UPLOAD_DIR` not on a persistent path |
