import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import pinoHttp from 'pino-http';
import path from 'node:path';
import fs from 'node:fs';
import { config } from './config.js';
import { pool } from './db/pool.js';
import { logger } from './lib/logger.js';
import { csrfProtect, loadUser, requireAuth } from './middleware/auth.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundApi } from './middleware/errors.js';
import { authRouter } from './routes/auth.js';
import { adminResources } from './routes/resources.js';
import { mediaRouter } from './routes/adminMedia.js';
import { adminMisc, enquiriesRouter, usersRouter } from './routes/adminMisc.js';
import { publicRouter } from './routes/public.js';
import { robots, serveApp, sitemap } from './lib/seo.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', /^\d+$/.test(config.trustProxy) ? Number(config.trustProxy) : config.trustProxy);

  app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url?.startsWith('/assets') || req.url?.startsWith('/uploads') || req.url === '/api/health' }, serializers: { req: (r) => ({ method: r.method, url: r.url }), res: (r) => ({ statusCode: r.statusCode }) } }));

  const s3 = config.storage.s3.publicBase || config.storage.s3.endpoint || '';
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:', ...(s3 ? [s3] : [])],
          mediaSrc: ["'self'", 'blob:', ...(s3 ? [s3] : [])],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          frameSrc: ['https://www.youtube-nocookie.com', 'https://player.vimeo.com', 'https://www.google.com'],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      hsts: config.isProd ? { maxAge: 31536000, includeSubDomains: true } : false,
    }),
  );
  app.use(compression());

  app.get('/api/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ ok: true });
    } catch {
      res.status(503).json({ ok: false });
    }
  });

  // Uploaded media: immutable file names, so cache for a year. Supports HTTP range requests for video.
  if (config.storage.driver === 'local') {
    fs.mkdirSync(config.storage.uploadDir, { recursive: true });
    app.use(config.storage.publicBase, express.static(config.storage.uploadDir, { maxAge: '365d', immutable: true, index: false, dotfiles: 'deny', fallthrough: false, setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff') }));
  }

  app.use(express.json({ limit: '1mb' }));

  const PgStore = connectPgSimple(session);
  app.use(
    '/api',
    session({
      name: 'nst.sid',
      store: new PgStore({ pool, tableName: 'user_sessions', pruneSessionInterval: 60 * 15 }),
      secret: config.sessionSecret,
      resave: false,
      saveUninitialized: false,
      rolling: true,
      cookie: { httpOnly: true, sameSite: 'lax', secure: config.cookieSecure, maxAge: config.sessionMaxAgeHours * 3600_000 },
    }),
    loadUser,
    apiLimiter,
  );

  // public API (no cookies required)
  app.use('/api/public', publicRouter);

  // auth + admin API
  app.use('/api/auth', csrfProtect, authRouter);
  const admin = express.Router();
  admin.use(requireAuth, csrfProtect);
  admin.use(adminResources);
  admin.use('/media', mediaRouter);
  admin.use('/enquiries', enquiriesRouter);
  admin.use('/users', usersRouter);
  admin.use(adminMisc);
  app.use('/api/admin', admin);
  app.use('/api', notFoundApi);

  app.get('/robots.txt', robots);
  app.get('/sitemap.xml', (req, res, next) => sitemap(req, res).catch(next));

  // static client build
  if (fs.existsSync(config.clientDist)) {
    app.use('/assets', express.static(path.join(config.clientDist, 'assets'), { maxAge: '365d', immutable: true, fallthrough: false }));
    app.use(express.static(config.clientDist, { index: false, maxAge: '1h' }));
  }
  app.get('*', (req, res, next) => serveApp(req, res).catch(next));

  app.use(errorHandler);
  return app;
}
