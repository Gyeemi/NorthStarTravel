import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { boot, ensureUser, login, pool } from './helpers.js';

before(async () => {
  await boot();
  await ensureUser('perm-super@test.local', 'super_admin');
  await ensureUser('perm-content@test.local', 'content_admin');
});
after(() => pool.end());

test('content administrator: content yes, critical settings / users / analytics no', async () => {
  const c = await login('perm-content@test.local');
  for (const url of ['/api/admin/packages', '/api/admin/offers', '/api/admin/news', '/api/admin/media', '/api/admin/enquiries', '/api/admin/gallery', '/api/admin/destinations', '/api/admin/settings/homepage', '/api/admin/settings/contact', '/api/admin/dashboard']) {
    assert.equal((await c.get(url)).status, 200, url);
  }
  for (const url of ['/api/admin/users', '/api/admin/settings/site', '/api/admin/settings/seo', '/api/admin/analytics', '/api/admin/demo-content']) {
    assert.equal((await c.get(url)).status, 403, url);
  }
  assert.equal((await c.put('/api/admin/settings/site', { siteName: 'Hacked' })).status, 403);
  assert.equal((await c.post('/api/admin/users', { email: 'x@test.local', name: 'x', role: 'super_admin', password: 'Abcdefghij1' })).status, 403);
  const dash = await c.get('/api/admin/dashboard');
  assert.equal(dash.body.canViewAnalytics, false);
});

test('super admin: full access incl. users & analytics', async () => {
  const c = await login('perm-super@test.local');
  for (const url of ['/api/admin/users', '/api/admin/settings/site', '/api/admin/settings/seo', '/api/admin/analytics']) {
    assert.equal((await c.get(url)).status, 200, url);
  }
});

test('user management: create, role change, protections for the last Super Admin and self', async () => {
  const c = await login('perm-super@test.local');
  const created = await c.post('/api/admin/users', { email: 'newstaff@test.local', name: 'New Staff', role: 'content_admin', password: 'StaffPass#2026' });
  assert.equal(created.status, 201);
  assert.equal((await c.post('/api/admin/users', { email: 'NEWSTAFF@test.local', name: 'dupe', role: 'content_admin', password: 'StaffPass#2026' })).status, 409);
  assert.equal((await c.post('/api/admin/users', { email: 'weak@test.local', name: 'weak', role: 'content_admin', password: 'weak' })).status, 400);
  assert.equal((await c.post('/api/admin/users', { email: 'badrole@test.local', name: 'x', role: 'root', password: 'StaffPass#2026' })).status, 400);
  const staff = await login('newstaff@test.local', 'StaffPass#2026');
  assert.equal((await staff.get('/api/admin/users')).status, 403);
  // deactivating kicks the user out immediately
  const id = created.body.item.id;
  assert.equal((await c.put(`/api/admin/users/${id}`, { active: false })).status, 200);
  assert.equal((await staff.get('/api/admin/dashboard')).status, 401);
  // self protection
  const me = (await c.get('/api/auth/me')).body.user;
  assert.equal((await c.put(`/api/admin/users/${me.id}`, { role: 'content_admin' })).status, 400);
  assert.equal((await c.del(`/api/admin/users/${me.id}`)).status, 400);
  assert.equal((await c.del(`/api/admin/users/${id}`)).status, 200);
});
