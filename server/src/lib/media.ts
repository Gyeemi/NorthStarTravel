import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { query } from '../db/pool.js';
import { storage } from './storage.js';
import { HttpError } from './util.js';

export const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.webp'];
export const VIDEO_EXT = ['.mp4', '.webm'];
const WIDTHS = [480, 960, 1600];

/** Sniff the real file type from magic bytes (never trust the client-supplied MIME type). */
export function sniffType(file: string): { kind: 'image' | 'video'; mime: string; ext: string } | null {
  const fd = fs.openSync(file, 'r');
  const b = Buffer.alloc(16);
  fs.readSync(fd, b, 0, 16, 0);
  fs.closeSync(fd);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { kind: 'image', mime: 'image/jpeg', ext: '.jpg' };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { kind: 'image', mime: 'image/png', ext: '.png' };
  if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return { kind: 'image', mime: 'image/webp', ext: '.webp' };
  if (b.subarray(4, 8).toString() === 'ftyp') return { kind: 'video', mime: 'video/mp4', ext: '.mp4' };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { kind: 'video', mime: 'video/webm', ext: '.webm' };
  return null;
}

export interface StoredMedia {
  kind: 'image' | 'video';
  mime: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  storageKey: string;
  variants: Record<string, string>;
}

/** Optimise an uploaded image: auto-rotate, strip EXIF/GPS metadata, convert to WebP, build responsive sizes. */
export async function storeImage(file: string): Promise<StoredMedia> {
  const id = crypto.randomUUID();
  const base = `images/${id}`;

  try {
    await sharp(file, { failOn: "error" }).metadata();
  } catch {
    throw new HttpError(400, 'This file could not be read as an image.');
  }
  const src = () => sharp(file, { failOn: 'error', limitInputPixels: 120_000_000 }).rotate();
  const main = await src().resize({ width: 2560, height: 2560, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  const mainKey = `${base}/main.webp`;
  await storage.put(mainKey, main.data, 'image/webp');
  const variants: Record<string, string> = {};
  for (const w of WIDTHS) {
    if (main.info.width <= w) continue; // never upscale
    const buf = await src().resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
    const key = `${base}/w${w}.webp`;
    await storage.put(key, buf, 'image/webp');
    variants[String(w)] = key;
  }
  // small cropped thumbnail for admin grids
  const thumb = await src().resize({ width: 400, height: 300, fit: 'cover', position: 'attention' }).webp({ quality: 70 }).toBuffer();
  await storage.put(`${base}/thumb.webp`, thumb, 'image/webp');
  variants.thumb = `${base}/thumb.webp`;
  // portrait crop for phones (hero banners) - content-aware crop
  if (main.info.width >= 800 && main.info.width >= main.info.height) {
    const portrait = await src().resize({ width: 800, height: 1100, fit: 'cover', position: 'attention' }).webp({ quality: 76 }).toBuffer();
    await storage.put(`${base}/portrait.webp`, portrait, 'image/webp');
    variants.portrait = `${base}/portrait.webp`;
  }
  const size = (await fs.promises.stat(file)).size;
  return {
    kind: 'image',
    mime: 'image/webp',
    sizeBytes: size,
    width: main.info.width,
    height: main.info.height,
    storageKey: mainKey,
    variants,
  } satisfies StoredMedia;
}

export async function storeVideo(file: string, mime: string, ext: string): Promise<StoredMedia> {
  const key = `videos/${crypto.randomUUID()}${ext}`;
  await storage.put(key, file, mime);
  const size = (await fs.promises.stat(file)).size;
  return { kind: 'video', mime, sizeBytes: size, width: null, height: null, storageKey: key, variants: {} };
}

export async function storeFromPath(file: string): Promise<StoredMedia> {
  const t = sniffType(file);
  if (!t) throw new HttpError(400, 'Unsupported file type. Allowed: JPG, PNG, WEBP, MP4, WEBM.');
  return t.kind === 'image' ? storeImage(file) : storeVideo(file, t.mime, t.ext);
}

export async function removeStored(storageKey: string, variants: Record<string, string>) {
  const keys = [storageKey, ...Object.values(variants)];
  for (const k of keys) {
    try {
      await storage.remove(k);
    } catch {
      /* best-effort */
    }
  }
}

// ---------- public shape ----------------------------------------------------------
export interface MediaView {
  id: number;
  kind: 'image' | 'video';
  name: string;
  url: string;
  srcset?: string;
  portraitUrl?: string;
  thumbUrl?: string;
  width: number | null;
  height: number | null;
  alt: string;
  mime: string;
  credit?: string;
}

export function toMediaView(row: any): MediaView {
  const v: Record<string, string> = row.variants || {};
  const parts: string[] = [];
  for (const w of WIDTHS) if (v[String(w)]) parts.push(`${storage.url(v[String(w)])} ${w}w`);
  if (row.kind === 'image' && row.width) parts.push(`${storage.url(row.storage_key)} ${row.width}w`);
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    url: storage.url(row.storage_key),
    srcset: parts.length > 1 ? parts.join(', ') : undefined,
    portraitUrl: v.portrait ? storage.url(v.portrait) : undefined,
    thumbUrl: v.thumb ? storage.url(v.thumb) : undefined,
    width: row.width,
    height: row.height,
    alt: row.alt_text || '',
    mime: row.mime,
    credit: row.credit || undefined,
  };
}

export async function getMediaMap(ids: (number | null | undefined)[]): Promise<Map<number, MediaView>> {
  const uniq = [...new Set(ids.filter((x): x is number => typeof x === 'number'))];
  const map = new Map<number, MediaView>();
  if (!uniq.length) return map;
  const { rows } = await query('SELECT * FROM media WHERE id = ANY($1::int[])', [uniq]);
  for (const r of rows) map.set(r.id, toMediaView(r));
  return map;
}

/**
 * Where is a media item used? Scans every content table plus JSON settings documents.
 * Used to block deleting files that are still in use ("delete unused files").
 */
export async function mediaUsage(id: number): Promise<{ type: string; label: string }[]> {
  const out: { type: string; label: string }[] = [];
  const checks: [string, string, string][] = [
    ['Destination', `SELECT name AS label FROM destinations WHERE cover_media_id = $1`, ''],
    ['Tour package', `SELECT title AS label FROM packages WHERE cover_media_id = $1 OR gallery @> to_jsonb($1::int)::jsonb`, ''],
    ['Offer', `SELECT title AS label FROM offers WHERE image_media_id = $1`, ''],
    ['News article', `SELECT title AS label FROM news WHERE cover_media_id = $1`, ''],
    ['Gallery item', `SELECT coalesce(nullif(title,''),'Gallery item #'||id) AS label FROM gallery_items WHERE media_id = $1 OR poster_media_id = $1`, ''],
    ['Testimonial', `SELECT guest_name AS label FROM testimonials WHERE photo_media_id = $1`, ''],
    ['Team member', `SELECT name AS label FROM team_members WHERE photo_media_id = $1`, ''],
  ];
  for (const [type, sql] of checks) {
    const { rows } = await query(sql, [id]);
    for (const r of rows) out.push({ type, label: r.label });
  }
  const { rows: settings } = await query('SELECT key, value FROM settings');
  for (const s of settings) if (jsonUsesMedia(s.value, id)) out.push({ type: 'Site content', label: `${s.key} settings` });
  return out;
}

function jsonUsesMedia(node: any, id: number): boolean {
  if (Array.isArray(node)) return node.some((n) => jsonUsesMedia(n, id));
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (/media(id)?$/i.test(k) && v === id) return true;
      if (/mediaids$/i.test(k) && Array.isArray(v) && v.includes(id)) return true;
      if (jsonUsesMedia(v, id)) return true;
    }
  }
  return false;
}

export const tmpName = (ext = '') => path.join(String(process.env.TMPDIR || '/tmp'), crypto.randomUUID() + ext);
