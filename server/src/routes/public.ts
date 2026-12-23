import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { query } from '../db/pool.js';
import { DURATION_BANDS, GALLERY_CATEGORIES, TOUR_CATEGORIES } from '../lib/constants.js';
import { getMediaMap, MediaView } from '../lib/media.js';
import { getSetting } from '../lib/settings.js';
import { HttpError, camelizeRow, clamp, toCamel, wrap } from '../lib/util.js';
import { enquiryLimiter, hitLimiter } from '../middleware/rateLimit.js';
import { recordHit, localDay } from '../lib/analytics.js';
import { toEmbedUrl } from '../lib/markdown.js';
import { sendMail } from '../lib/mail.js';

export const publicRouter = Router();

const TODAY_SQL = `(now() AT TIME ZONE '${config.analytics.timezone.replace(/[^A-Za-z_\/+-]/g, '')}')::date`;
export const OFFER_ACTIVE_SQL = `o.active AND (o.valid_from IS NULL OR o.valid_from <= ${TODAY_SQL}) AND (o.valid_to IS NULL OR o.valid_to >= ${TODAY_SQL})`;

/** Attach MediaView objects for the listed *_media_id columns. */
async function withMedia<T extends Record<string, any>>(rows: T[], fields: Record<string, string>): Promise<any[]> {
  const ids: number[] = [];
  for (const r of rows) for (const f of Object.keys(fields)) if (r[f]) ids.push(r[f]);
  const map = await getMediaMap(ids);
  return rows.map((r) => {
    const o: any = camelizeRow(r);
    for (const [f, out] of Object.entries(fields)) {
      o[out] = r[f] ? map.get(r[f]) ?? null : null;
      delete o[toCamel(f)];
    }
    return o;
  });
}

const packageCard = (p: any) => ({
  id: p.id,
  slug: p.slug,
  title: p.title,
  summary: p.summary,
  durationDays: p.durationDays,
  category: p.category,
  price: p.price,
  priceOnRequest: p.priceOnRequest || p.price == null,
  currency: p.currency,
  priceNote: p.priceNote,
  featured: p.featured,
  destination: p.destinationName ? { name: p.destinationName, slug: p.destinationSlug } : null,
  cover: p.cover,
  isDemo: p.isDemo,
});

const PKG_SELECT = `SELECT p.*, d.name AS destination_name, d.slug AS destination_slug FROM packages p LEFT JOIN destinations d ON d.id = p.destination_id`;

async function listPackages(where: string[] = [], params: any[] = [], order = 'p.featured DESC, p.created_at DESC', limit = 100) {
  const w = ['p.published', ...where].join(' AND ');
  const { rows } = await query(`${PKG_SELECT} WHERE ${w} ORDER BY ${order} LIMIT ${limit}`, params);
  return (await withMedia(rows, { cover_media_id: 'cover' })).map(packageCard);
}

async function listOffers(limit = 50) {
  const { rows } = await query(
    `SELECT o.*, p.title AS package_title, p.slug AS package_slug FROM offers o LEFT JOIN packages p ON p.id = o.package_id AND p.published
     WHERE ${OFFER_ACTIVE_SQL} ORDER BY o.valid_to NULLS LAST, o.created_at DESC LIMIT ${limit}`,
  );
  return (await withMedia(rows, { image_media_id: 'image' })).map((o) => ({
    id: o.id,
    slug: o.slug,
    title: o.title,
    description: o.description,
    discountText: o.discountText,
    validFrom: o.validFrom,
    validTo: o.validTo,
    image: o.image,
    ctaLabel: o.ctaLabel,
    ctaUrl: o.ctaUrl || (o.packageSlug ? `/packages/${o.packageSlug}` : `/contact?offer=${encodeURIComponent(o.title)}`),
    package: o.packageSlug ? { title: o.packageTitle, slug: o.packageSlug } : null,
    isDemo: o.isDemo,
  }));
}

const NEWS_VISIBLE = `n.status = 'published' AND n.published_at <= now()`;
async function listNews(limit = 12, offset = 0) {
  const { rows } = await query(
    `SELECT n.id, n.slug, n.title, n.excerpt, n.cover_media_id, n.published_at, n.is_demo FROM news n WHERE ${NEWS_VISIBLE} ORDER BY n.published_at DESC LIMIT ${limit} OFFSET ${offset}`,
  );
  return withMedia(rows, { cover_media_id: 'cover' });
}

