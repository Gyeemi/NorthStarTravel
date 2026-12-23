import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { requirePermission } from '../middleware/auth.js';
import { HttpError, camelizeRow, clamp, wrap } from '../lib/util.js';
import { getSetting, setSetting } from '../lib/settings.js';
import { Permission, can, ALL_PERMISSIONS, ROLE_LABELS, isValidRole, permissionsFor } from '../lib/permissions.js';
import { analyticsReport, Granularity, localDay } from '../lib/analytics.js';
import { ENQUIRY_STATUSES } from '../lib/constants.js';
import { hashPassword, passwordSchema } from './auth.js';
import { lookupOptions } from './resources.js';
import { getMediaMap } from '../lib/media.js';
import { DEFAULT_HOMEPAGE, SettingKey } from '../lib/defaults.js';

export const adminMisc = Router();

// ---------------------------------------------------------------- dashboard + analytics
const dateRe = /^\d{4}-\d{2}-\d{2}$/;

adminMisc.get(
  '/dashboard',
  wrap(async (req, res) => {
    const today = localDay();
    const n = async (sql: string, p: any[] = []) => (await query(sql, p)).rows[0].n as number;
    const counts = {
      packagesTotal: await n('SELECT count(*) n FROM packages'),
      packagesPublished: await n('SELECT count(*) n FROM packages WHERE published'),
      activeOffers: await n(
        `SELECT count(*) n FROM offers WHERE active AND (valid_from IS NULL OR valid_from <= $1) AND (valid_to IS NULL OR valid_to >= $1)`,
        [today],
      ),
      newsPublished: await n(`SELECT count(*) n FROM news WHERE status='published' AND published_at <= now()`),
      enquiriesTotal: await n('SELECT count(*) n FROM enquiries'),
      enquiriesNew: await n(`SELECT count(*) n FROM enquiries WHERE status='new'`),
    };
    const recent = (await query('SELECT id, full_name, email, package_title, status, created_at FROM enquiries ORDER BY created_at DESC LIMIT 5')).rows.map(camelizeRow);
    res.json({ counts, recentEnquiries: recent, canViewAnalytics: can(req.user!.role, 'analytics:view') });
  }),
);

adminMisc.get(
  '/analytics',
  requirePermission('analytics:view'),
  wrap(async (req, res) => {
    const today = localDay();
    const q = z
      .object({
        from: z.string().regex(dateRe).optional(),
        to: z.string().regex(dateRe).optional(),
        granularity: z.enum(['day', 'week', 'month', 'year']).optional(),
      })
      .parse(req.query);
    const to = q.to ?? today;
    const fromDefault = new Date(Date.parse(to + 'T00:00:00Z') - 29 * 86400_000).toISOString().slice(0, 10);
    const from = q.from ?? fromDefault;
    if (from > to) throw new HttpError(400, 'The start date must be before the end date.');
    if ((Date.parse(to) - Date.parse(from)) / 86400_000 > 366 * 10) throw new HttpError(400, 'Date range is too large.');
    res.json(await analyticsReport(from, to, (q.granularity ?? 'day') as Granularity));
  }),
);

// ---------------------------------------------------------------- lookups for forms
adminMisc.get(
  '/lookups',
  wrap(async (_req, res) => {
    res.json(await lookupOptions());
  }),
);

// ---------------------------------------------------------------- settings documents
const nullableId = z.number().int().positive().nullable();
const s = (max = 500) => z.string().max(max);
const sectionKeys = DEFAULT_HOMEPAGE.sections.map((x) => x.key);

