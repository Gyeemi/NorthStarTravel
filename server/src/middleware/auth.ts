import crypto from 'node:crypto';
import { Request, Response, NextFunction } from 'express';
import { query } from '../db/pool.js';
import { HttpError } from '../lib/util.js';
import { Permission, can } from '../lib/permissions.js';

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: string;
}

declare module 'express-session' {
  interface SessionData {
    userId?: number;
    csrf?: string;
  }
}
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/** Load the logged-in user fresh from the DB on every request, so deactivation / role changes apply instantly. */
export async function loadUser(req: Request, _res: Response, next: NextFunction) {
  try {
    const id = req.session?.userId;
    if (id) {
      const { rows } = await query('SELECT id, email, name, role, active FROM users WHERE id = $1', [id]);
      const u = rows[0];
      if (u && u.active) req.user = { id: u.id, email: u.email, name: u.name, role: u.role };
      else req.session.userId = undefined;
    }
    next();
  } catch (e) {
    next(e);
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(new HttpError(401, 'Please sign in to continue.'));
  next();
}

export const requirePermission = (perm: Permission) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.user) return next(new HttpError(401, 'Please sign in to continue.'));
  if (!can(req.user.role, perm)) return next(new HttpError(403, 'You do not have permission to do this.'));
  next();
};

export function ensureCsrfToken(req: Request): string {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  return req.session.csrf;
}

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);
/** CSRF protection: session-bound token in the X-CSRF-Token header + same-origin check. */
export function csrfProtect(req: Request, _res: Response, next: NextFunction) {
  if (SAFE.has(req.method)) return next();
  const origin = req.get('origin');
  if (origin) {
    try {
      if (new URL(origin).host !== req.get('host')) return next(new HttpError(403, 'Cross-origin request blocked.'));
    } catch {
      return next(new HttpError(403, 'Bad origin.'));
    }
  }
  const token = req.get('x-csrf-token');
  const expected = req.session?.csrf;
  if (!token || !expected || token.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected))) {
    return next(new HttpError(403, 'Security token missing or expired. Please refresh the page.'));
  }
  next();
}
