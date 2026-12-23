import fs from 'node:fs';
import path from 'node:path';
import { Request, Response } from 'express';
import { config } from '../config.js';
import { query } from '../db/pool.js';
import { getSetting } from './settings.js';
import { getMediaMap } from './media.js';
import { escapeHtml } from './util.js';
import { plainText } from './markdown.js';

interface Meta {
  title: string;
  description: string;
  image?: string;
  type?: 'website' | 'article';
  jsonLd?: object[];
  noindex?: boolean;
  status?: number;
}

const abs = (u?: string | null) => (u ? (/^https?:\/\//.test(u) ? u : config.publicUrl + u) : undefined);

async function metaFor(pathname: string): Promise<Meta> {
  const [seo, site, contact] = await Promise.all([getSetting('seo'), getSetting('site'), getSetting('contact')]);
  const siteName = site.siteName;
  const mk = (t: string) => (t ? seo.titleTemplate.replace('%s', t) : seo.defaultTitle);
  const defaultImgMap = await getMediaMap([seo.ogImageMediaId]);
  const defaultImage = seo.ogImageMediaId ? defaultImgMap.get(seo.ogImageMediaId)?.url : undefined;
  const base: Meta = { title: seo.defaultTitle, description: seo.defaultDescription, image: abs(defaultImage), type: 'website' };

  const seg = pathname.split('/').filter(Boolean);
  const pageKey = seg.length === 0 ? 'home' : seg[0];
  const page = seo.pages[pageKey];

  const orgLd = {
    '@context': 'https://schema.org',
    '@type': 'TravelAgency',
    name: siteName,
    url: config.publicUrl,
    description: seo.defaultDescription,
    ...(contact.email ? { email: contact.email } : {}),
    ...(contact.phone && !contact.phone.startsWith('[') ? { telephone: contact.phone } : {}),
    areaServed: 'Bhutan',
    sameAs: Object.values(contact.social).filter(Boolean),
  };

  if (seg.length === 0) {
    const hp = await getSetting('homepage');
    const m = await getMediaMap([hp.hero.slides[0]?.mediaId]);
    const hero = hp.hero.slides[0]?.mediaId ? m.get(hp.hero.slides[0].mediaId)?.url : undefined;
    return {
      ...base,
      title: page?.title ? mk(page.title) : seo.defaultTitle,
      description: page?.description || base.description,
      image: abs(hero) ?? base.image,
      jsonLd: [orgLd, { '@context': 'https://schema.org', '@type': 'WebSite', name: siteName, url: config.publicUrl }],
    };
  }

  if (seg.length === 2) {
    const [kind, slug] = seg;
    if (kind === 'packages') {
      const { rows } = await query(`SELECT p.*, d.name AS dname FROM packages p LEFT JOIN destinations d ON d.id=p.destination_id WHERE p.slug=$1 AND p.published`, [slug]);
      const p = rows[0];
      if (p) {
        const img = (await getMediaMap([p.cover_media_id])).get(p.cover_media_id)?.url;
        const desc = p.seo_description || plainText(p.summary || p.description);
        return {
          title: mk(p.seo_title || p.title),
          description: desc,
          image: abs(img) ?? base.image,
          jsonLd: [
            {
              '@context': 'https://schema.org',
              '@type': 'TouristTrip',
              name: p.title,
              description: desc,
              touristType: p.category,
              ...(img ? { image: abs(img) } : {}),
              provider: { '@type': 'TravelAgency', name: siteName, url: config.publicUrl },
              ...(p.price && !p.price_on_request
                ? { offers: { '@type': 'Offer', price: String(p.price), priceCurrency: p.currency, url: `${config.publicUrl}/packages/${p.slug}`, availability: 'https://schema.org/InStock' } }
                : {}),
            },
          ],
        };
      }
    } else if (kind === 'destinations') {
      const { rows } = await query(`SELECT * FROM destinations WHERE slug=$1 AND published`, [slug]);
      const d = rows[0];
      if (d) {
        const img = (await getMediaMap([d.cover_media_id])).get(d.cover_media_id)?.url;
        const desc = d.seo_description || plainText(d.intro);
        return {
          title: mk(d.seo_title || `${d.name}, Bhutan`),
          description: desc,
          image: abs(img) ?? base.image,
          jsonLd: [{ '@context': 'https://schema.org', '@type': 'TouristDestination', name: d.name, description: desc, ...(img ? { image: abs(img) } : {}), containedInPlace: { '@type': 'Country', name: 'Bhutan' } }],
        };
      }
    } else if (kind === 'news') {
      const { rows } = await query(`SELECT * FROM news WHERE slug=$1 AND status='published' AND published_at <= now()`, [slug]);
      const n = rows[0];
      if (n) {
        const img = (await getMediaMap([n.cover_media_id])).get(n.cover_media_id)?.url;
        const desc = n.seo_description || n.excerpt || plainText(n.body_md);
        return {
          title: mk(n.seo_title || n.title),
          description: desc,
          image: abs(img) ?? base.image,
          type: 'article',
          jsonLd: [
            {
              '@context': 'https://schema.org',
              '@type': 'NewsArticle',
              headline: n.title,
              description: desc,
              datePublished: n.published_at,
              dateModified: n.updated_at,
              ...(img ? { image: abs(img) } : {}),
              publisher: { '@type': 'Organization', name: siteName },
            },
          ],
        };
      }
    }
    return { ...base, title: mk('Page not found'), noindex: true, status: 404 };
  }

  const known = ['about', 'destinations', 'packages', 'offers', 'gallery', 'news', 'contact'];
  if (seg.length === 1 && known.includes(seg[0])) {
    return { ...base, title: mk(page?.title ?? ''), description: page?.description || base.description };
  }
  return { ...base, title: mk('Page not found'), noindex: true, status: 404 };
}

function headTags(m: Meta, pathname: string, verification: string, siteName: string): string {
  const url = config.publicUrl + (pathname === '/' ? '' : pathname.replace(/\/$/, ''));
  const t = escapeHtml(m.title);
  const d = escapeHtml(m.description);
  const out = [
    `<title>${t}</title>`,
    `<meta name="description" content="${d}" />`,
    `<link rel="canonical" href="${escapeHtml(url || config.publicUrl)}" />`,
    m.noindex ? `<meta name="robots" content="noindex" />` : '',
    verification ? `<meta name="google-site-verification" content="${escapeHtml(verification)}" />` : '',
    `<meta property="og:site_name" content="${escapeHtml(siteName)}" />`,
    `<meta property="og:type" content="${m.type ?? 'website'}" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    `<meta property="og:url" content="${escapeHtml(url || config.publicUrl)}" />`,
    m.image ? `<meta property="og:image" content="${escapeHtml(m.image)}" />` : '',
    `<meta name="twitter:card" content="${m.image ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${t}" />`,
    `<meta name="twitter:description" content="${d}" />`,
    m.image ? `<meta name="twitter:image" content="${escapeHtml(m.image)}" />` : '',
    ...(m.jsonLd ?? []).map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`),
  ];
  return out.filter(Boolean).join('\n    ');
}

let template: string | null = null;
function getTemplate() {
  if (template === null || !config.isProd) {
    const f = path.join(config.clientDist, 'index.html');
    template = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
  }
  return template;
}

/** Serves the SPA shell with per-page <title>, meta description, Open Graph tags and JSON-LD filled in from the database. */
export async function serveApp(req: Request, res: Response) {
  const tpl = getTemplate();
  if (!tpl) {
    return res.status(503).type('text/plain').send('The web client has not been built yet. Run "npm run build" (or "npm run dev" for development).');
  }
  const pathname = decodeURIComponent(req.path);
  let html = tpl;
  let status = 200;
  try {
    const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
    if (isAdmin) {
      html = tpl.replace('<!--app-head-->', `<title>Admin – North Star Travel</title><meta name="robots" content="noindex,nofollow" />`);
    } else {
      const [meta, seo, site] = await Promise.all([metaFor(pathname), getSetting('seo'), getSetting('site')]);
      status = meta.status ?? 200;
      html = tpl.replace('<!--app-head-->', headTags(meta, pathname, seo.googleSiteVerification, site.siteName));
    }
  } catch (e) {
    html = tpl.replace('<!--app-head-->', '<title>North Star Travel</title>');
  }
  res.status(status).setHeader('Cache-Control', 'no-cache').type('html').send(html);
}

export async function sitemap(_req: Request, res: Response) {
  const u = (p: string, lastmod?: Date | string | null, prio = '0.6') =>
    `<url><loc>${escapeHtml(config.publicUrl + p)}</loc>${lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : ''}<priority>${prio}</priority></url>`;
  const urls = [u('/', null, '1.0'), ...['about', 'destinations', 'packages', 'offers', 'gallery', 'news', 'contact'].map((s) => u('/' + s, null, '0.7'))];
  const [d, p, n] = await Promise.all([
    query('SELECT slug, updated_at FROM destinations WHERE published ORDER BY sort_order'),
    query('SELECT slug, updated_at FROM packages WHERE published ORDER BY id'),
    query(`SELECT slug, updated_at FROM news WHERE status='published' AND published_at <= now() ORDER BY published_at DESC`),
  ]);
  d.rows.forEach((r) => urls.push(u(`/destinations/${r.slug}`, r.updated_at, '0.8')));
  p.rows.forEach((r) => urls.push(u(`/packages/${r.slug}`, r.updated_at, '0.9')));
  n.rows.forEach((r) => urls.push(u(`/news/${r.slug}`, r.updated_at, '0.5')));
  res.type('application/xml').setHeader('Cache-Control', 'public, max-age=3600').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
}

export function robots(_req: Request, res: Response) {
  res.type('text/plain').setHeader('Cache-Control', 'public, max-age=3600').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${config.publicUrl}/sitemap.xml\n`);
}