const SETTING_SCHEMAS: Record<SettingKey, { perm: Permission; schema: z.ZodTypeAny }> = {
  site: {
    perm: 'settings:manage',
    schema: z.object({
      siteName: s(100).min(1),
      tagline: s(200),
      domain: s(200),
      logoMediaId: nullableId,
      footerBlurb: s(600),
      currency: s(6),
      analyticsEnabled: z.boolean(),
      consentBannerEnabled: z.boolean(),
      licenceNote: s(300),
    }),
  },
  contact: {
    perm: 'contact:manage',
    schema: z.object({
      address: s(500),
      phone: s(60),
      whatsapp: s(60),
      email: z.union([z.literal(''), z.string().email().max(200)]),
      officeHours: s(200),
      mapQuery: s(300),
      social: z.object({ facebook: s(300), instagram: s(300), youtube: s(300), tripadvisor: s(300), x: s(300) }),
    }),
  },
  homepage: {
    perm: 'homepage:manage',
    schema: z.object({
      hero: z.object({
        slides: z
          .array(
            z.object({
              mediaId: nullableId,
              headline: s(200),
              subheadline: s(500),
              primaryLabel: s(60),
              primaryUrl: s(300),
              secondaryLabel: s(60),
              secondaryUrl: s(300),
            }),
          )
          .max(8),
        intervalSeconds: z.number().min(3).max(30),
      }),
      sections: z
        .array(z.object({ key: z.enum(sectionKeys as [string, ...string[]]), visible: z.boolean(), title: s(150), subtitle: s(300) }))
        .max(20)
        .refine((a) => new Set(a.map((x) => x.key)).size === a.length, 'Duplicate sections'),
      welcome: z.object({ heading: s(200), body: s(5000), imageMediaId: nullableId }),
      why: z.object({ items: z.array(z.object({ title: s(120), text: s(600) })).max(8) }),
      featuredPackageIds: z.array(z.number().int()).max(12),
      featuredDestinationIds: z.array(z.number().int()).max(12),
      banner: z.object({ enabled: z.boolean(), text: s(300), linkLabel: s(60), linkUrl: s(300), imageMediaId: nullableId }),
      cta: z.object({ heading: s(200), body: s(600), buttonLabel: s(60), buttonUrl: s(300), imageMediaId: nullableId }),
    }),
  },
  about: {
    perm: 'about:manage',
    schema: z.object({
      heroMediaId: nullableId,
      intro: s(5000),
      story: s(10000),
      storyImageMediaId: nullableId,
      mission: s(3000),
      vision: s(3000),
      philosophy: s(5000),
      whyChoose: z.array(z.object({ title: s(120), text: s(600) })).max(10),
      teamIntro: s(1000),
    }),
  },
  seo: {
    perm: 'settings:manage',
    schema: z.object({
      titleTemplate: s(120),
      defaultTitle: s(160),
      defaultDescription: s(320),
      ogImageMediaId: nullableId,
      googleSiteVerification: s(200),
      pages: z.record(z.object({ title: s(160), description: s(320) })),
    }),
  },
};

adminMisc.get(
  '/settings/:key',
  wrap(async (req, res) => {
    const key = req.params.key as SettingKey;
    const def = SETTING_SCHEMAS[key];
    if (!def) throw new HttpError(404, 'Unknown settings section');
    if (!can(req.user!.role, def.perm)) throw new HttpError(403, 'You do not have permission to view these settings.');
    const value: any = await getSetting(key);
    const mediaIds: number[] = [];
    JSON.stringify(value, (k, v) => {
      if (/media(id)?$/i.test(k) && typeof v === 'number') mediaIds.push(v);
      return v;
    });
    const map = await getMediaMap(mediaIds);
    res.json({ value, media: Object.fromEntries(map) });
  }),
);

adminMisc.put(
  '/settings/:key',
  wrap(async (req, res) => {
    const key = req.params.key as SettingKey;
    const def = SETTING_SCHEMAS[key];
    if (!def) throw new HttpError(404, 'Unknown settings section');
    if (!can(req.user!.role, def.perm)) throw new HttpError(403, 'You do not have permission to change these settings.');
    const value = def.schema.parse(req.body);
    await setSetting(key, value);
    res.json({ value: await getSetting(key) });
  }),
);

// ---------------------------------------------------------------- enquiries
export const enquiriesRouter = Router();
enquiriesRouter.use(requirePermission('enquiries:manage'));

enquiriesRouter.get(
  '/',
  wrap(async (req, res) => {
    const where: string[] = [];
    const params: any[] = [];
    const status = String(req.query.status ?? '');
    if ((ENQUIRY_STATUSES as readonly string[]).includes(status)) {
      params.push(status);
      where.push(`status = $${params.length}`);
    }
    const q = String(req.query.q ?? '').trim();
    if (q) {
      params.push(`%${q.replace(/[%_\\]/g, '\\$&')}%`);
      where.push(`(full_name ILIKE $${params.length} OR email ILIKE $${params.length} OR message ILIKE $${params.length} OR package_title ILIKE $${params.length} OR country ILIKE $${params.length})`);
    }
    const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const page = clamp(parseInt(String(req.query.page ?? '1'), 10) || 1, 1, 10_000);
    const pageSize = clamp(parseInt(String(req.query.pageSize ?? '50'), 10) || 50, 1, 200);
    const total = (await query(`SELECT count(*) n FROM enquiries ${w}`, params)).rows[0].n;
    const { rows } = await query(`SELECT * FROM enquiries ${w} ORDER BY created_at DESC, id DESC LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`, params);
    const counts = Object.fromEntries((await query('SELECT status, count(*) n FROM enquiries GROUP BY status')).rows.map((r) => [r.status, r.n]));
    res.json({ items: rows.map(camelizeRow), total, page, pageSize, counts });
  }),
);

