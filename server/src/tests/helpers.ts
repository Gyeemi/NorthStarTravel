import request from 'supertest';
import sharp from 'sharp';
import { createApp } from '../app.js';
import { migrate } from '../db/migrate.js';
import { pool, query } from '../db/pool.js';
import { hashPassword } from '../routes/auth.js';

export const PASSWORD = 'TestPass#12345';
export const app = createApp();

export async function boot() {
  await migrate();
}

export async function ensureUser(email: string, role: string, name = email.split('@')[0]) {
  const hash = await hashPassword(PASSWORD);
  await query(
    `INSERT INTO users(email,name,role,password_hash) VALUES ($1,$2,$3,$4)
     ON CONFLICT ((lower(email))) DO UPDATE SET password_hash=EXCLUDED.password_hash, role=EXCLUDED.role, active=true, failed_logins=0, locked_until=NULL`,
    [email, name, role, hash],
  );
}

export interface Client {
  agent: ReturnType<typeof request.agent>;
  csrf: string;
  get: (url: string) => request.Test;
  post: (url: string, body?: any) => request.Test;
  put: (url: string, body?: any) => request.Test;
  patch: (url: string, body?: any) => request.Test;
  del: (url: string) => request.Test;
}

export async function login(email: string, password = PASSWORD): Promise<Client> {
  const agent = request.agent(app);
  const t = await agent.get('/api/auth/csrf');
  let csrf = t.body.csrfToken as string;
  const r = await agent.post('/api/auth/login').set('x-csrf-token', csrf).send({ email, password });
  if (r.status !== 200) throw new Error(`login failed ${r.status} ${JSON.stringify(r.body)}`);
  csrf = r.body.csrfToken;
  return {
    agent,
    csrf,
    get: (u) => agent.get(u),
    post: (u, b) => agent.post(u).set('x-csrf-token', csrf).send(b ?? {}),
    put: (u, b) => agent.put(u).set('x-csrf-token', csrf).send(b ?? {}),
    patch: (u, b) => agent.patch(u).set('x-csrf-token', csrf).send(b ?? {}),
    del: (u) => agent.delete(u).set('x-csrf-token', csrf),
  };
}

export const png = (w = 1200, h = 800, color = '#3a6ea5') =>
  sharp({ create: { width: w, height: h, channels: 3, background: color } }).png().toBuffer();

export async function resetContent() {
  await query('TRUNCATE offers, news, gallery_items, testimonials, team_members, enquiries, pageviews, packages, destinations RESTART IDENTITY CASCADE');
  await query('DELETE FROM settings');
}

export { pool };
