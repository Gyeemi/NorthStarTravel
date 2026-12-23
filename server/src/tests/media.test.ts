import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import sharp from 'sharp';
import crypto from 'node:crypto';
import { app, boot, ensureUser, login, pool, png, resetContent, Client } from './helpers.js';
import { config } from '../config.js';

let c: Client;
before(async () => {
  await boot();
  await resetContent();
  await ensureUser('media-super@test.local', 'super_admin');
  c = await login('media-super@test.local');
});
after(() => pool.end());

const upload = (buf: Buffer, name: string, client = c) => client.agent.post('/api/admin/media').set('x-csrf-token', client.csrf).attach('files', buf, name);
let imgId = 0;

test('image upload is optimised: WebP, responsive sizes, thumbnail, mobile crop, EXIF stripped', async () => {
  const withExif = await sharp({ create: { width: 2400, height: 1600, channels: 3, background: '#789' } }).withMetadata({ exif: { IFD0: { Copyright: 'secret-gps-owner' } } }).jpeg().toBuffer();
  const r = await upload(withExif, 'My_Big Photo.JPG');
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const item = r.body.items[0];
  imgId = item.id;
  assert.equal(item.kind, 'image');
  assert.equal(item.name, 'My Big Photo');
  assert.ok(item.url.endsWith('.webp'));
  assert.match(item.srcset, /480w/);
  assert.match(item.srcset, /960w/);
  assert.match(item.srcset, /1600w/);
  assert.ok(item.portraitUrl && item.thumbUrl);
  // files are on disk, not in the DB, and publicly served with long cache headers
  const rel = item.url.replace(config.storage.publicBase + '/', '');
  assert.ok(fs.existsSync(path.join(config.storage.uploadDir, rel)));
  const served = await request(app).get(item.url);
  assert.equal(served.status, 200);
  assert.match(served.headers['content-type'], /image\/webp/);
  assert.match(served.headers['cache-control'], /max-age=31536000/);
  const meta = await sharp(served.body).metadata();
  assert.ok(!meta.exif, 'EXIF metadata removed');
  const row = (await pool.query('SELECT pg_column_size(m.*) AS sz FROM media m WHERE id=$1', [imgId])).rows[0];
  assert.ok(row.sz < 2000, 'row holds only metadata, not file bytes');
});

test('uploads: multiple files at once, rename, alt text, search and filter', async () => {
  const r = await c.agent.post('/api/admin/media').set('x-csrf-token', c.csrf).attach('files', await png(800, 600), 'one.png').attach('files', await png(900, 600, '#a33'), 'two.png');
  assert.equal(r.status, 201);
  assert.equal(r.body.items.length, 2);
  const id = r.body.items[0].id;
  const ren = await c.patch(`/api/admin/media/${id}`, { name: 'Renamed Sunrise', altText: 'A sunrise over Paro' });
  assert.equal(ren.body.item.name, 'Renamed Sunrise');
  assert.equal(ren.body.item.alt, 'A sunrise over Paro');
  assert.equal((await c.get('/api/admin/media?q=sunrise')).body.items.length, 1);
  assert.equal((await c.get('/api/admin/media?kind=video')).body.items.length, 0);
  assert.equal((await c.get('/api/admin/media?kind=image')).body.items.length, 3);
});

test('uploads: rejects disguised files, wrong types and oversize files with clear messages', async () => {
  const fake = await upload(Buffer.from('MZ this is an executable pretending to be a picture'), 'virus.jpg');
  assert.equal(fake.status, 400);
  assert.match(fake.body.errors[0].error, /do not match|could not be read/i);
  const wrongExt = await upload(await png(), 'doc.pdf');
  assert.equal(wrongExt.status, 400);
  assert.match(wrongExt.body.errors[0].error, /Unsupported/);
  const svg = await upload(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'x.svg');
  assert.equal(svg.status, 400);
  const big = await sharp({ create: { width: 2500, height: 2500, channels: 3, noise: { type: 'gaussian', mean: 128, sigma: 60 } } }).png().toBuffer();
  assert.ok(big.length > 1024 * 1024, 'test image should exceed the 1 MB test limit');
  const tooBig = await upload(big, 'big.png');
  assert.equal(tooBig.status, 400);
  assert.match(tooBig.body.errors[0].error, /too large/i);
});

