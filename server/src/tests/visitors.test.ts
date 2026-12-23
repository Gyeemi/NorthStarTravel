import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, boot, ensureUser, login, pool, resetContent, Client } from './helpers.js';
import { query } from '../db/pool.js';

let c: Client;
const UA_DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36';
const UA_PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
const hit = (path: string, o: { ip?: string; ua?: string; referrer?: string; country?: string; dnt?: boolean } = {}) => {
  const r = request(app).post('/api/public/hit').set('X-Forwarded-For', o.ip ?? '10.0.0.1').set('User-Agent', o.ua ?? UA_DESKTOP);
  if (o.country) r.set('CF-IPCountry', o.country);
  if (o.dnt) r.set('DNT', '1');
  return r.send({ path, referrer: o.referrer });
};

before(async () => {
  await boot();
  await resetContent();
  await ensureUser('stats-super@test.local', 'super_admin');
  c = await login('stats-super@test.local');
  const d = await c.post('/api/admin/destinations', { name: 'Paro', tagline: '', intro: '', experiences: [], bestTime: '', altitude: '', seoTitle: '', seoDescription: '', published: true });
  await c.post('/api/admin/packages', { title: 'Popular Tour', destinationId: d.body.item.id, durationDays: 4, category: 'Cultural Tours', priceOnRequest: true, currency: 'USD', priceNote: '', gallery: [], summary: '', description: '', itinerary: [], included: [], excluded: [], travelInfo: '', seoTitle: '', seoDescription: '', published: true });
});
after(() => pool.end());

test('page views vs unique visitors, refresh dedupe, bots and privacy signals', async () => {
  assert.equal((await hit('/')).status, 204);
  assert.equal((await hit('/')).status, 204); // immediate refresh -> ignored (not a new view)
  await new Promise((r) => setTimeout(r, 3200));
  await hit('/'); // genuine second view, same visitor
  await hit('/packages/popular-tour', { referrer: 'https://www.google.com/search?q=bhutan', country: 'DE' });
  await hit('/packages/popular-tour', { ip: '10.0.0.2', ua: UA_PHONE, referrer: 'https://example.test/packages', country: 'US' });
  await hit('/news', { ip: '10.0.0.2', ua: UA_PHONE });
  // not counted:
  await hit('/', { ua: 'Googlebot/2.1 (+http://www.google.com/bot.html)', ip: '10.0.0.9' });
  await hit('/admin/dashboard', { ip: '10.0.0.8' });
  await hit('/api/admin/media', { ip: '10.0.0.8' });
  await hit('/', { ip: '10.0.0.7', dnt: true });
  const { rows } = await query('SELECT count(*) AS views, count(DISTINCT visitor_hash) AS visitors FROM pageviews');
  assert.equal(rows[0].views, 5);
  assert.equal(rows[0].visitors, 2);
});

test('stored analytics rows contain no IP address or raw user-agent', async () => {
  const cols = (await query(`SELECT column_name FROM information_schema.columns WHERE table_name='pageviews'`)).rows.map((r) => r.column_name);
  for (const bad of ['ip', 'ip_address', 'user_agent', 'ua', 'cookie']) assert.ok(!cols.includes(bad), bad);
  const r = await query('SELECT visitor_hash FROM pageviews LIMIT 1');
  assert.match(r.rows[0].visitor_hash, /^[0-9a-f]{32}$/);
  assert.ok(!r.rows[0].visitor_hash.includes('10.0.0.1'));
});

test('dashboard report is computed from stored data (cards, series, top pages, packages, referrers, devices, countries)', async () => {
  const r = await c.get('/api/admin/analytics');
  assert.equal(r.status, 200);
  const { cards, series, topPages, topPackages, referrers, devices, countries, range } = r.body;
  assert.equal(cards.totalViews, 5);
  assert.equal(cards.uniqueVisitors, 2);
  assert.equal(cards.visitorsToday, 2);
  assert.equal(cards.visitorsThisMonth, 2);
  assert.equal(range.views, 5);
  assert.equal(series.length, 30, 'one point per day, zero-filled');
  const last = series[series.length - 1];
  assert.equal(last.views, 5);
  assert.equal(last.visitors, 2);
  const pagesByPath = Object.fromEntries(topPages.map((x: any) => [x.path, x.views]));
  assert.deepEqual(pagesByPath, { '/': 2, '/packages/popular-tour': 2, '/news': 1 });
  assert.equal(topPackages[0].title, 'Popular Tour');
  assert.equal(topPackages[0].views, 2);
  const ref = Object.fromEntries(referrers.map((x: any) => [x.source, x.views]));
  assert.equal(ref['google.com'], 1);
  assert.equal(ref['Direct'], 4, 'same-site referrer is not an external referral');
  const dev = Object.fromEntries(devices.map((x: any) => [x.device, x.visitors]));
  assert.deepEqual(dev, { desktop: 1, mobile: 1 });
  const ctry = Object.fromEntries(countries.map((x: any) => [x.country, x.visitors]));
  assert.equal(ctry['DE'], 1);
  assert.equal(ctry['US'], 1);
});

test('date range filtering and weekly/monthly/yearly grouping', async () => {
  const y = await c.get('/api/admin/analytics?from=2020-01-01&to=2020-01-31');
  assert.equal(y.body.range.views, 0);
  assert.equal(y.body.series.length, 31);
  // plant historical data and check aggregation levels
  await query(`INSERT INTO pageviews(day, ts, path, page_type, visitor_hash, device) VALUES
    ('2025-03-03','2025-03-03T05:00:00Z','/','home','aaa','desktop'),('2025-03-04','2025-03-04T05:00:00Z','/','home','aaa','desktop'),
    ('2025-03-04','2025-03-04T06:00:00Z','/about','about','bbb','mobile'),('2025-04-10','2025-04-10T05:00:00Z','/','home','ccc','desktop')`);
  const week = await c.get('/api/admin/analytics?from=2025-03-03&to=2025-03-09&granularity=week');
  assert.equal(week.body.series.length, 1);
  assert.equal(week.body.series[0].views, 3);
  assert.equal(week.body.series[0].visitors, 3, 'unique per day: aaa(day1), aaa(day2), bbb');
  const month = await c.get('/api/admin/analytics?from=2025-01-01&to=2025-12-31&granularity=month');
  assert.equal(month.body.series.length, 12);
  assert.equal(month.body.series[2].views, 3);
  assert.equal(month.body.series[3].views, 1);
  const year = await c.get('/api/admin/analytics?from=2024-01-01&to=2025-12-31&granularity=year');
  assert.deepEqual(year.body.series.map((s: any) => s.views), [0, 4]);
  assert.equal((await c.get('/api/admin/analytics?from=2025-05-01&to=2025-04-01')).status, 400);
  assert.equal((await c.get('/api/admin/analytics?from=garbage')).status, 400);
});

test('analytics can be switched off in website settings', async () => {
  const site = (await c.get('/api/admin/settings/site')).body.value;
  await c.put('/api/admin/settings/site', { ...site, analyticsEnabled: false });
  const before = (await query('SELECT count(*) n FROM pageviews')).rows[0].n;
  await hit('/about', { ip: '10.9.9.9' });
  assert.equal((await query('SELECT count(*) n FROM pageviews')).rows[0].n, before);
  await c.put('/api/admin/settings/site', { ...site, analyticsEnabled: true });
});
