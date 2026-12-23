import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import request from 'supertest';
import { app, boot, ensureUser, login, PASSWORD, pool } from './helpers.js';
import { query } from '../db/pool.js';

before(async () => {
  await boot();
  await ensureUser('super@test.local', 'super_admin');
  await ensureUser('lock@test.local', 'content_admin');
  await ensureUser('reset@test.local', 'content_admin');
});
after(() => pool.end());

test('admin API rejects anonymous requests', async () => {
  for (const url of ['/api/admin/packages', '/api/admin/media', '/api/admin/enquiries', '/api/admin/users', '/api/admin/dashboard', '/api/admin/analytics']) {
    const r = await request(app).get(url);
    assert.equal(r.status, 401, url);
  }
});

test('login: wrong password rejected, correct password creates a hardened session cookie', async () => {
  const agent = request.agent(app);
  const csrf = (await agent.get('/api/auth/csrf')).body.csrfToken;
  const bad = await agent.post('/api/auth/login').set('x-csrf-token', csrf).send({ email: 'super@test.local', password: 'nope' });
  assert.equal(bad.status, 401);
  const noUser = await agent.post('/api/auth/login').set('x-csrf-token', csrf).send({ email: 'ghost@test.local', password: 'nope' });
  assert.equal(noUser.status, 401);
  assert.equal(noUser.body.error, bad.body.error, 'same message whether or not the account exists');
  const ok = await agent.post('/api/auth/login').set('x-csrf-token', csrf).send({ email: 'super@test.local', password: PASSWORD });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.role, 'super_admin');
  const cookie = (ok.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('nst.sid'))!;
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  assert.ok(!JSON.stringify(ok.body).includes('password'), 'no password data in responses');
  const me = await agent.get('/api/auth/me');
  assert.equal(me.status, 200);
});

test('passwords are stored as bcrypt hashes, never plaintext', async () => {
  const { rows } = await query(`SELECT password_hash FROM users WHERE email='super@test.local'`);
  assert.match(rows[0].password_hash, /^\$2[aby]\$12\$/);
  assert.ok(!rows[0].password_hash.includes(PASSWORD));
});

test('CSRF: state-changing admin requests without token are blocked', async () => {
  const c = await login('super@test.local');
  const noToken = await c.agent.post('/api/admin/testimonials').send({ guestName: 'x', quote: 'y' });
  assert.equal(noToken.status, 403);
  const wrong = await c.agent.post('/api/admin/testimonials').set('x-csrf-token', 'a'.repeat(48)).send({ guestName: 'x', quote: 'y' });
  assert.equal(wrong.status, 403);
  const crossOrigin = await c.agent.post('/api/admin/testimonials').set('x-csrf-token', c.csrf).set('Origin', 'https://evil.example').send({ guestName: 'x', quote: 'yy' });
  assert.equal(crossOrigin.status, 403);
});

test('logout destroys the session', async () => {
  const c = await login('super@test.local');
  assert.equal((await c.get('/api/admin/dashboard')).status, 200);
  assert.equal((await c.post('/api/auth/logout')).status, 200);
  assert.equal((await c.get('/api/admin/dashboard')).status, 401);
});

test('account locks after 5 failed attempts', async () => {
  const agent = request.agent(app);
  const csrf = (await agent.get('/api/auth/csrf')).body.csrfToken;
  for (let i = 0; i < 5; i++) {
    const r = await agent.post('/api/auth/login').set('x-csrf-token', csrf).send({ email: 'lock@test.local', password: 'wrong-' + i });
    assert.equal(r.status, 401);
  }
  const locked = await agent.post('/api/auth/login').set('x-csrf-token', csrf).send({ email: 'lock@test.local', password: PASSWORD });
  assert.equal(locked.status, 429, 'correct password still refused while locked');
});

test('forgot/reset password flow', async () => {
  const agent = request.agent(app);
  const csrf = (await agent.get('/api/auth/csrf')).body.csrfToken;
  const unknown = await agent.post('/api/auth/forgot').set('x-csrf-token', csrf).send({ email: 'nobody@test.local' });
  const known = await agent.post('/api/auth/forgot').set('x-csrf-token', csrf).send({ email: 'reset@test.local' });
  assert.equal(unknown.status, 200);
  assert.equal(known.status, 200);
  assert.deepEqual(unknown.body, known.body, 'response does not reveal whether the email exists');
  assert.equal((await query(`SELECT count(*) n FROM password_resets WHERE user_id=(SELECT id FROM users WHERE email='reset@test.local')`)).rows[0].n, 1);

  // the emailed token is only stored hashed; plant one we know
  const token = crypto.randomBytes(32).toString('hex');
  await query(`INSERT INTO password_resets(user_id, token_hash, expires_at) SELECT id, $1, now()+interval '1 hour' FROM users WHERE email='reset@test.local'`, [crypto.createHash('sha256').update(token).digest('hex')]);
  const weak = await agent.post('/api/auth/reset').set('x-csrf-token', csrf).send({ token, password: 'short' });
  assert.equal(weak.status, 400);
  const ok = await agent.post('/api/auth/reset').set('x-csrf-token', csrf).send({ token, password: 'BrandNewPass#99' });
  assert.equal(ok.status, 200);
  const again = await agent.post('/api/auth/reset').set('x-csrf-token', csrf).send({ token, password: 'AnotherPass#99' });
  assert.equal(again.status, 400, 'token is single-use');
  const c = await login('reset@test.local', 'BrandNewPass#99');
  assert.equal((await c.get('/api/auth/me')).status, 200);
  const expired = crypto.randomBytes(32).toString('hex');
  await query(`INSERT INTO password_resets(user_id, token_hash, expires_at) SELECT id, $1, now()-interval '1 minute' FROM users WHERE email='reset@test.local'`, [crypto.createHash('sha256').update(expired).digest('hex')]);
  assert.equal((await agent.post('/api/auth/reset').set('x-csrf-token', csrf).send({ token: expired, password: 'AnotherPass#99' })).status, 400);
});
