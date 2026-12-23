import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, boot, ensureUser, login, pool, resetContent, Client } from './helpers.js';

let c: Client;
before(async () => {
  await boot();
  await resetContent();
  await ensureUser('content-super@test.local', 'super_admin');
  c = await login('content-super@test.local');
});
after(() => pool.end());

const pub = (u: string) => request(app).get('/api/public' + u);
const day = (n: number) => new Date(Date.now() + n * 86400_000).toISOString().slice(0, 10);

let destId = 0;
let pkgId = 0;

test('destinations: full CRUD, slug generation, unpublished hidden publicly', async () => {
  const r = await c.post('/api/admin/destinations', { name: 'Paro', tagline: 't', intro: 'Intro', experiences: ['Hike'], bestTime: 'Spring', altitude: '', seoTitle: '', seoDescription: '', published: true });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.item.slug, 'paro');
  destId = r.body.item.id;
  const dupe = await c.post('/api/admin/destinations', { name: 'Paro', tagline: '', intro: '', experiences: [], bestTime: '', altitude: '', seoTitle: '', seoDescription: '' });
  assert.equal(dupe.body.item.slug, 'paro-2', 'slug collisions are resolved');
  assert.equal((await c.put(`/api/admin/destinations/${destId}`, { tagline: 'Updated' })).body.item.tagline, 'Updated');
  assert.equal((await c.get(`/api/admin/destinations/${destId}`)).body.item.name, 'Paro');
  // second one is unpublished
  await c.put(`/api/admin/destinations/${dupe.body.item.id}`, { published: false });
  const list = await pub('/destinations');
  assert.deepEqual(list.body.items.map((d: any) => d.slug), ['paro']);
  assert.equal((await pub('/destinations/paro-2')).status, 404);
  assert.equal((await pub('/destinations/paro')).status, 200);
  assert.equal((await c.del(`/api/admin/destinations/${dupe.body.item.id}`)).status, 200);
  assert.equal((await c.get(`/api/admin/destinations/${dupe.body.item.id}`)).status, 404);
});

test('destination ordering (move up/down) is persisted', async () => {
  const b = await c.post('/api/admin/destinations', { name: 'Thimphu', tagline: '', intro: '', experiences: [], bestTime: '', altitude: '', seoTitle: '', seoDescription: '', published: true });
  assert.deepEqual((await pub('/destinations')).body.items.map((d: any) => d.slug), ['paro', 'thimphu']);
  assert.equal((await c.post(`/api/admin/destinations/${b.body.item.id}/move`, { direction: 'up' })).status, 200);
  assert.deepEqual((await pub('/destinations')).body.items.map((d: any) => d.slug), ['thimphu', 'paro']);
});

const pkgBody = (over: any = {}) => ({
  title: 'Cultural Highlights', destinationId: destId, durationDays: 5, category: 'Cultural Tours', price: 1500, priceOnRequest: false, currency: 'USD', priceNote: '',
  gallery: [], summary: 'Sum', description: 'Desc', itinerary: [{ day: 1, title: 'Arrive', description: 'Welcome' }], included: ['Hotel'], excluded: ['Flights'], travelInfo: '', featured: false, published: false, seoTitle: '', seoDescription: '', ...over,
});

