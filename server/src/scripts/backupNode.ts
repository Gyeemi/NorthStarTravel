/**
 * Portable logical backup / restore that needs NO pg_dump binary (only Node + tar).
 *
 *   npm run backup:node  [-- --out backups]            -> backups/nst-<timestamp>/{database.ndjson.gz,uploads.tar.gz,manifest.json}
 *   npm run restore:node -- backups/nst-<timestamp> --yes
 *
 * For large production databases prefer scripts/backup.sh (pg_dump); this exists so backups can be
 * taken and verified anywhere Node runs. Sessions are not backed up (everyone signs in again).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import readline from 'node:readline';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { pool } from '../db/pool.js';
import { migrate } from '../db/migrate.js';
import { config, REPO_ROOT } from '../config.js';

const SKIP = new Set(['user_sessions']);
const BATCH = 2000;

async function tablesInDependencyOrder(): Promise<string[]> {
  const t = (await pool.query(`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`)).rows.map((r) => r.tablename as string).filter((n) => !SKIP.has(n));
  const deps = (
    await pool.query(
      `SELECT c.conrelid::regclass::text AS child, c.confrelid::regclass::text AS parent FROM pg_constraint c
       WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace`,
    )
  ).rows as { child: string; parent: string }[];
  const order: string[] = [];
  const left = new Set(t);
  while (left.size) {
    const ready = [...left].filter((n) => deps.every((d) => d.child !== n || d.parent === n || !left.has(d.parent))).sort();
    if (!ready.length) throw new Error('Circular foreign keys – use pg_dump (scripts/backup.sh) instead.');
    for (const n of ready) { order.push(n); left.delete(n); }
  }
  return order;
}

const arg = (n: string) => { const i = process.argv.indexOf('--' + n); return i > -1 ? process.argv[i + 1] : undefined; };

export async function backup(outRoot: string): Promise<string> {
  await migrate();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const dir = path.resolve(REPO_ROOT, outRoot, `nst-${stamp}`);
  fs.mkdirSync(dir, { recursive: true });
  const gz = zlib.createGzip();
  const out = fs.createWriteStream(path.join(dir, 'database.ndjson.gz'));
  gz.pipe(out);
  const counts: Record<string, number> = {};
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'); // one consistent snapshot
    for (const table of await tablesInDependencyOrder()) {
      counts[table] = 0;
      let last: any = null;
      const pk = (await client.query(`SELECT a.attname, format_type(a.atttypid, a.atttypmod) AS typ FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey) WHERE i.indrelid = $1::regclass AND i.indisprimary`, [`public.${table}`])).rows;
      const key = pk.length === 1 ? `"${pk[0].attname}"` : null;
      const typ = pk[0]?.typ ?? 'int';
      // keyset pagination for single-column integer keys, OFFSET otherwise (small tables only: settings)
      for (;;) {
        const sql = key
          ? `SELECT row_to_json(t) AS r, t.${key} AS k FROM "${table}" t WHERE ($1::${typ} IS NULL OR t.${key} > $1::${typ}) ORDER BY t.${key} LIMIT ${BATCH}`
          : `SELECT row_to_json(t) AS r, 0 AS k FROM "${table}" t OFFSET $1 LIMIT ${BATCH}`;
        const { rows } = await client.query(sql, [key ? last : counts[table]]);
        if (!rows.length) break;
        for (const row of rows) {
          if (!gz.write(JSON.stringify({ t: table, r: row.r }) + '\n')) await once(gz, 'drain');
        }
        counts[table] += rows.length;
        if (key) last = rows[rows.length - 1].k;
        if (rows.length < BATCH) break;
      }
    }
    await client.query('COMMIT');
  } finally {
    client.release();
  }
  gz.end();
  await once(out, 'finish');
  let uploads = false;
  if (config.storage.driver === 'local' && fs.existsSync(config.storage.uploadDir)) {
    execFileSync('tar', ['-czf', path.join(dir, 'uploads.tar.gz'), '-C', path.dirname(config.storage.uploadDir), path.basename(config.storage.uploadDir)]);
    uploads = true;
  }
  const migrations = (await pool.query('SELECT name FROM schema_migrations ORDER BY name')).rows.map((r) => r.name);
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ createdAt: new Date().toISOString(), counts, migrations, uploads, storageDriver: config.storage.driver }, null, 2));
  return dir;
}

export async function restore(dir: string) {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  await migrate();
  const have = (await pool.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name);
  const missing = manifest.migrations.filter((m: string) => !have.includes(m));
  if (missing.length) throw new Error(`The backup needs migrations this code does not have: ${missing.join(', ')}. Deploy the matching version first.`);
  const order = await tablesInDependencyOrder();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`TRUNCATE ${order.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE`);
    const rl = readline.createInterface({ input: fs.createReadStream(path.join(dir, 'database.ndjson.gz')).pipe(zlib.createGunzip()), crlfDelay: Infinity });
    let table = '';
    let buf: any[] = [];
    const seen: Record<string, number> = {};
    const flush = async () => {
      if (!buf.length) return;
      await client.query(`INSERT INTO "${table}" SELECT * FROM json_populate_recordset(null::"${table}", $1::json)`, [JSON.stringify(buf)]);
      seen[table] = (seen[table] ?? 0) + buf.length;
      buf = [];
    };
    for await (const line of rl) {
      if (!line) continue;
      const { t, r } = JSON.parse(line);
      if (!order.includes(t)) continue;
      if (t !== table) { await flush(); table = t; }
      buf.push(r);
      if (buf.length >= BATCH) await flush();
    }
    await flush();
    // keep serial/identity sequences ahead of restored ids
    const seqs = (await client.query(`SELECT s.relname AS seq, t.relname AS tbl, a.attname AS col FROM pg_class s JOIN pg_depend d ON d.objid = s.oid AND d.deptype IN ('a','i') JOIN pg_class t ON t.oid = d.refobjid JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = d.refobjsubid WHERE s.relkind = 'S' AND t.relnamespace = 'public'::regnamespace`)).rows;
    for (const s of seqs) await client.query(`SELECT setval('"${s.seq}"', GREATEST((SELECT coalesce(max("${s.col}"),0) FROM "${s.tbl}"), 1), (SELECT count(*) > 0 FROM "${s.tbl}"))`);
    await client.query('COMMIT');
    for (const [t, n] of Object.entries(manifest.counts as Record<string, number>)) if ((seen[t] ?? 0) !== n) throw new Error(`Row count mismatch for ${t}: backup ${n}, restored ${seen[t] ?? 0}`);
  } catch (e) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
  if (manifest.uploads && fs.existsSync(path.join(dir, 'uploads.tar.gz'))) {
    fs.mkdirSync(path.dirname(config.storage.uploadDir), { recursive: true });
    execFileSync('tar', ['-xzf', path.join(dir, 'uploads.tar.gz'), '-C', path.dirname(config.storage.uploadDir)]);
  }
  return manifest.counts;
}

const entry = process.argv[1] ?? '';
if (entry.endsWith('backupNode.ts') || entry.endsWith('backupNode.js')) {
  (async () => {
    const mode = process.argv[2];
    if (mode === 'backup') {
      const dir = await backup(arg('out') ?? 'backups');
      console.log(`Backup written to ${dir}`);
    } else if (mode === 'restore') {
      const dir = process.argv[3];
      if (!dir || !process.argv.includes('--yes')) {
        console.error('Usage: npm run restore:node -- <backup-dir> --yes\nThis REPLACES all data in the configured database. Take a fresh backup first.');
        process.exit(2);
      }
      console.log('Restored rows:', await restore(path.resolve(process.env.INIT_CWD ?? process.cwd(), dir)));
    } else {
      console.error('Usage: backupNode.ts backup|restore');
      process.exit(2);
    }
    await pool.end();
  })().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
}