async function listDestinations(ids?: number[]) {
  const { rows } = await query(
    `SELECT d.id, d.slug, d.name, d.tagline, d.cover_media_id, d.best_time, d.is_demo,
       (SELECT count(*) FROM packages p WHERE p.destination_id = d.id AND p.published) AS package_count
     FROM destinations d WHERE d.published ${ids ? 'AND d.id = ANY($1::int[])' : ''} ORDER BY d.sort_order, d.id`,
    ids ? [ids] : [],
  );
  let out = await withMedia(rows, { cover_media_id: 'cover' });
  if (ids) out = ids.map((i) => out.find((d) => d.id === i)).filter(Boolean);
  return out;
}

async function galleryItems(limit = 200) {
  const { rows } = await query(
    `SELECT * FROM gallery_items WHERE published ORDER BY sort_order, id LIMIT ${limit}`,
  );
  const items = await withMedia(rows, { media_id: 'media', poster_media_id: 'poster' });
  return items
    .filter((g) => (g.type === 'photo' ? g.media : g.media || g.videoUrl || g.poster))
    .map((g) => ({
      id: g.id,
      type: g.type,
      category: g.category,
      title: g.title,
      caption: g.caption,
      media: g.media as MediaView | null,
      poster: g.poster as MediaView | null,
      embedUrl: toEmbedUrl(g.videoUrl) || null,
      isDemo: g.isDemo,
    }));
}

// -------------------------------------------------------------------------- site info
publicRouter.get(
  '/site',
  wrap(async (_req, res) => {
    const [site, contact, seo] = await Promise.all([getSetting('site'), getSetting('contact'), getSetting('seo')]);
    const map = await getMediaMap([site.logoMediaId]);
    const demo = (await query(`SELECT (SELECT count(*) FROM packages WHERE is_demo) + (SELECT count(*) FROM news WHERE is_demo) AS n`)).rows[0].n;
    res.json({
      site: { ...site, logo: site.logoMediaId ? map.get(site.logoMediaId) ?? null : null },
      contact,
      seo: { titleTemplate: seo.titleTemplate, defaultTitle: seo.defaultTitle },
      hasDemoContent: demo > 0,
      categories: TOUR_CATEGORIES,
      galleryCategories: GALLERY_CATEGORIES,
    });
  }),
);

// -------------------------------------------------------------------------- homepage
publicRouter.get(
  '/home',
  wrap(async (_req, res) => {
    const hp = await getSetting('homepage');
    const slideMap = await getMediaMap([
      ...hp.hero.slides.map((s) => s.mediaId),
      hp.welcome.imageMediaId,
      hp.banner.imageMediaId,
      hp.cta.imageMediaId,
    ]);
    const m = (id: number | null) => (id ? slideMap.get(id) ?? null : null);

    let packages: any[];
    if (hp.featuredPackageIds.length) {
      const all = await listPackages(['p.id = ANY($1::int[])'], [hp.featuredPackageIds]);
      packages = hp.featuredPackageIds.map((i) => all.find((p) => p.id === i)).filter(Boolean);
    } else {
      packages = await listPackages([], [], 'p.featured DESC, p.created_at DESC', 6);
    }
    let destinations = hp.featuredDestinationIds.length ? await listDestinations(hp.featuredDestinationIds) : (await listDestinations()).slice(0, 6);

    const [offers, news, gallery, testimonialsRaw] = await Promise.all([
      listOffers(3),
      listNews(3),
      galleryItems(8),
      query(`SELECT * FROM testimonials WHERE published ORDER BY sort_order, id LIMIT 6`),
    ]);
    const testimonials = await withMedia(testimonialsRaw.rows, { photo_media_id: 'photo' });

    res.json({
      hero: { slides: hp.hero.slides.map((s) => ({ ...s, media: m(s.mediaId) })).filter((s) => s.media), intervalSeconds: hp.hero.intervalSeconds },
      sections: hp.sections,
      welcome: { heading: hp.welcome.heading, body: hp.welcome.body, image: m(hp.welcome.imageMediaId) },
      why: hp.why,
      banner: hp.banner.enabled && hp.banner.text ? { ...hp.banner, image: m(hp.banner.imageMediaId) } : null,
      cta: { ...hp.cta, image: m(hp.cta.imageMediaId) },
      packages,
      destinations,
      offers,
      news,
      gallery,
      testimonials,
    });
  }),
);

