/** Development database: a real PostgreSQL server (embedded binaries), stored in ./.data/pg. Not for production. */
import EmbeddedPostgres from 'embedded-postgres';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from '../config.js';

const dir = path.join(REPO_ROOT, '.data', 'pg');
const port = Number(process.env.DEV_DB_PORT || 54329);
const fresh = !fs.existsSync(path.join(dir, 'PG_VERSION'));
const pg = new EmbeddedPostgres({ databaseDir: dir, user: 'nst', password: 'nst_dev_password', port, persistent: true, onLog: () => undefined, onError: (e) => console.error(String(e)) });

if (fresh) await pg.initialise();
await pg.start();
if (fresh) await pg.createDatabase('northstar');
console.log(`Dev PostgreSQL running on 127.0.0.1:${port} (db: northstar, user: nst). Press Ctrl+C to stop.`);
const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
setInterval(() => undefined, 1 << 30);
