import { Router } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { config } from '../config.js';
import { query } from '../db/pool.js';
import { requirePermission } from '../middleware/auth.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { HttpError, camelizeRow, clamp, wrap } from '../lib/util.js';
import { mediaUsage, removeStored, sniffType, storeFromPath, toMediaView, IMAGE_EXT, VIDEO_EXT } from '../lib/media.js';
import { logger } from '../lib/logger.js';

export const mediaRouter = Router();
mediaRouter.use(requirePermission('media:manage'));

fs.mkdirSync(config.storage.tmpDir, { recursive: true });
const maxVideo = config.storage.maxVideoMb * 1024 * 1024;
const upload = multer({
  dest: config.storage.tmpDir,
  limits: { fileSize: maxVideo, files: 20 },
});

/** Ids referenced anywhere in content tables and settings documents. */
async function usedIdSet(): Promise<Set<number>> {
  const { rows } = await query(`
    SELECT cover_media_id AS id FROM destinations UNION SELECT cover_media_id FROM packages
    UNION SELECT (jsonb_array_elements_text(gallery))::int FROM packages
    UNION SELECT image_media_id FROM offers UNION SELECT cover_media_id FROM news
    UNION SELECT media_id FROM gallery_items UNION SELECT poster_media_id FROM gallery_items
    UNION SELECT photo_media_id FROM testimonials UNION SELECT photo_media_id FROM team_members`);
  const ids = new Set<number>(rows.map((r) => r.id).filter((x) => x != null));
  const s = await query('SELECT value FROM settings');
  const walk = (n: any) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (n && typeof n === 'object')
      for (const [k, v] of Object.entries(n)) {
        if (/media(id)?$/i.test(k) && typeof v === 'number') ids.add(v);
        else if (/mediaids$/i.test(k) && Array.isArray(v)) v.forEach((x) => typeof x === 'number' && ids.add(x));
        else walk(v);
      }
  };
  s.rows.forEach((r) => walk(r.value));
  return ids;
}

mediaRouter.get(
  '/',
  wrap(async (req, res) => {
    const where: string[] = [];
    const params: any[] = [];
    const q = String(req.query.q ?? '').trim();
    if (q) {
      params.push(`%${q.replace(/[%_\\]/g, '\\$&')}%`);
      where.push(`(name ILIKE $${params.length} OR original_name ILIKE $${params.length} OR alt_text ILIKE $${params.length})`);
    }
    const kind = String(req.query.kind ?? '');
    if (kind === 'image' || kind === 'video') {
      params.push(kind);
      where.push(`kind = $${params.length}`);
    }
    const used = await usedIdSet();
    const unused = req.query.unused === '1';
    if (unused) {
      params.push([...used]);
      where.push(`NOT (id = ANY($${params.length}::int[]))`);
    }
    const page = clamp(parseInt(String(req.query.page ?? '1'), 10) || 1, 1, 10_000);
    const pageSize = clamp(parseInt(String(req.query.pageSize ?? '48'), 10) || 48, 1, 200);
    const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const total = (await query(`SELECT count(*) AS n FROM media ${w}`, params)).rows[0].n;
    const { rows } = await query(`SELECT * FROM media ${w} ORDER BY created_at DESC, id DESC LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`, params);
    res.json({
      items: rows.map((r) => ({ ...toMediaView(r), sizeBytes: r.size_bytes, originalName: r.original_name, createdAt: r.created_at, isDemo: r.is_demo, inUse: used.has(r.id), source: r.source_url })),
      total,
      page,
      pageSize,
      limits: { maxImageMb: config.storage.maxImageMb, maxVideoMb: config.storage.maxVideoMb },
    });
  }),
);

async function ingest(file: Express.Multer.File, userId: number) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (![...IMAGE_EXT, ...VIDEO_EXT].includes(ext)) throw new HttpError(400, 'Unsupported file type. Allowed: JPG, JPEG, PNG, WEBP, MP4, WEBM.');
  const sniffed = sniffType(file.path);
  if (!sniffed) throw new HttpError(400, 'The file contents do not match an allowed image or video format.');
  const limit = (sniffed.kind === 'image' ? config.storage.maxImageMb : config.storage.maxVideoMb) * 1024 * 1024;
  if (file.size > limit) throw new HttpError(413, `File is too large. Maximum for ${sniffed.kind}s is ${sniffed.kind === 'image' ? config.storage.maxImageMb : config.storage.maxVideoMb} MB.`);
  const stored = await storeFromPath(file.path);
  const baseName = path.basename(file.originalname).replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim().slice(0, 150) || 'Untitled';
  return { stored, baseName, userId };
}

