import { Router } from 'express';
import { z } from 'zod';
import { crudRouter } from '../lib/crud.js';
import { query } from '../db/pool.js';
import { GALLERY_CATEGORIES, TOUR_CATEGORIES } from '../lib/constants.js';
import { renderMarkdown, toEmbedUrl } from '../lib/markdown.js';
import { HttpError } from '../lib/util.js';
import { getMediaMap } from '../lib/media.js';

const id = z.number().int().positive();
const optId = id.nullable().optional();
const str = (max = 300) => z.string().trim().max(max);
const longStr = z.string().max(50_000);
const strList = z.array(z.string().trim().min(1).max(500)).max(100);
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').nullable().optional();
const slugOpt = z.string().trim().max(120).optional(); // handled by crud (not in shape on purpose)

export const adminResources = Router();

adminResources.use(
  '/destinations',
  crudRouter({
    path: 'destinations',
    table: 'destinations',
    permission: 'destinations:manage',
    schema: z.object({
      name: str(120).min(1, 'Name is required'),
      tagline: str(200),
      coverMediaId: optId,
      intro: longStr,
      experiences: strList,
      bestTime: str(500),
      altitude: str(100),
      published: z.boolean().optional(),
      seoTitle: str(120),
      seoDescription: str(300),
      isDemo: z.boolean().optional(),
    }),
    json: ['experiences'],
    slugFrom: 'name',
    search: ['name', 'intro'],
    orderBy: 't.sort_order, t.id',
    sortable: true,
    mediaFields: { coverMediaId: 'cover' },
  }),
);

adminResources.use(
  '/packages',
  crudRouter({
    path: 'packages',
    table: 'packages',
    permission: 'packages:manage',
    schema: z.object({
      title: str(200).min(1, 'Title is required'),
      destinationId: optId,
      durationDays: z.number().int().min(1).max(120),
      category: z.enum(TOUR_CATEGORIES),
      price: z.number().min(0).max(10_000_000).nullable().optional(),
      priceOnRequest: z.boolean().optional(),
      currency: str(6),
      priceNote: str(200),
      coverMediaId: optId,
      gallery: z.array(id).max(60),
      summary: str(600),
      description: longStr,
      itinerary: z
        .array(z.object({ day: z.number().int().min(1).max(120), title: str(200), description: str(5000) }))
        .max(120),
      included: strList,
      excluded: strList,
      travelInfo: longStr,
      featured: z.boolean().optional(),
      published: z.boolean().optional(),
      seoTitle: str(120),
      seoDescription: str(300),
      isDemo: z.boolean().optional(),
    }),
    json: ['gallery', 'itinerary', 'included', 'excluded'],
    slugFrom: 'title',
    search: ['title', 'summary', 'category'],
    orderBy: 't.created_at DESC, t.id DESC',
    select: 't.*, d.name AS destination_name',
    join: 'LEFT JOIN destinations d ON d.id = t.destination_id',
    filters: { category: 't.category', published: 't.published', destinationId: 't.destination_id' },
    mediaFields: { coverMediaId: 'cover' },
    decorateExtra: async (items) => {
      const ids = [...new Set(items.flatMap((i) => (Array.isArray(i.gallery) ? (i.gallery as number[]) : [])))];
      const map = await getMediaMap(ids);
      for (const it of items) it.galleryMedia = (Array.isArray(it.gallery) ? it.gallery : []).map((g: number) => map.get(g)).filter(Boolean);
    },
    beforeSave: (d) => {
      if (d.priceOnRequest) d.price = null;
      return d;
    },
  }),
);

adminResources.use(
  '/offers',
  crudRouter({
    path: 'offers',
    table: 'offers',
    permission: 'offers:manage',
    schema: z
      .object({
        title: str(200).min(1, 'Title is required'),
        description: longStr,
        discountText: str(120),
        validFrom: dateStr,
        validTo: dateStr,
        imageMediaId: optId,
        packageId: optId,
        ctaLabel: str(80),
        ctaUrl: str(500),
        active: z.boolean().optional(),
        isDemo: z.boolean().optional(),
      }),
    slugFrom: 'title',
    search: ['title', 'description'],
    orderBy: 't.created_at DESC, t.id DESC',
    select: 't.*, p.title AS package_title',
    join: 'LEFT JOIN packages p ON p.id = t.package_id',
    mediaFields: { imageMediaId: 'image' },
    beforeSave: (d, existing) => {
      const from = d.validFrom !== undefined ? d.validFrom : existing?.validFrom;
      const to = d.validTo !== undefined ? d.validTo : existing?.validTo;
      if (from && to && to < from) throw new HttpError(400, 'The expiry date must be on or after the "valid from" date.');
      return d;
    },
  }),
);

