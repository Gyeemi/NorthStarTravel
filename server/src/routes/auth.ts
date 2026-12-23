import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { config } from '../config.js';
import { HttpError, wrap } from '../lib/util.js';
import { ensureCsrfToken, requireAuth } from '../middleware/auth.js';
import { forgotLimiter, loginLimiter } from '../middleware/rateLimit.js';
import { permissionsFor, ROLE_LABELS } from '../lib/permissions.js';
import { sendMail } from '../lib/mail.js';
import { logger } from '../lib/logger.js';

export const authRouter = Router();

const BCRYPT_ROUNDS = 12;
export const hashPassword = (p: string) => bcrypt.hash(p, BCRYPT_ROUNDS);

export const passwordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(128)
  .refine((p) => /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p), 'Use upper-case, lower-case letters and a number');

const publicUser = (u: any) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  role: u.role,
  roleLabel: ROLE_LABELS[u.role] ?? u.role,
  permissions: permissionsFor(u.role),
});

// A throw-away hash so login takes the same time whether or not the e-mail exists (no user enumeration).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

authRouter.get('/csrf', (req, res) => {
  res.json({ csrfToken: ensureCsrfToken(req) });
});

authRouter.get('/me', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not signed in' });
  res.json({ user: publicUser(req.user), csrfToken: ensureCsrfToken(req) });
});

authRouter.post(
  '/login',
  loginLimiter,
  wrap(async (req, res) => {
    const body = z.object({ email: z.string().trim().min(1).max(200), password: z.string().min(1).max(200) }).safeParse(req.body);
    if (!body.success) throw new HttpError(400, 'Enter your email and password.');
    const { email, password } = body.data;
    const { rows } = await query('SELECT * FROM users WHERE lower(email) = lower($1)', [email]);
    const user = rows[0];
    if (user?.locked_until && new Date(user.locked_until) > new Date()) {
      await bcrypt.compare(password, DUMMY_HASH);
      throw new HttpError(429, 'This account is temporarily locked after repeated failed sign-ins. Try again in 15 minutes.');
    }
    const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
    if (!user || !ok || !user.active) {
      if (user) {
        const fails = user.failed_logins + 1;
        await query('UPDATE users SET failed_logins = $2, locked_until = $3 WHERE id = $1', [
          user.id,
          fails >= 5 ? 0 : fails,
          fails >= 5 ? new Date(Date.now() + 15 * 60_000) : null,
        ]);
      }
      throw new HttpError(401, 'Incorrect email or password.');
    }
    await query('UPDATE users SET failed_logins = 0, locked_until = NULL, last_login_at = now() WHERE id = $1', [user.id]);
    // new session id on login (prevents session fixation)
    await new Promise<void>((resolve, reject) => req.session.regenerate((e) => (e ? reject(e) : resolve())));
    req.session.userId = user.id;
    const csrfToken = ensureCsrfToken(req);
    await new Promise<void>((resolve, reject) => req.session.save((e) => (e ? reject(e) : resolve())));
    res.json({ user: publicUser(user), csrfToken });
  }),
);

authRouter.post(
  '/logout',
  wrap(async (req, res) => {
    await new Promise<void>((resolve) => req.session.destroy(() => resolve()));
    res.clearCookie('nst.sid');
    res.json({ ok: true });
  }),
);

authRouter.post(
  '/forgot',
  forgotLimiter,
  wrap(async (req, res) => {
    const { email } = z.object({ email: z.string().trim().email().max(200) }).parse(req.body);
    const { rows } = await query('SELECT id, name, email FROM users WHERE lower(email) = lower($1) AND active', [email]);
    const user = rows[0];
    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      const hash = crypto.createHash('sha256').update(token).digest('hex');
      await query('INSERT INTO password_resets(user_id, token_hash, expires_at) VALUES ($1,$2, now() + interval \'1 hour\')', [user.id, hash]);
      const link = `${config.publicUrl}/admin/reset-password?token=${token}`;
      const sent = await sendMail(
        user.email,
        'Reset your North Star Travel admin password',
        `Hello ${user.name},\n\nUse the link below to choose a new password. It expires in 1 hour.\n\n${link}\n\nIf you did not request this, you can ignore this email.`,
      );
      if (!sent) logger.warn({ link }, 'Password reset link (SMTP not configured) - give this to the user securely');
    }
    // Same answer whether or not the account exists.
    res.json({ ok: true, message: 'If that email belongs to an admin account, a reset link has been sent.' });
  }),
);

authRouter.post(
  '/reset',
  forgotLimiter,
  wrap(async (req, res) => {
    const body = z.object({ token: z.string().min(20).max(200), password: passwordSchema }).parse(req.body);
    const hash = crypto.createHash('sha256').update(body.token).digest('hex');
    const { rows } = await query(
      'SELECT id, user_id FROM password_resets WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()',
      [hash],
    );
    const r = rows[0];
    if (!r) throw new HttpError(400, 'This reset link is invalid or has expired. Please request a new one.');
    await query('UPDATE users SET password_hash = $2, failed_logins = 0, locked_until = NULL, updated_at = now() WHERE id = $1', [
      r.user_id,
      await hashPassword(body.password),
    ]);
    await query('UPDATE password_resets SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [r.user_id]);
    // sign out everywhere
    await query(`DELETE FROM user_sessions WHERE (sess->>'userId')::int = $1`, [r.user_id]);
    res.json({ ok: true });
  }),
);

authRouter.post(
  '/change-password',
  requireAuth,
  wrap(async (req, res) => {
    const body = z.object({ currentPassword: z.string().min(1), newPassword: passwordSchema }).parse(req.body);
    const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [req.user!.id]);
    if (!(await bcrypt.compare(body.currentPassword, rows[0].password_hash))) throw new HttpError(400, 'Current password is incorrect.');
    await query('UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1', [req.user!.id, await hashPassword(body.newPassword)]);
    res.json({ ok: true });
  }),
);