test('video upload (MP4 / WEBM) is stored as-is and streamable', async () => {
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(8), Buffer.alloc(2000, 7)]);
  const r = await upload(mp4, 'clip.mp4');
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.items[0].kind, 'video');
  assert.equal(r.body.items[0].mime, 'video/mp4');
  const range = await request(app).get(r.body.items[0].url).set('Range', 'bytes=0-99');
  assert.equal(range.status, 206, 'HTTP range requests supported for video seeking');
  const webm = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(500, 1)]);
  assert.equal((await upload(webm, 'clip.webm')).body.items[0].mime, 'video/webm');
});

test('media in use cannot be deleted; unused can; replaced file keeps the same id', async () => {
  const pkg = await c.post('/api/admin/packages', { title: 'With Cover', durationDays: 3, category: 'Cultural Tours', priceOnRequest: true, currency: 'USD', priceNote: '', gallery: [], summary: '', description: '', itinerary: [], included: [], excluded: [], travelInfo: '', seoTitle: '', seoDescription: '', coverMediaId: imgId, published: true });
  assert.equal(pkg.status, 201, JSON.stringify(pkg.body));
  const usage = await c.get(`/api/admin/media/${imgId}/usage`);
  assert.equal(usage.body.usage[0].label, 'With Cover');
  const blocked = await c.del(`/api/admin/media/${imgId}`);
  assert.equal(blocked.status, 409);
  assert.match(blocked.body.error, /With Cover/);
  // public rendering uses the uploaded image
  const detail = await request(app).get(`/api/public/packages/${pkg.body.item.slug}`);
  assert.match(detail.body.item.cover.url, /\/uploads\/images\/.+main\.webp$/);
  assert.equal((await request(app).get(detail.body.item.cover.url)).status, 200);
  // replace file in place
  const old = detail.body.item.cover.url as string;
  const rep = await c.agent.post(`/api/admin/media/${imgId}/replace`).set('x-csrf-token', c.csrf).attach('file', await png(1000, 700, '#0a0'), 'new.png');
  assert.equal(rep.status, 200, JSON.stringify(rep.body));
  assert.equal(rep.body.item.id, imgId);
  assert.notEqual(rep.body.item.url, old);
  assert.equal((await request(app).get(old)).status, 404, 'old file removed from storage');
  // unlink then delete
  await c.put(`/api/admin/packages/${pkg.body.item.id}`, { coverMediaId: null });
  const unused = (await c.get('/api/admin/media?unused=1')).body.items.map((m: any) => m.id);
  assert.ok(unused.includes(imgId));
  const url = rep.body.item.url as string;
  assert.equal((await c.del(`/api/admin/media/${imgId}`)).status, 200);
  assert.equal((await request(app).get(url)).status, 404);
});

test('settings-referenced media (e.g. hero image) counts as in use', async () => {
  const up = await upload(await png(1600, 900), 'hero.png');
  const id = up.body.items[0].id;
  const hp = (await c.get('/api/admin/settings/homepage')).body.value;
  hp.hero.slides = [{ mediaId: id, headline: 'H', subheadline: 'S', primaryLabel: 'A', primaryUrl: '/a', secondaryLabel: 'B', secondaryUrl: '/b' }];
  await c.put('/api/admin/settings/homepage', hp);
  assert.equal((await c.del(`/api/admin/media/${id}`)).status, 409);
  const home = await request(app).get('/api/public/home');
  assert.equal(home.body.hero.slides[0].media.id, id);
  assert.ok(home.body.hero.slides[0].media.portraitUrl, 'mobile crop provided for the hero');
});

test('upload requires authentication and CSRF token', async () => {
  const anon = await request(app).post('/api/admin/media').attach('files', await png(), 'a.png');
  assert.equal(anon.status, 401);
  const noCsrf = await c.agent.post('/api/admin/media').attach('files', await png(), 'a.png');
  assert.equal(noCsrf.status, 403);
  void crypto;
});