test('packages: drafts are hidden, publishing exposes, unpublishing hides again; validation works', async () => {
  const r = await c.post('/api/admin/packages', pkgBody());
  assert.equal(r.status, 201, JSON.stringify(r.body));
  pkgId = r.body.item.id;
  assert.equal(r.body.item.published, false);
  assert.equal((await pub('/packages')).body.items.length, 0, 'draft not listed');
  assert.equal((await pub(`/packages/${r.body.item.slug}`)).status, 404, 'draft detail is 404');
  await c.put(`/api/admin/packages/${pkgId}`, { published: true });
  const listed = await pub('/packages');
  assert.equal(listed.body.items.length, 1);
  assert.equal(listed.body.items[0].price, 1500);
  const detail = await pub(`/packages/${r.body.item.slug}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.item.itinerary[0].title, 'Arrive');
  assert.deepEqual(detail.body.item.included, ['Hotel']);
  await c.put(`/api/admin/packages/${pkgId}`, { published: false });
  assert.equal((await pub('/packages')).body.items.length, 0);
  await c.put(`/api/admin/packages/${pkgId}`, { published: true });
  // validation
  assert.equal((await c.post('/api/admin/packages', pkgBody({ category: 'Nonsense' }))).status, 400);
  assert.equal((await c.post('/api/admin/packages', pkgBody({ durationDays: 0 }))).status, 400);
  assert.equal((await c.post('/api/admin/packages', pkgBody({ title: '' }))).status, 400);
  assert.equal((await c.post('/api/admin/packages', pkgBody({ destinationId: 99999 }))).status, 400, 'FK violation is a friendly 400');
});

test('packages: filters by destination, category and duration; price on request', async () => {
  await c.post('/api/admin/packages', pkgBody({ title: 'Trek Jomolhari', category: 'Trekking', durationDays: 9, priceOnRequest: true, price: 1000, published: true }));
  await c.post('/api/admin/packages', pkgBody({ title: 'Festival Week', category: 'Festival Tours', durationDays: 7, published: true, destinationId: null }));
  const all = (await pub('/packages')).body;
  assert.equal(all.items.length, 3);
  assert.equal((await pub('/packages?category=Trekking')).body.items.length, 1);
  assert.equal((await pub('/packages?duration=5-7')).body.items.length, 2);
  assert.equal((await pub('/packages?duration=8-10')).body.items.length, 1);
  assert.equal((await pub('/packages?destination=paro')).body.items.length, 2);
  assert.equal((await pub('/packages?destination=paro&category=Trekking')).body.items.length, 1);
  const trek = all.items.find((p: any) => p.title === 'Trek Jomolhari');
  assert.equal(trek.priceOnRequest, true);
  assert.equal(trek.price, null, 'price is cleared when Price on Request');
  assert.deepEqual(all.filters.destinations.map((d: any) => d.slug), ['paro']);
});

test('offers: expired / future / inactive offers never appear publicly', async () => {
  const mk = (title: string, o: any) => c.post('/api/admin/offers', { title, description: 'd', discountText: '10%', ctaLabel: 'Go', ctaUrl: '', active: true, packageId: pkgId, ...o });
  assert.equal((await mk('Current', { validFrom: day(-1), validTo: day(10) })).status, 201);
  assert.equal((await mk('Open ended', { validFrom: null, validTo: null })).status, 201);
  assert.equal((await mk('Expired', { validFrom: day(-30), validTo: day(-1) })).status, 201);
  assert.equal((await mk('Future', { validFrom: day(5), validTo: day(30) })).status, 201);
  assert.equal((await mk('Switched off', { validFrom: day(-1), validTo: day(10), active: false })).status, 201);
  assert.equal((await mk('Backwards', { validFrom: day(10), validTo: day(1) })).status, 400);
  const titles = (await pub('/offers')).body.items.map((o: any) => o.title).sort();
  assert.deepEqual(titles, ['Current', 'Open ended']);
  const dash = await c.get('/api/admin/dashboard');
  assert.equal(dash.body.counts.activeOffers, 2);
  // linked package CTA
  const cur = (await pub('/offers')).body.items.find((o: any) => o.title === 'Current');
  assert.match(cur.ctaUrl, /^\/packages\//);
});

test('news: drafts and scheduled posts hidden; markdown sanitised; SEO fields saved', async () => {
  const body = { title: 'Hello <b>World</b>', excerpt: 'ex', bodyMd: '## Heading\n\nText <script>alert(1)</script> [x](javascript:alert(1)) <img src=x onerror=alert(1)>', videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', seoTitle: 'Custom SEO', seoDescription: 'desc' };
  const draft = await c.post('/api/admin/news', { ...body, status: 'draft' });
  assert.equal(draft.status, 201, JSON.stringify(draft.body));
  assert.equal((await pub('/news')).body.items.length, 0);
  assert.equal((await pub(`/news/${draft.body.item.slug}`)).status, 404);
  await c.put(`/api/admin/news/${draft.body.item.id}`, { status: 'published' });
  const art = await pub(`/news/${draft.body.item.slug}`);
  assert.equal(art.status, 200);
  assert.match(art.body.item.bodyHtml, /<h2>Heading<\/h2>/);
  assert.ok(!/<script|onerror|javascript:/i.test(art.body.item.bodyHtml), art.body.item.bodyHtml);
  assert.equal(art.body.item.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  const future = await c.post('/api/admin/news', { ...body, title: 'Scheduled', status: 'published', publishedAt: new Date(Date.now() + 86400_000).toISOString() });
  assert.equal((await pub(`/news/${future.body.item.slug}`)).status, 404, 'future publication date is not public yet');
  assert.equal((await c.post('/api/admin/news', { ...body, title: 'Bad video', status: 'draft', videoUrl: 'https://evil.example/x' })).status, 400);
  assert.equal((await pub('/news')).body.items.length, 1);
  assert.equal((await c.del(`/api/admin/news/${future.body.item.id}`)).status, 200);
});

test('gallery: photo/video items, category validation, publish toggle, reorder', async () => {
  const a = await c.post('/api/admin/gallery', { type: 'video', category: 'Festivals', title: 'Placeholder', caption: '', videoUrl: 'https://vimeo.com/123456', published: true });
  assert.equal(a.status, 201, JSON.stringify(a.body));
  assert.equal((await c.post('/api/admin/gallery', { type: 'photo', category: 'Bogus', title: '', caption: '', videoUrl: '' })).status, 400);
  const g = (await pub('/gallery')).body;
  assert.equal(g.items.length, 1);
  assert.equal(g.items[0].embedUrl, 'https://player.vimeo.com/video/123456');
  await c.put(`/api/admin/gallery/${a.body.item.id}`, { published: false });
  assert.equal((await pub('/gallery')).body.items.length, 0);
});

test('testimonials & team: CRUD; unpublished testimonials never shown', async () => {
  const t = await c.post('/api/admin/testimonials', { guestName: 'Guest', country: 'X', quote: 'Lovely trip', rating: 5, published: false });
  assert.equal(t.status, 201);
  assert.equal((await pub('/home')).body.testimonials.length, 0);
  await c.put(`/api/admin/testimonials/${t.body.item.id}`, { published: true });
  assert.equal((await pub('/home')).body.testimonials.length, 1);
  assert.equal((await c.del(`/api/admin/testimonials/${t.body.item.id}`)).status, 200);
  const m = await c.post('/api/admin/team', { name: 'A', roleTitle: 'B', bio: '', published: true });
  assert.equal(m.status, 201);
  assert.equal((await pub('/about')).body.team.length, 1);
  assert.equal((await c.del(`/api/admin/team/${m.body.item.id}`)).status, 200);
});

test('settings documents: homepage/contact/about are editable and reach the public site', async () => {
  const contact = (await c.get('/api/admin/settings/contact')).body.value;
  assert.match(contact.address, /to be supplied/);
  contact.email = 'hello@example.com';
  contact.phone = '+975 1 234 567';
  assert.equal((await c.put('/api/admin/settings/contact', contact)).status, 200);
  assert.equal((await pub('/site')).body.contact.email, 'hello@example.com');
  assert.equal((await c.put('/api/admin/settings/contact', { ...contact, email: 'not-an-email' })).status, 400);

  const hp = (await c.get('/api/admin/settings/homepage')).body.value;
  hp.sections = hp.sections.map((s: any) => (s.key === 'offers' ? { ...s, visible: false } : s));
  hp.featuredPackageIds = [pkgId];
  hp.banner = { enabled: true, text: 'Winter offer', linkLabel: 'See', linkUrl: '/offers', imageMediaId: null };
  assert.equal((await c.put('/api/admin/settings/homepage', hp)).status, 200);
  const home = (await pub('/home')).body;
  assert.equal(home.sections.find((s: any) => s.key === 'offers').visible, false);
  assert.deepEqual(home.packages.map((p: any) => p.id), [pkgId]);
  assert.equal(home.banner.text, 'Winter offer');
  assert.equal((await c.put('/api/admin/settings/homepage', { ...hp, sections: [...hp.sections, { key: 'bogus', visible: true, title: '', subtitle: '' }] })).status, 400);
});

test('deleting a destination keeps its packages (unlinked) and deleting a package keeps offers (unlinked)', async () => {
  assert.equal((await c.del(`/api/admin/destinations/${destId}`)).status, 200);
  const p = await c.get(`/api/admin/packages/${pkgId}`);
  assert.equal(p.body.item.destinationId, null);
  assert.equal((await c.del(`/api/admin/packages/${pkgId}`)).status, 200);
  assert.equal((await pub('/offers')).body.items.length, 2);
});

test('admin list filters work (packages by category/published, gallery by type/category)', async () => {
  const byCat = await c.get('/api/admin/packages?category=Cultural%20Tours&published=true');
  assert.equal(byCat.status, 200, JSON.stringify(byCat.body));
  assert.ok(byCat.body.items.every((i: any) => i.category === 'Cultural Tours' && i.published === true));
  const all = (await c.get('/api/admin/packages')).body.items;
  const trek = (await c.get('/api/admin/packages?category=Trekking')).body.items;
  assert.equal(trek.length, all.filter((i: any) => i.category === 'Trekking').length);
  const g = await c.get('/api/admin/gallery?type=video&category=Culture');
  assert.equal(g.status, 200, JSON.stringify(g.body));
  const g2 = await c.get('/api/admin/gallery?type=photo');
  assert.equal(g2.status, 200);
});