adminResources.use(
  '/news',
  crudRouter({
    path: 'news',
    table: 'news',
    permission: 'news:manage',
    schema: z.object({
      title: str(200).min(1, 'Title is required'),
      excerpt: str(500),
      bodyMd: z.string().max(200_000),
      coverMediaId: optId,
      videoUrl: str(500).refine((u) => !u || !!toEmbedUrl(u), 'Only YouTube or Vimeo links can be embedded'),
      status: z.enum(['draft', 'published']),
      publishedAt: z.string().datetime({ offset: true }).nullable().optional(),
      seoTitle: str(120),
      seoDescription: str(300),
      isDemo: z.boolean().optional(),
    }),
    extraKeys: ['bodyHtml'],
    slugFrom: 'title',
    search: ['title', 'excerpt'],
    orderBy: 'coalesce(t.published_at, t.created_at) DESC, t.id DESC',
    mediaFields: { coverMediaId: 'cover' },
    beforeSave: (d, existing) => {
      if (d.bodyMd !== undefined) d.bodyHtml = renderMarkdown(d.bodyMd);
      const status = d.status ?? existing?.status;
      const at = d.publishedAt !== undefined ? d.publishedAt : existing?.publishedAt;
      if (status === 'published' && !at) d.publishedAt = new Date().toISOString();
      return d;
    },
  }),
);

adminResources.use(
  '/gallery',
  crudRouter({
    path: 'gallery',
    table: 'gallery_items',
    permission: 'gallery:manage',
    schema: z.object({
      type: z.enum(['photo', 'video']),
      category: z.enum(GALLERY_CATEGORIES),
      title: str(200),
      caption: str(1000),
      mediaId: optId,
      posterMediaId: optId,
      videoUrl: str(500).refine((u) => !u || !!toEmbedUrl(u), 'Only YouTube or Vimeo links can be embedded'),
      published: z.boolean().optional(),
      isDemo: z.boolean().optional(),
    }),
    search: ['title', 'caption'],
    orderBy: 't.sort_order, t.id',
    sortable: true,
    filters: { type: 't.type', category: 't.category' },
    mediaFields: { mediaId: 'media', posterMediaId: 'poster' },
  }),
);

adminResources.use(
  '/testimonials',
  crudRouter({
    path: 'testimonials',
    table: 'testimonials',
    permission: 'testimonials:manage',
    schema: z.object({
      guestName: str(120).min(1, 'Guest name is required'),
      country: str(100),
      quote: str(2000).min(1, 'Quote is required'),
      rating: z.number().int().min(1).max(5).nullable().optional(),
      photoMediaId: optId,
      published: z.boolean().optional(),
    }),
    search: ['guest_name', 'quote'],
    orderBy: 't.sort_order, t.id',
    sortable: true,
    mediaFields: { photoMediaId: 'photo' },
  }),
);

adminResources.use(
  '/team',
  crudRouter({
    path: 'team',
    table: 'team_members',
    permission: 'about:manage',
    schema: z.object({
      name: str(120).min(1, 'Name is required'),
      roleTitle: str(120),
      bio: str(2000),
      photoMediaId: optId,
      published: z.boolean().optional(),
      isDemo: z.boolean().optional(),
    }),
    search: ['name', 'role_title'],
    orderBy: 't.sort_order, t.id',
    sortable: true,
    mediaFields: { photoMediaId: 'photo' },
  }),
);

export async function lookupOptions() {
  const [d, p] = await Promise.all([
    query('SELECT id, name FROM destinations ORDER BY sort_order, id'),
    query('SELECT id, title, published FROM packages ORDER BY title'),
  ]);
  return { destinations: d.rows, packages: p.rows };
}
void slugOpt;