// -------------------------------------------------------------------------- about
publicRouter.get(
  '/about',
  wrap(async (_req, res) => {
    const about = await getSetting('about');
    const map = await getMediaMap([about.heroMediaId, about.storyImageMediaId]);
    const { rows } = await query('SELECT * FROM team_members WHERE published ORDER BY sort_order, id');
    res.json({
      about: { ...about, hero: about.heroMediaId ? map.get(about.heroMediaId) ?? null : null, storyImage: about.storyImageMediaId ? map.get(about.storyImageMediaId) ?? null : null },
      team: await withMedia(rows, { photo_media_id: 'photo' }),
    });
  }),
);

// -------------------------------------------------------------------------- destinations
publicRouter.get(
  '/destinations',
  wrap(async (_req, res) => {
    res.json({ items: await listDestinations() });
  }),
);

publicRouter.get(
  '/destinations/:slug',
  wrap(async (req, res) => {
    const { rows } = await query('SELECT * FROM destinations WHERE slug = $1 AND published', [req.params.slug]);
    if (!rows[0]) throw new HttpError(404, 'Destination not found');
    const [item] = await withMedia(rows, { cover_media_id: 'cover' });
    const packages = await listPackages(['p.destination_id = $1'], [rows[0].id]);
    const others = (await listDestinations()).filter((d) => d.id !== rows[0].id).slice(0, 4);
    res.json({ item, packages, others });
  }),
);

// -------------------------------------------------------------------------- packages
publicRouter.get(
  '/packages',
  wrap(async (req, res) => {
    const where: string[] = [];
    const params: any[] = [];
    const dest = String(req.query.destination ?? '');
    if (dest) {
      params.push(dest);
      where.push(`d.slug = $${params.length}`);
    }
    const cat = String(req.query.category ?? '');
    if (cat) {
      params.push(cat);
      where.push(`p.category = $${params.length}`);
    }
    const band = DURATION_BANDS[String(req.query.duration ?? '')];
    if (band) {
      params.push(band[0], band[1]);
      where.push(`p.duration_days BETWEEN $${params.length - 1} AND $${params.length}`);
    }
    const q = String(req.query.q ?? '').trim();
    if (q) {
      params.push(`%${q.replace(/[%_\\]/g, '\\$&')}%`);
      where.push(`(p.title ILIKE $${params.length} OR p.summary ILIKE $${params.length})`);
    }
    const items = await listPackages(where, params);
    const dests = (await query(`SELECT d.slug, d.name FROM destinations d WHERE d.published AND EXISTS (SELECT 1 FROM packages p WHERE p.destination_id = d.id AND p.published) ORDER BY d.sort_order`)).rows;
    res.json({ items, filters: { destinations: dests, categories: TOUR_CATEGORIES, durations: Object.keys(DURATION_BANDS) } });
  }),
);

publicRouter.get(
  '/packages/:slug',
  wrap(async (req, res) => {
    const { rows } = await query(`${PKG_SELECT} WHERE p.slug = $1 AND p.published`, [req.params.slug]);
    if (!rows[0]) throw new HttpError(404, 'Tour package not found');
    const p = rows[0];
    const galleryIds: number[] = Array.isArray(p.gallery) ? p.gallery : [];
    const map = await getMediaMap([p.cover_media_id, ...galleryIds]);
    const offers = (
      await query(`SELECT o.id, o.title, o.discount_text, o.valid_to FROM offers o WHERE o.package_id = $1 AND ${OFFER_ACTIVE_SQL}`, [p.id])
    ).rows.map(camelizeRow);
    const related = await listPackages(['p.id <> $1', p.destination_id ? 'p.destination_id = $2' : 'p.category = $2'], [p.id, p.destination_id ?? p.category], 'p.featured DESC, p.created_at DESC', 3);
    res.json({
      item: {
        ...packageCard({ ...camelizeRow(p), cover: p.cover_media_id ? map.get(p.cover_media_id) ?? null : null }),
        description: p.description,
        itinerary: p.itinerary,
        included: p.included,
        excluded: p.excluded,
        travelInfo: p.travel_info,
        gallery: galleryIds.map((i) => map.get(i)).filter(Boolean),
        seoTitle: p.seo_title,
        seoDescription: p.seo_description,
        updatedAt: p.updated_at,
      },
      offers,
      related,
    });
  }),
);

