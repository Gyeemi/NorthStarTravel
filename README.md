# North Star Travel – website & CMS

A full-stack travel-agency website for **North Star Travel (Bhutan)**: a public, cinematic marketing site plus a protected `/admin` content-management panel. One Node process serves the API, the React app, uploaded media, `sitemap.xml` and `robots.txt`.

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Tailwind CSS, React Router, TanStack Query, Recharts (admin charts), Vite |
| Backend | Node.js 20+, Express, Zod validation, helmet, express-rate-limit, bcrypt, sharp |
| Database | PostgreSQL 14+ (sessions, content, analytics, enquiries – no media blobs) |
| Media | Local disk (`storage/uploads`) or any S3-compatible bucket; sharp converts images to responsive WEBP |

## Quick start (development)

```bash
npm install
npm run db:dev          # terminal 1 – starts a throw-away local PostgreSQL (data in .data/pg). Skip if you have your own Postgres and set DATABASE_URL.
npm run migrate         # create the tables
npm run seed            # optional: labelled demo content (18 photos, 10 destinations, 6 packages, 3 offers, 4 articles, gallery)
npm run create-admin -- --email you@example.com --name "Your Name"     # prompts for a password (or set ADMIN_PASSWORD)
npm run dev             # API on :4000, Vite dev server on :5173 (proxies /api and /uploads)
```

Open http://localhost:5173 (site) and http://localhost:5173/admin (CMS).

**Production build & run**

```bash
cp .env.example .env     # fill in DATABASE_URL, SESSION_SECRET, PUBLIC_URL …
npm ci && npm run build
npm run migrate:prod     # (also runs automatically on every start)
npm run create-admin:prod -- --email you@yourdomain.com --name "Your Name"
npm start                # node server/dist/index.js  → http://localhost:4000
```

See **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** (server, HTTPS/SSL, domain, S3, e-mail), **[docs/BACKUP.md](docs/BACKUP.md)**, **[docs/ADMIN-GUIDE.md](docs/ADMIN-GUIDE.md)** (roles, permissions, day-to-day editing, analytics & privacy) and **[ATTRIBUTION.md](ATTRIBUTION.md)** (photo credits – **read before launch**).

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | API (tsx watch) + Vite dev server |
| `npm run build` | Build client (`client/dist`) and compile server (`server/dist`) |
| `npm start` | Run the compiled server (serves the built client too) |
| `npm run migrate` / `migrate:prod` | Apply SQL migrations from `server/migrations` |
| `npm run seed` / `seed:prod` | Insert demo content (only into an empty database) |
| `npm run create-admin -- --email … --name … [--role super_admin\|content_admin] [--reset]` | Create an admin or reset a password |
| `npm test` | 39 integration tests against a temporary embedded PostgreSQL |
| `npm run backup` / `restore` | pg_dump based backup + uploads (see docs/BACKUP.md) |
| `npm run backup:node` / `restore:node` | Portable backup/restore without pg_dump |

## Project layout

```
client/            React app (public site in src/pages, admin in src/admin)
server/src/        Express app: routes/, lib/ (permissions, analytics, seo, media…), middleware/, db/, scripts/, tests/
server/migrations/ Plain SQL migrations (applied in filename order, recorded in schema_migrations)
server/seed/       Demo photos used by `npm run seed`
scripts/           backup.sh / restore.sh
deploy/            nginx, Caddy, systemd and cron examples
```

## How content flows

Everything visitors see – homepage sections and order, packages, offers, news, gallery, testimonials, about text, contact details, SEO – is stored in PostgreSQL and edited in `/admin`. Nothing is hard-coded: draft/unpublished content is never returned by public APIs and offers disappear automatically after their end date. Demo records carry an `is_demo` flag; they display a "Sample" tag and can all be removed in **Admin → Website Settings → Remove all sample content**.

## Security summary

bcrypt (cost 12) password hashing · server-side sessions in PostgreSQL with HttpOnly, SameSite=Lax (Secure in production) cookies · CSRF token on every state-changing request plus same-origin check · login rate limiting and 15-minute account lock after 5 failures · rate limits on forms, uploads and password reset · parameterised SQL only · Zod validation · Markdown sanitised with an allow-list · uploads sniffed by magic bytes, size-limited, re-encoded, EXIF stripped · strict CSP and other helmet headers · secrets only via environment variables · role-based permissions enforced on the server for every admin route.

## Verification status (what has actually been tested)

Tested in the authoring sandbox (Node 22, embedded PostgreSQL 19 beta, headless Chromium):

* **39 automated integration tests pass** – auth, lockout, CSRF, password reset, RBAC matrix, user guards, CRUD for every content type, draft/expiry/schedule visibility, filters, sanitisation, enquiries, SEO output, security headers, SQL-injection probes, uploads (validation, optimisation, replace, in-use protection), analytics (dedupe, bots, DNT, no-IP storage, ranges/grouping).
* **Browser end-to-end (Chromium)** – protected-route redirect, login errors, password toggle, package create → draft hidden → publish → visible → delete with confirmation, news draft hidden, homepage editor hide/restore a section, media upload/search/delete, enquiry submitted from the public form and its status changed in admin, consent banner + real page views appearing on the dashboard, logout.
* **Responsive checks** at 390 px and 1366–1440 px for public pages and the admin (no horizontal overflow; mobile drawer menu).
* **Production build** run with `NODE_ENV=production` (CSP active, no console errors).
* **Backup/restore** (`backup:node` / `restore:node`) – round-trip into a fresh database; every table's checksum matched and uploads were restored.

**Not tested here (no access in the sandbox):** the S3 storage driver against a real bucket, SMTP e-mail delivery, `scripts/backup.sh` / `restore.sh` (no `pg_dump` binary available), the `Dockerfile`/`docker-compose.yml`, and the Google Maps embed. These are implemented/documented but please run through them on your real infrastructure (see the checklist in docs/DEPLOYMENT.md).
