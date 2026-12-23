import dotenv from 'dotenv';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(here, '..');
export const REPO_ROOT = path.resolve(SERVER_ROOT, '..');

dotenv.config({ path: path.join(REPO_ROOT, '.env') });
dotenv.config({ path: path.join(SERVER_ROOT, '.env') });

const env = process.env;
const isProd = env.NODE_ENV === 'production';
const isTest = env.NODE_ENV === 'test';

function bool(v: string | undefined, d: boolean) {
  if (v === undefined || v === '') return d;
  return ['1', 'true', 'yes', 'on'].includes(v.toLowerCase());
}
function num(v: string | undefined, d: number) {
  const n = Number(v);
  return v !== undefined && v !== '' && Number.isFinite(n) ? n : d;
}

let sessionSecret = env.SESSION_SECRET || '';
if (!sessionSecret) {
  if (isProd) {
    throw new Error('SESSION_SECRET must be set in production (use: openssl rand -hex 48)');
  }
  sessionSecret = crypto.randomBytes(32).toString('hex'); // ephemeral in dev/test
}
if (isProd && sessionSecret.length < 32) {
  throw new Error('SESSION_SECRET must be at least 32 characters');
}

export const config = {
  env: env.NODE_ENV || 'development',
  isProd,
  isTest,
  port: num(env.PORT, 4000),
  databaseUrl: env.DATABASE_URL || 'postgres://nst:nst_dev_password@127.0.0.1:54329/northstar',
  databaseSsl: bool(env.DATABASE_SSL, false),
  sessionSecret,
  sessionMaxAgeHours: num(env.SESSION_MAX_AGE_HOURS, 12),
  cookieSecure: bool(env.COOKIE_SECURE, isProd),
  trustProxy: env.TRUST_PROXY ?? (isProd ? '1' : ''),
  publicUrl: (env.PUBLIC_URL || `http://localhost:${num(env.PORT, 4000)}`).replace(/\/$/, ''),
  clientDist: path.resolve(REPO_ROOT, env.CLIENT_DIST || 'client/dist'),
  logLevel: env.LOG_LEVEL || (isTest ? 'silent' : 'info'),

  storage: {
    driver: (env.STORAGE_DRIVER || 'local') as 'local' | 's3',
    uploadDir: path.resolve(REPO_ROOT, env.UPLOAD_DIR || 'storage/uploads'),
    tmpDir: path.resolve(REPO_ROOT, env.TMP_DIR || 'storage/tmp'),
    publicBase: (env.UPLOAD_PUBLIC_BASE || '/uploads').replace(/\/$/, ''),
    maxImageMb: num(env.MAX_IMAGE_MB, 15),
    maxVideoMb: num(env.MAX_VIDEO_MB, 200),
    s3: {
      bucket: env.S3_BUCKET || '',
      region: env.S3_REGION || 'auto',
      endpoint: env.S3_ENDPOINT || undefined,
      accessKeyId: env.S3_ACCESS_KEY_ID || '',
      secretAccessKey: env.S3_SECRET_ACCESS_KEY || '',
      forcePathStyle: bool(env.S3_FORCE_PATH_STYLE, false),
      publicBase: (env.S3_PUBLIC_BASE_URL || '').replace(/\/$/, ''),
      prefix: (env.S3_PREFIX || 'uploads').replace(/^\/|\/$/g, ''),
    },
  },

  smtp: {
    host: env.SMTP_HOST || '',
    port: num(env.SMTP_PORT, 587),
    secure: bool(env.SMTP_SECURE, false),
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    from: env.MAIL_FROM || 'North Star Travel <no-reply@localhost>',
  },
  /** Where new-enquiry notification emails go (optional; needs SMTP). */
  enquiryNotifyTo: env.ENQUIRY_NOTIFY_EMAIL || '',

  analytics: {
    /** Header carrying a 2-letter country code (e.g. Cloudflare: CF-IPCountry). */
    countryHeader: (env.GEO_COUNTRY_HEADER || 'cf-ipcountry').toLowerCase(),
    salt: env.ANALYTICS_SALT || sessionSecret,
    /** Time zone used to decide what "today" means in reports (Bhutan Standard Time by default). */
    timezone: env.APP_TIMEZONE || 'Asia/Thimphu',
  },

  rateLimit: {
    disabled: bool(env.RATE_LIMIT_DISABLED, isTest),
  },
};
export type Config = typeof config;