mediaRouter.post(
  '/',
  uploadLimiter,
  upload.array('files', 20),
  wrap(async (req, res) => {
    const files = (req.files as Express.Multer.File[]) || [];
    if (!files.length) throw new HttpError(400, 'No files were received.');
    const items: any[] = [];
    const errors: { name: string; error: string }[] = [];
    for (const f of files) {
      try {
        const { stored, baseName } = await ingest(f, req.user!.id);
        const { rows } = await query(
          `INSERT INTO media (kind,name,original_name,mime,size_bytes,width,height,storage_key,variants,uploaded_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10) RETURNING *`,
          [stored.kind, baseName, f.originalname.slice(0, 250), stored.mime, stored.sizeBytes, stored.width, stored.height, stored.storageKey, JSON.stringify(stored.variants), req.user!.id],
        );
        items.push({ ...toMediaView(rows[0]), sizeBytes: rows[0].size_bytes, originalName: rows[0].original_name, createdAt: rows[0].created_at, inUse: false });
      } catch (e) {
        logger.warn({ err: (e as Error).message, file: f.originalname }, 'upload rejected');
        errors.push({ name: f.originalname, error: e instanceof HttpError ? e.message : 'Upload failed. The file may be corrupt.' });
      } finally {
        fs.promises.rm(f.path, { force: true }).catch(() => undefined);
      }
    }
    res.status(items.length ? 201 : 400).json({ items, errors });
  }),
);

mediaRouter.patch(
  '/:id',
  wrap(async (req, res) => {
    const body = z
      .object({ name: z.string().trim().min(1).max(150).optional(), altText: z.string().trim().max(300).optional(), credit: z.string().trim().max(300).optional() })
      .parse(req.body);
    const { rows } = await query(
      `UPDATE media SET name = coalesce($2, name), alt_text = coalesce($3, alt_text), credit = coalesce($4, credit) WHERE id = $1 RETURNING *`,
      [Number(req.params.id), body.name ?? null, body.altText ?? null, body.credit ?? null],
    );
    if (!rows[0]) throw new HttpError(404, 'File not found');
    res.json({ item: toMediaView(rows[0]) });
  }),
);

mediaRouter.post(
  '/:id/replace',
  uploadLimiter,
  upload.single('file'),
  wrap(async (req, res) => {
    const f = req.file;
    if (!f) throw new HttpError(400, 'No file was received.');
    try {
      const id = Number(req.params.id);
      const cur = (await query('SELECT * FROM media WHERE id = $1', [id])).rows[0];
      if (!cur) throw new HttpError(404, 'File not found');
      const { stored } = await ingest(f, req.user!.id);
      if (stored.kind !== cur.kind) {
        await removeStored(stored.storageKey, stored.variants);
        throw new HttpError(400, `Please upload a ${cur.kind} to replace a ${cur.kind}.`);
      }
      const { rows } = await query(
        `UPDATE media SET mime=$2,size_bytes=$3,width=$4,height=$5,storage_key=$6,variants=$7::jsonb,original_name=$8,is_demo=false,source_url='' WHERE id=$1 RETURNING *`,
        [id, stored.mime, stored.sizeBytes, stored.width, stored.height, stored.storageKey, JSON.stringify(stored.variants), f.originalname.slice(0, 250)],
      );
      await removeStored(cur.storage_key, cur.variants || {});
      res.json({ item: toMediaView(rows[0]) });
    } finally {
      fs.promises.rm(f.path, { force: true }).catch(() => undefined);
    }
  }),
);

mediaRouter.get(
  '/:id/usage',
  wrap(async (req, res) => {
    res.json({ usage: await mediaUsage(Number(req.params.id)) });
  }),
);

mediaRouter.delete(
  '/:id',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const cur = (await query('SELECT * FROM media WHERE id = $1', [id])).rows[0];
    if (!cur) throw new HttpError(404, 'File not found');
    const usage = await mediaUsage(id);
    if (usage.length) {
      throw new HttpError(409, `This file is still used by: ${[...new Set(usage.map((u) => `${u.type} "${u.label}"`))].slice(0, 5).join(', ')}. Replace it there first, then delete it.`);
    }
    await query('DELETE FROM media WHERE id = $1', [id]);
    await removeStored(cur.storage_key, cur.variants || {});
    res.json({ ok: true });
  }),
);

void camelizeRow;