// -------------------------------------------------------------------------- offers / news / gallery
publicRouter.get(
  '/offers',
  wrap(async (_req, res) => {
    res.json({ items: await listOffers() });
  }),
);

publicRouter.get(
  '/news',
  wrap(async (req, res) => {
    const page = clamp(parseInt(String(req.query.page ?? '1'), 10) || 1, 1, 1000);
    const size = 9;
    const total = (await query(`SELECT count(*) n FROM news n WHERE ${NEWS_VISIBLE}`)).rows[0].n;
    res.json({ items: await listNews(size, (page - 1) * size), total, page, pageSize: size });
  }),
);

publicRouter.get(
  '/news/:slug',
  wrap(async (req, res) => {
    const { rows } = await query(`SELECT n.* FROM news n WHERE n.slug = $1 AND ${NEWS_VISIBLE}`, [req.params.slug]);
    if (!rows[0]) throw new HttpError(404, 'Article not found');
    const [item] = await withMedia(rows, { cover_media_id: 'cover' });
    const more = await listNews(3);
    res.json({
      item: {
        id: item.id,
        slug: item.slug,
        title: item.title,
        excerpt: item.excerpt,
        bodyHtml: item.bodyHtml,
        cover: item.cover,
        embedUrl: toEmbedUrl(item.videoUrl) || null,
        publishedAt: item.publishedAt,
        updatedAt: item.updatedAt,
        isDemo: item.isDemo,
      },
      more: more.filter((m) => m.id !== item.id).slice(0, 3),
    });
  }),
);

publicRouter.get(
  '/gallery',
  wrap(async (_req, res) => {
    res.json({ items: await galleryItems(), categories: GALLERY_CATEGORIES });
  }),
);

// -------------------------------------------------------------------------- enquiries
const enquirySchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your name').max(120),
  email: z.string().trim().email('Please enter a valid email address').max(200),
  phone: z.string().trim().max(40).optional().default(''),
  country: z.string().trim().max(80).optional().default(''),
  travelDates: z.string().trim().max(120).optional().default(''),
  travellers: z.number().int().min(1).max(200).nullable().optional(),
  packageId: z.number().int().positive().nullable().optional(),
  packageTitle: z.string().trim().max(200).optional().default(''),
  message: z.string().trim().min(5, 'Please tell us a little about your trip').max(4000),
  website: z.string().max(200).optional(), // honeypot - real users leave this empty
});

publicRouter.post(
  '/enquiries',
  enquiryLimiter,
  wrap(async (req, res) => {
    const d = enquirySchema.parse(req.body);
    if (d.website) return res.status(201).json({ ok: true }); // bot: pretend success, store nothing
    let pkgId: number | null = null;
    let pkgTitle = d.packageTitle;
    if (d.packageId) {
      const r = await query('SELECT id, title FROM packages WHERE id = $1', [d.packageId]);
      if (r.rows[0]) {
        pkgId = r.rows[0].id;
        pkgTitle = r.rows[0].title;
      }
    }
    const { rows } = await query(
      `INSERT INTO enquiries(full_name,email,phone,country,travel_dates,travellers,package_id,package_title,message)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [d.fullName, d.email, d.phone, d.country, d.travelDates, d.travellers ?? null, pkgId, pkgTitle, d.message],
    );
    if (config.enquiryNotifyTo) {
      void sendMail(
        config.enquiryNotifyTo,
        `New website enquiry from ${d.fullName}`,
        `Name: ${d.fullName}\nEmail: ${d.email}\nPhone: ${d.phone}\nCountry: ${d.country}\nDates: ${d.travelDates}\nTravellers: ${d.travellers ?? ''}\nPackage: ${pkgTitle}\n\n${d.message}\n\nManage: ${config.publicUrl}/admin/enquiries`,
      );
    }
    res.status(201).json({ ok: true, id: rows[0].id });
  }),
);

// -------------------------------------------------------------------------- analytics beacon
publicRouter.post(
  '/hit',
  hitLimiter,
  wrap(async (req, res) => {
    const b = z.object({ path: z.string().max(400), referrer: z.string().max(500).optional() }).safeParse(req.body);
    if (b.success) await recordHit(req, b.data).catch(() => undefined);
    res.status(204).end();
  }),
);

void localDay;
