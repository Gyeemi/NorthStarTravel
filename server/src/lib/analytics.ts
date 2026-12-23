import crypto from 'node:crypto';
import { Request } from 'express';
import { config } from '../config.js';
import { query } from '../db/pool.js';
import { getSetting } from './settings.js';

const BOT_RE = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|httpclient|axios|go-http|java\//i;

export function deviceFromUA(ua: string): 'mobile' | 'tablet' | 'desktop' {
  if (/ipad|tablet|kindle|silk|playbook|(android(?!.*mobile))/i.test(ua)) return 'tablet';
  if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua)) return 'mobile';
  return 'desktop';
}

/** Today's date (YYYY-MM-DD) in the configured reporting time zone. */
export function localDay(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: config.analytics.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/**
 * Privacy-conscious visitor id: HMAC of (IP + user-agent) with a salt that rotates every day.
 * Nothing is stored that could identify a person, and a visitor cannot be linked across days.
 */
export function visitorHash(ip: string, ua: string, day: string): string {
  const dailyKey = crypto.createHmac('sha256', config.analytics.salt).update(`day:${day}`).digest();
  return crypto.createHmac('sha256', dailyKey).update(`${ip}|${ua}`).digest('hex').slice(0, 32);
}

interface PageInfo {
  pageType: string;
  refId: number | null;
  refTitle: string | null;
}

async function classify(path: string): Promise<PageInfo> {
  const seg = path.split('/').filter(Boolean);
  if (seg.length === 0) return { pageType: 'home', refId: null, refTitle: 'Home' };
  const [a, b] = seg;
  const lookup = async (table: string, titleCol: string, extra = '') => {
    const { rows } = await query(`SELECT id, ${titleCol} AS title FROM ${table} WHERE slug = $1 ${extra}`, [b]);
    return rows[0] ? { id: rows[0].id as number, title: rows[0].title as string } : null;
  };
  if (a === 'packages' && b) {
    const r = await lookup('packages', 'title', 'AND published');
    return { pageType: 'package', refId: r?.id ?? null, refTitle: r?.title ?? null };
  }
  if (a === 'destinations' && b) {
    const r = await lookup('destinations', 'name', 'AND published');
    return { pageType: 'destination', refId: r?.id ?? null, refTitle: r?.title ?? null };
  }
  if (a === 'news' && b) {
    const r = await lookup('news', 'title', `AND status='published'`);
    return { pageType: 'news', refId: r?.id ?? null, refTitle: r?.title ?? null };
  }
  const known = ['about', 'destinations', 'packages', 'offers', 'gallery', 'news', 'contact'];
  return { pageType: known.includes(a) ? a : 'page', refId: null, refTitle: null };
}

export async function recordHit(req: Request, input: { path: string; referrer?: string }): Promise<'recorded' | 'ignored'> {
  const site = await getSetting('site');
  if (!site.analyticsEnabled) return 'ignored';
  const ua = req.get('user-agent') || '';
  if (!ua || BOT_RE.test(ua)) return 'ignored';
  if (req.get('dnt') === '1' || req.get('sec-gpc') === '1') return 'ignored';

  let path = input.path.split('#')[0].split('?')[0];
  if (!path.startsWith('/') || path.length > 300) return 'ignored';
  if (path.length > 1) path = path.replace(/\/+$/, '');
  if (/^\/(admin|api|uploads)(\/|$)/.test(path)) return 'ignored';

  const day = localDay();
  const vh = visitorHash(req.ip || '', ua, day);

  // Ignore immediate duplicates (double-fired beacons / rapid refresh within 3s).
  const dup = await query(`SELECT 1 FROM pageviews WHERE visitor_hash = $1 AND path = $2 AND ts > now() - interval '3 seconds' LIMIT 1`, [vh, path]);
  if (dup.rows.length) return 'ignored';

  let referrerHost: string | null = null;
  if (input.referrer) {
    try {
      const u = new URL(input.referrer);
      const own = new URL(config.publicUrl).host;
      if (u.host !== own && u.host !== req.get('host') && /^https?:$/.test(u.protocol)) referrerHost = u.host.replace(/^www\./, '').slice(0, 100);
    } catch {
      /* ignore malformed referrer */
    }
  }
  const cc = (req.get(config.analytics.countryHeader) || '').toUpperCase();
  const country = /^[A-Z]{2}$/.test(cc) && cc !== 'XX' && cc !== 'T1' ? cc : null;
  const info = await classify(path);
  await query(
    `INSERT INTO pageviews(day, path, page_type, ref_id, ref_title, visitor_hash, referrer_host, device, country)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [day, path, info.pageType, info.refId, info.refTitle, vh, referrerHost, deviceFromUA(ua), country],
  );
  return 'recorded';
}

export type Granularity = 'day' | 'week' | 'month' | 'year';

export async function analyticsReport(from: string, to: string, granularity: Granularity) {
  const tz = config.analytics.timezone;
  const today = localDay();
  const monthStart = today.slice(0, 8) + '01';
  const num = async (sql: string, p: any[] = []) => (await query(sql, p)).rows[0] as any;

  const totals = await num(`SELECT count(*) AS views, count(DISTINCT (day, visitor_hash)) AS visitors FROM pageviews`);
  const todayR = await num(`SELECT count(*) AS views, count(DISTINCT visitor_hash) AS visitors FROM pageviews WHERE day = $1`, [today]);
  const monthR = await num(`SELECT count(*) AS views, count(DISTINCT (day, visitor_hash)) AS visitors FROM pageviews WHERE day >= $1`, [monthStart]);
  const rangeR = await num(`SELECT count(*) AS views, count(DISTINCT (day, visitor_hash)) AS visitors FROM pageviews WHERE day BETWEEN $1 AND $2`, [from, to]);

  const step = { day: '1 day', week: '1 week', month: '1 month', year: '1 year' }[granularity];
  const series = (
    await query(
      `WITH buckets AS (
         SELECT generate_series(date_trunc('${granularity}', $1::date::timestamp), $2::date::timestamp, interval '${step}')::date AS bucket
       ), agg AS (
         SELECT date_trunc('${granularity}', day::timestamp)::date AS bucket, count(*) AS views, count(DISTINCT (day, visitor_hash)) AS visitors
         FROM pageviews WHERE day BETWEEN $1 AND $2 GROUP BY 1
       )
       SELECT to_char(b.bucket, 'YYYY-MM-DD') AS bucket, coalesce(a.views,0) AS views, coalesce(a.visitors,0) AS visitors
       FROM buckets b LEFT JOIN agg a USING (bucket) ORDER BY b.bucket`,
      [from, to],
    )
  ).rows;

  const rng = `WHERE day BETWEEN $1 AND $2`;
  const top = async (sql: string) => (await query(sql, [from, to])).rows;
  const topPages = await top(`SELECT path, count(*) AS views, count(DISTINCT (day, visitor_hash)) AS visitors FROM pageviews ${rng} GROUP BY path ORDER BY views DESC, path LIMIT 10`);
  const topPackages = await top(`SELECT ref_id AS id, max(ref_title) AS title, count(*) AS views FROM pageviews ${rng} AND page_type = 'package' AND ref_id IS NOT NULL GROUP BY ref_id ORDER BY views DESC LIMIT 10`);
  const referrers = await top(`SELECT coalesce(referrer_host, 'Direct') AS source, count(*) AS views FROM pageviews ${rng} GROUP BY 1 ORDER BY views DESC LIMIT 10`);
  const devices = await top(`SELECT device, count(DISTINCT (day, visitor_hash)) AS visitors FROM pageviews ${rng} GROUP BY device ORDER BY visitors DESC`);
  const countries = await top(`SELECT coalesce(country, 'Unknown') AS country, count(DISTINCT (day, visitor_hash)) AS visitors FROM pageviews ${rng} GROUP BY 1 ORDER BY visitors DESC LIMIT 15`);

  return {
    from,
    to,
    granularity,
    timezone: tz,
    cards: {
      totalViews: totals.views,
      uniqueVisitors: totals.visitors,
      visitorsToday: todayR.visitors,
      viewsToday: todayR.views,
      visitorsThisMonth: monthR.visitors,
      viewsThisMonth: monthR.views,
    },
    range: { views: rangeR.views, visitors: rangeR.visitors },
    series,
    topPages,
    topPackages,
    referrers,
    devices,
    countries,
  };
}
