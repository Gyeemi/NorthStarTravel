import { Router } from 'express';
import { z, ZodObject, ZodRawShape } from 'zod';
import { pool, query } from '../db/pool.js';
import { requirePermission } from '../middleware/auth.js';
import { Permission } from './permissions.js';
import { HttpError, camelizeRow, clamp, slugify, toSnake, wrap } from './util.js';
import { getMediaMap, MediaView } from './media.js';

/**
 * Generic, permission-protected CRUD router used by every content type.
 * Adding a new managed content type = add a table + a ResourceDef (see routes/resources.ts).
 */
export interface ResourceDef {
  path: string;
  table: string;
  permission: Permission;
  schema: ZodObject<ZodRawShape>;
  json?: string[]; // camelCase keys stored in jsonb columns
  slugFrom?: string; // camelCase key used to generate `slug`
  search?: string[]; // columns searched by ?q=
  orderBy: string;
  sortable?: boolean; // table has sort_order; enables POST /:id/move
  select?: string; // custom select list (default t.*)
  join?: string; // extra JOIN clauses
  filters?: Record<string, string>; // ?param -> column equality
  mediaFields?: Record<string, string>; // camelCase *MediaId key -> output key (e.g. coverMediaId -> cover)
  decorateExtra?: (items: any[]) => Promise<void>; // add computed fields to output items
  extraKeys?: string[]; // keys beforeSave may add (not in schema)
  beforeSave?: (data: Record<string, any>, existing?: Record<string, any>) => Promise<Record<string, any>> | Record<string, any>;
  afterWrite?: () => Promise<void> | void;
  deleteGuard?: (id: number) => Promise<void>;
}

async function uniqueSlug(table: string, base: string, ignoreId?: number): Promise<string> {
  let slug = base;
  for (let i = 2; i < 200; i++) {
    const { rows } = await query(`SELECT 1 FROM ${table} WHERE slug = $1 ${ignoreId ? 'AND id <> $2' : ''}`, ignoreId ? [slug, ignoreId] : [slug]);
    if (!rows.length) return slug;
    slug = `${base}-${i}`;
  }
  return `${base}-${Date.now()}`;
}

