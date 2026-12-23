import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, boot, ensureUser, login, pool, resetContent, Client } from './helpers.js';
import { query } from '../db/pool.js';

let c: Client;
let pkgSlug = '';
let pkgId = 0;
before(async () => {
  await boot();
  await resetContent();
  await ensureUser('enq-content@test.local', 'content_admin');
  await ensureUser('enq-super@test.local', 'super_admin');
  c = await login('enq-content@test.local');
  const p = await c.post('/api/admin/packages', { title: 'Enquiry Package', durationDays: 4, category: 'Cultural Tours', priceOnRequest: true, currency: 'USD', priceNote: '', gallery: [], summary: 'S', description: '', itinerary: [], included: [], excluded: [], travelInfo: '', seoTitle: 'Custom <Title>', seoDescription: 'Custom "desc"', published: true });
  pkgSlug = p.body.item.slug;
  pkgId = p.body.item.id;
  await c.post('/api/admin/packages', { title: 'Secret Draft', durationDays: 4, category: 'Cultural Tours', priceOnRequest: true, currency: 'USD', priceNote: '', gallery: [], summary: '', description: '', itinerary: [], included: [], excluded: [], travelInfo: '', seoTitle: '', seoDescription: '', published: false });
});
after(() => pool.end());

const valid = { fullName: 'Ada Traveller', email: 'ada@example.com', phone: '+44 7000 000000', country: 'UK', travelDates: 'Oct 2026', travellers: 2, message: 'We would like a cultural tour please.' };

test('public enquiry form validates, stores and appears in admin; spam honeypot stores nothing', async () => {
  const bad = await request(app).post('/api/public/enquiries').send({ ...valid, email: 'nope' });
  assert.equal(bad.status, 400);
  assert.ok(bad.body.fieldErrors.email);
  assert.equal((await request(app).post('/api/public/enquiries').send({ ...valid, message: '' })).status, 400);
  assert.equal((await request(app).post('/api/public/enquiries').send({ ...valid, travellers: -3 })).status, 400);
  const ok = await request(app).post('/api/public/enquiries').send({ ...valid, packageId: pkgId, message: '=cmd|"/c calc"!A1 hello there' });
  assert.equal(ok.status, 201);
  const spam = await request(app).post('/api/public/enquiries').send({ ...valid, website: 'http://spam.example' });
  assert.equal(spam.status, 201);
  const list = await c.get('/api/admin/enquiries');
  assert.equal(list.body.total, 1, 'honeypot submission was dropped');
  assert.equal(list.body.items[0].packageTitle, 'Enquiry Package');
  assert.equal(list.body.items[0].status, 'new');
  assert.equal(list.body.counts.new, 1);
  assert.equal((await c.get('/api/admin/dashboard')).body.counts.enquiriesNew, 1);
});

test('enquiry status management, notes, search, CSV export (formula-injection safe), delete', async () => {
  const id = (await c.get('/api/admin/enquiries')).body.items[0].id;
  for (const s of ['contacted', 'in_progress', 'completed']) {
    const r = await c.patch(`/api/admin/enquiries/${id}`, { status: s, adminNotes: 'Called on ' + s });
    assert.equal(r.body.item.status, s);
  }
  assert.equal((await c.patch(`/api/admin/enquiries/${id}`, { status: 'weird' })).status, 400);
  assert.equal((await c.get('/api/admin/enquiries?status=completed')).body.total, 1);
  assert.equal((await c.get('/api/admin/enquiries?status=new')).body.total, 0);
  assert.equal((await c.get('/api/admin/enquiries?q=ada')).body.total, 1);
  const csv = await c.get('/api/admin/enquiries/export.csv');
  assert.match(csv.headers['content-type'], /text\/csv/);
  assert.match(csv.text, /Ada Traveller/);
  assert.match(csv.text, /"'=cmd/, 'leading = is neutralised');
  assert.equal((await c.del(`/api/admin/enquiries/${id}`)).status, 200);
  assert.equal((await c.get('/api/admin/enquiries')).body.total, 0);
});

test('SEO: sitemap lists only published pages; robots.txt hides admin', async () => {
  const sm = await request(app).get('/sitemap.xml');
  assert.equal(sm.status, 200);
  assert.match(sm.headers['content-type'], /xml/);
  assert.ok(sm.text.includes(`https://example.test/packages/${pkgSlug}`));
  assert.ok(!sm.text.includes('secret-draft'), 'draft package not in sitemap');
  assert.ok(sm.text.includes('<loc>https://example.test/about</loc>'));
  const rb = await request(app).get('/robots.txt');
  assert.match(rb.text, /Disallow: \/admin/);
  assert.match(rb.text, /Sitemap: https:\/\/example\.test\/sitemap\.xml/);
});

test('SEO: HTML shell has per-page title, description, canonical, Open Graph and JSON-LD (escaped)', async () => {
  const pkg = await request(app).get(`/packages/${pkgSlug}`);
  assert.equal(pkg.status, 200);
  assert.match(pkg.text, /<title>Custom &lt;Title&gt; \| North Star Travel<\/title>/);
  assert.match(pkg.text, /<meta name="description" content="Custom &quot;desc&quot;"/);
  assert.match(pkg.text, /<link rel="canonical" href="https:\/\/example\.test\/packages\/enquiry-package"/);
  assert.match(pkg.text, /property="og:title"/);
  assert.match(pkg.text, /"@type":"TouristTrip"/);
  const home = await request(app).get('/');
  assert.match(home.text, /"@type":"TravelAgency"/);
  const draft = await request(app).get('/packages/secret-draft');
  assert.equal(draft.status, 404);
  assert.match(draft.text, /noindex/);
  const admin = await request(app).get('/admin/login');
  assert.match(admin.text, /noindex,nofollow/);
  const unknown = await request(app).get('/definitely/not/here');
  assert.equal(unknown.status, 404);
});

test('security headers: CSP, nosniff, no x-powered-by', async () => {
  const r = await request(app).get('/');
  assert.match(r.headers['content-security-policy'], /default-src 'self'/);
  assert.match(r.headers['content-security-policy'], /object-src 'none'/);
  assert.equal(r.headers['x-content-type-options'], 'nosniff');
  assert.equal(r.headers['x-powered-by'], undefined);
  assert.equal((await request(app).get('/api/health')).body.ok, true);
});

test('SQL injection attempts in search/filter parameters are harmless', async () => {
  const evil = "' OR 1=1; DROP TABLE packages; --";
  assert.equal((await request(app).get('/api/public/packages').query({ category: evil, destination: evil, q: evil })).status, 200);
  assert.equal((await c.get('/api/admin/packages?q=' + encodeURIComponent(evil))).status, 200);
  assert.equal((await c.get('/api/admin/enquiries?q=' + encodeURIComponent(evil))).status, 200);
  assert.equal((await query('SELECT count(*) n FROM packages')).rows[0].n, 2);
});