const csvCell = (v: any) => {
  let t = v == null ? '' : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; // neutralise spreadsheet formula injection
  return `"${t.replace(/"/g, '""')}"`;
};
enquiriesRouter.get(
  '/export.csv',
  wrap(async (_req, res) => {
    const { rows } = await query('SELECT * FROM enquiries ORDER BY created_at DESC');
    const head = ['ID', 'Received', 'Status', 'Name', 'Email', 'Phone/WhatsApp', 'Country', 'Travel dates', 'Travellers', 'Package', 'Message', 'Notes'];
    const lines = [head.map(csvCell).join(',')].concat(
      rows.map((r) => [r.id, r.created_at, r.status, r.full_name, r.email, r.phone, r.country, r.travel_dates, r.travellers, r.package_title, r.message, r.admin_notes].map(csvCell).join(',')),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="enquiries.csv"');
    res.send('\uFEFF' + lines.join('\r\n'));
  }),
);

enquiriesRouter.get(
  '/:id',
  wrap(async (req, res) => {
    const { rows } = await query('SELECT * FROM enquiries WHERE id = $1', [Number(req.params.id)]);
    if (!rows[0]) throw new HttpError(404, 'Enquiry not found');
    res.json({ item: camelizeRow(rows[0]) });
  }),
);

enquiriesRouter.patch(
  '/:id',
  wrap(async (req, res) => {
    const body = z.object({ status: z.enum(ENQUIRY_STATUSES).optional(), adminNotes: z.string().max(5000).optional() }).parse(req.body);
    const { rows } = await query(
      `UPDATE enquiries SET status = coalesce($2, status), admin_notes = coalesce($3, admin_notes), updated_at = now() WHERE id = $1 RETURNING *`,
      [Number(req.params.id), body.status ?? null, body.adminNotes ?? null],
    );
    if (!rows[0]) throw new HttpError(404, 'Enquiry not found');
    res.json({ item: camelizeRow(rows[0]) });
  }),
);

enquiriesRouter.delete(
  '/:id',
  wrap(async (req, res) => {
    const { rowCount } = await query('DELETE FROM enquiries WHERE id = $1', [Number(req.params.id)]);
    if (!rowCount) throw new HttpError(404, 'Enquiry not found');
    res.json({ ok: true });
  }),
);

// ---------------------------------------------------------------- users (Super Admin)
export const usersRouter = Router();
usersRouter.use(requirePermission('users:manage'));

const userOut = (u: any) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  role: u.role,
  roleLabel: ROLE_LABELS[u.role] ?? u.role,
  active: u.active,
  lastLoginAt: u.last_login_at,
  createdAt: u.created_at,
});

usersRouter.get(
  '/',
  wrap(async (_req, res) => {
    const { rows } = await query('SELECT * FROM users ORDER BY created_at, id');
    res.json({
      items: rows.map(userOut),
      roles: Object.keys(ROLE_LABELS).map((r) => ({ value: r, label: ROLE_LABELS[r], permissions: permissionsFor(r) })),
      allPermissions: ALL_PERMISSIONS,
    });
  }),
);

const emailField = z.string().trim().email().max(200);
usersRouter.post(
  '/',
  wrap(async (req, res) => {
    const b = z.object({ email: emailField, name: z.string().trim().min(1).max(120), role: z.string(), password: passwordSchema }).parse(req.body);
    if (!isValidRole(b.role)) throw new HttpError(400, 'Unknown role');
    const dupe = await query('SELECT 1 FROM users WHERE lower(email) = lower($1)', [b.email]);
    if (dupe.rows.length) throw new HttpError(409, 'A user with this email already exists.');
    const { rows } = await query('INSERT INTO users(email,name,role,password_hash) VALUES ($1,$2,$3,$4) RETURNING *', [b.email, b.name, b.role, await hashPassword(b.password)]);
    res.status(201).json({ item: userOut(rows[0]) });
  }),
);