export function crudRouter(def: ResourceDef) {
  const r = Router();
  r.use(requirePermission(def.permission));
  const keys = Object.keys(def.schema.shape);
  const jsonKeys = new Set(def.json ?? []);
  const from = `${def.table} t ${def.join ?? ''}`;
  const select = def.select ?? 't.*';

  async function decorate(rows: any[]) {
    const items = rows.map((x) => camelizeRow(x));
    if (def.mediaFields) {
      const ids: number[] = [];
      for (const it of items) for (const k of Object.keys(def.mediaFields)) if (it[k]) ids.push(it[k]);
      const map = await getMediaMap(ids);
      for (const it of items) for (const [k, out] of Object.entries(def.mediaFields)) it[out] = it[k] ? (map.get(it[k]) as MediaView | undefined) ?? null : null;
    }
    if (def.decorateExtra) await def.decorateExtra(items);
    return items;
  }

  r.get(
    '/',
    wrap(async (req, res) => {
      const where: string[] = [];
      const params: any[] = [];
      const q = String(req.query.q ?? '').trim();
      if (q && def.search?.length) {
        params.push(`%${q.replace(/[%_\\]/g, '\\$&')}%`);
        where.push('(' + def.search.map((c) => `t.${c} ILIKE $${params.length}`).join(' OR ') + ')');
      }
      for (const [p, col] of Object.entries(def.filters ?? {})) {
        const v = req.query[p];
        if (typeof v === 'string' && v !== '') {
          params.push(v);
          where.push(`${col}::text = $${params.length}`);
        }
      }
      const page = clamp(parseInt(String(req.query.page ?? '1'), 10) || 1, 1, 10_000);
      const pageSize = clamp(parseInt(String(req.query.pageSize ?? '100'), 10) || 100, 1, 200);
      const w = where.length ? 'WHERE ' + where.join(' AND ') : '';
      const total = (await query(`SELECT count(*) AS n FROM ${from} ${w}`, params)).rows[0].n as number;
      const { rows } = await query(
        `SELECT ${select} FROM ${from} ${w} ORDER BY ${def.orderBy} LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
        params,
      );
      res.json({ items: await decorate(rows), total, page, pageSize });
    }),
  );

  r.get(
    '/:id',
    wrap(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) throw new HttpError(404, 'Not found');
      const { rows } = await query(`SELECT ${select} FROM ${from} WHERE t.id = $1`, [id]);
      if (!rows[0]) throw new HttpError(404, 'Item not found');
      res.json({ item: (await decorate(rows))[0] });
    }),
  );

  async function write(body: unknown, existing?: Record<string, any>) {
    const schema = existing ? def.schema.partial() : def.schema;
    let data: Record<string, any> = schema.parse(body);
    if (def.beforeSave) data = await def.beforeSave(data, existing ? camelizeRow(existing) : undefined);
    // slug handling
    if (def.slugFrom) {
      const given = typeof (body as any)?.slug === 'string' ? (body as any).slug.trim() : '';
      if (given) data.slug = await uniqueSlug(def.table, slugify(given), existing?.id);
      else if (!existing) data.slug = await uniqueSlug(def.table, slugify(String(data[def.slugFrom] ?? 'item')));
    }
    return data;
  }

  const allowed = (k: string) => keys.includes(k) || def.extraKeys?.includes(k) || k === 'slug';

  r.post(
    '/',
    wrap(async (req, res) => {
      const data = await write(req.body);
      const cols: string[] = [];
      const vals: any[] = [];
      for (const [k, v] of Object.entries(data)) {
        if (v === undefined || !allowed(k)) continue;
        cols.push(toSnake(k));
        vals.push(jsonKeys.has(k) ? JSON.stringify(v) : v);
      }
      if (def.sortable && !cols.includes('sort_order')) {
        cols.push('sort_order');
        vals.push((await query(`SELECT coalesce(max(sort_order),0)+1 AS n FROM ${def.table}`)).rows[0].n);
      }
      const jsonSnake = new Set([...jsonKeys].map(toSnake));
      const ph = vals.map((_, i) => (jsonSnake.has(cols[i]) ? `$${i + 1}::jsonb` : `$${i + 1}`));
      const { rows } = await query(`INSERT INTO ${def.table} (${cols.join(',')}) VALUES (${ph.join(',')}) RETURNING id`, vals);
      await def.afterWrite?.();
      const full = await query(`SELECT ${select} FROM ${from} WHERE t.id = $1`, [rows[0].id]);
      res.status(201).json({ item: (await decorate(full.rows))[0] });
    }),
  );

  r.put(
    '/:id',
    wrap(async (req, res) => {
      const id = Number(req.params.id);
      const cur = await query(`SELECT * FROM ${def.table} WHERE id = $1`, [id]);
      if (!cur.rows[0]) throw new HttpError(404, 'Item not found');
      const data = await write(req.body, cur.rows[0]);
      const sets: string[] = [];
      const vals: any[] = [];
      for (const [k, v] of Object.entries(data)) {
        if (v === undefined || !allowed(k)) continue;
        vals.push(jsonKeys.has(k) ? JSON.stringify(v) : v);
        sets.push(`${toSnake(k)} = $${vals.length}${jsonKeys.has(k) ? '::jsonb' : ''}`);
      }
      if (sets.length) {
        vals.push(id);
        await query(`UPDATE ${def.table} SET ${sets.join(', ')}, updated_at = now() WHERE id = $${vals.length}`, vals);
      }
      await def.afterWrite?.();
      const full = await query(`SELECT ${select} FROM ${from} WHERE t.id = $1`, [id]);
      res.json({ item: (await decorate(full.rows))[0] });
    }),
  );

  r.delete(
    '/:id',
    wrap(async (req, res) => {
      const id = Number(req.params.id);
      if (def.deleteGuard) await def.deleteGuard(id);
      const { rowCount } = await query(`DELETE FROM ${def.table} WHERE id = $1`, [id]);
      if (!rowCount) throw new HttpError(404, 'Item not found');
      await def.afterWrite?.();
      res.json({ ok: true });
    }),
  );

  if (def.sortable) {
    r.post(
      '/:id/move',
      wrap(async (req, res) => {
        const id = Number(req.params.id);
        const { direction } = z.object({ direction: z.enum(['up', 'down']) }).parse(req.body);
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const { rows } = await client.query(`SELECT id FROM ${def.table} ORDER BY sort_order, id FOR UPDATE`);
          const ids: number[] = rows.map((x) => x.id);
          const i = ids.indexOf(id);
          if (i < 0) throw new HttpError(404, 'Item not found');
          const j = direction === 'up' ? i - 1 : i + 1;
          if (j >= 0 && j < ids.length) [ids[i], ids[j]] = [ids[j], ids[i]];
          for (let n = 0; n < ids.length; n++) await client.query(`UPDATE ${def.table} SET sort_order = $1 WHERE id = $2`, [n + 1, ids[n]]);
          await client.query('COMMIT');
        } catch (e) {
          await client.query('ROLLBACK');
          throw e;
        } finally {
          client.release();
        }
        await def.afterWrite?.();
        res.json({ ok: true });
      }),
    );
  }

  return r;
}
