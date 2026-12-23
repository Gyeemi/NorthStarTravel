# Administrator guide

## Signing in
Go to `/admin`. Use **Forgot password?** to receive a one-hour, single-use reset link by e-mail (needs SMTP – otherwise a Super Admin can run `npm run create-admin:prod -- --email x --name y --reset`).
Five wrong passwords lock the account for 15 minutes. Sessions last 12 hours (`SESSION_MAX_AGE_HOURS`); **Sign out** ends the session on the server.

## Creating the first (or an extra) admin
```bash
npm run create-admin:prod -- --email you@yourdomain.com --name "Your Name" [--role content_admin] [--reset]
```
The password is prompted (hidden) or taken from `ADMIN_PASSWORD`. Rule: ≥10 characters with upper-case, lower-case and a digit. Afterwards Super Admins manage users under **Users**. The server always keeps at least one active Super Admin.

## Roles & permissions
| Area | Super Admin | Content Administrator |
|---|---|---|
| Homepage, About, Destinations, Packages, Offers, News, Galleries, Testimonials, Contact Info | ✔ | ✔ |
| Media Manager, Enquiries | ✔ | ✔ |
| Dashboard counts (packages, offers, news, enquiries) | ✔ | ✔ |
| Visitor statistics & charts | ✔ | – |
| SEO Settings, Website Settings (analytics switch, consent banner, sample-content removal) | ✔ | – |
| Users (create/edit/deactivate, create Super Admins) | ✔ | – |

Permissions are enforced on the server (`server/src/lib/permissions.ts`), not just hidden in the menu. **To add a role** add an entry to `ROLE_PERMISSIONS` and `ROLE_LABELS`; **to protect a new feature** add a string to `ALL_PERMISSIONS` and use `requirePermission('your:permission')`. New content types need only a table plus one `crudRouter` definition (see `server/src/routes/resources.ts`).

## Everyday tasks
* **Homepage** – hero slides (photo, headline, buttons), show/hide and reorder sections, choose featured packages/destinations, banner and call-to-action.
* **Packages** – draft → publish; "Price on Request" toggle; itinerary builder; gallery; *Featured* puts it on the homepage. Drafts are never public.
* **Offers** – active flag plus valid-from/valid-to. After the end date the offer vanishes from the site automatically.
* **News** – write Markdown; Draft/Published; a future publish date schedules it; optional YouTube/Vimeo embed; own URL slug and SEO title/description.
* **Galleries** – photos and videos (upload MP4/WEBM or link YouTube/Vimeo), categories, reorder with arrows, replace the file from the Media Manager.
* **Media Manager** – multi-upload with progress, search, filter, rename, alt text, credit, replace, delete unused. Images are converted to WEBP in several sizes and stripped of EXIF/location data. Limits: 15 MB per image, 200 MB per video (configurable); JPG/PNG/WEBP and MP4/WEBM only. A file still in use cannot be deleted.
* **Enquiries** – status New / Contacted / In Progress / Completed, internal notes, CSV export.
* **Testimonials** – none are pre-loaded; add only genuine feedback you have permission to publish.
* **Placeholders** – any text in `[square brackets]` (address, phone, about-us facts, team) is a placeholder. Replace it; do not publish facts you cannot verify.
* **Sample content** – items tagged "Sample" are demonstration content. Edit them, or remove all at once under Website Settings.

## Analytics & privacy
* First-party only, no cookies, no third-party scripts, no IP addresses stored. Each page view stores path, time, referrer *host*, device class (desktop/mobile/tablet), country (only if your CDN supplies it) and a daily-rotating anonymous hash used to count unique visitors. Refreshing a page within a few seconds is not counted twice; a returning visitor counts once per day.
* Bots, `/admin` and API paths are ignored. Visitors who click **No thanks** in the privacy notice, or whose browser sends Do-Not-Track / Global Privacy Control, are not counted. (A first page view that happens *before* a visitor answers the banner is counted anonymously.) Switch collection off entirely, or hide the banner, under Website Settings.
* All dashboard figures are database queries – there are no placeholder or random numbers. An empty site shows zeros.
* Reports use the time zone `APP_TIMEZONE` (default Asia/Thimphu).

## Updating the website's code
`git pull && npm ci && npm run build && sudo systemctl restart north-star` – database migrations apply automatically.