async function activeSuperAdmins(excludeId: number) {
  return (await query(`SELECT count(*) n FROM users WHERE role='super_admin' AND active AND id <> $1`, [excludeId])).rows[0].n as number;
}

usersRouter.put(
  '/:id',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const b = z
      .object({ name: z.string().trim().min(1).max(120).optional(), email: emailField.optional(), role: z.string().optional(), active: z.boolean().optional(), password: passwordSchema.optional() })
      .parse(req.body);
    const cur = (await query('SELECT * FROM users WHERE id = $1', [id])).rows[0];
    if (!cur) throw new HttpError(404, 'User not found');
    if (b.role && !isValidRole(b.role)) throw new HttpError(400, 'Unknown role');
    const losingSuper = cur.role === 'super_admin' && ((b.role && b.role !== 'super_admin') || b.active === false);
    if (losingSuper && (id === req.user!.id || (await activeSuperAdmins(id)) === 0)) {
      throw new HttpError(400, id === req.user!.id ? 'You cannot demote or deactivate your own account.' : 'At least one active Super Admin must remain.');
    }
    if (b.email && b.email.toLowerCase() !== cur.email.toLowerCase()) {
      const dupe = await query('SELECT 1 FROM users WHERE lower(email) = lower($1) AND id <> $2', [b.email, id]);
      if (dupe.rows.length) throw new HttpError(409, 'A user with this email already exists.');
    }
    const { rows } = await query(
      `UPDATE users SET name=coalesce($2,name), email=coalesce($3,email), role=coalesce($4,role), active=coalesce($5,active),
         password_hash = coalesce($6, password_hash), updated_at = now() WHERE id=$1 RETURNING *`,
      [id, b.name ?? null, b.email ?? null, b.role ?? null, b.active ?? null, b.password ? await hashPassword(b.password) : null],
    );
    if (b.password || b.active === false || b.role) await query(`DELETE FROM user_sessions WHERE (sess->>'userId')::int = $1`, [id]);
    res.json({ item: userOut(rows[0]) });
  }),
);

usersRouter.delete(
  '/:id',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    if (id === req.user!.id) throw new HttpError(400, 'You cannot delete your own account.');
    const cur = (await query('SELECT * FROM users WHERE id = $1', [id])).rows[0];
    if (!cur) throw new HttpError(404, 'User not found');
    if (cur.role === 'super_admin' && (await activeSuperAdmins(id)) === 0) throw new HttpError(400, 'At least one active Super Admin must remain.');
    await query('DELETE FROM users WHERE id = $1', [id]);
    await query(`DELETE FROM user_sessions WHERE (sess->>'userId')::int = $1`, [id]);
    res.json({ ok: true });
  }),
);

// ---------------------------------------------------------------- sample content removal (Super Admin)
adminMisc.get(
  '/demo-content',
  requirePermission('settings:manage'),
  wrap(async (_req, res) => {
    const tables = ['destinations', 'packages', 'offers', 'news', 'gallery_items', 'team_members'];
    const out: Record<string, number> = {};
    for (const t of tables) out[t] = (await query(`SELECT count(*) n FROM ${t} WHERE is_demo`)).rows[0].n;
    out.media = (await query(`SELECT count(*) n FROM media WHERE is_demo`)).rows[0].n;
    res.json({ counts: out });
  }),
);

adminMisc.delete(
  '/demo-content',
  requirePermission('settings:manage'),
  wrap(async (_req, res) => {
    const { removeStored, mediaUsage } = await import('../lib/media.js');
    for (const t of ['offers', 'packages', 'news', 'gallery_items', 'team_members', 'destinations']) await query(`DELETE FROM ${t} WHERE is_demo`);
    const demoMedia = (await query('SELECT * FROM media WHERE is_demo')).rows;
    let removed = 0;
    for (const m of demoMedia) {
      if ((await mediaUsage(m.id)).length) continue; // still used by real content / homepage settings
      await query('DELETE FROM media WHERE id = $1', [m.id]);
      await removeStored(m.storage_key, m.variants || {});
      removed++;
    }
    res.json({ ok: true, mediaRemoved: removed, mediaKept: demoMedia.length - removed });
  }),
);
