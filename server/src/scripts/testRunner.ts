/** Starts a throw-away PostgreSQL (or uses TEST_DATABASE_URL), then runs the integration tests against it. */
import EmbeddedPostgres from 'embedded-postgres';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const external = process.env.TEST_DATABASE_URL;
let pg: EmbeddedPostgres | null = null;
let url = external;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nst-test-'));
if (!url) {
  const port = 54400 + Math.floor(Math.random() * 400);
  pg = new EmbeddedPostgres({ databaseDir: path.join(tmp, 'pg'), user: 'nst', password: 'nst', port, persistent: false, onLog: () => undefined, onError: () => undefined });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase('nst_test');
  url = `postgres://nst:nst@127.0.0.1:${port}/nst_test`;
}
fs.mkdirSync(path.join(tmp, 'dist'), { recursive: true });
fs.writeFileSync(path.join(tmp, 'dist', 'index.html'), '<!doctype html><html><head><!--app-head--></head><body><div id="root"></div></body></html>');
const files = fs.readdirSync(path.resolve('src/tests')).filter((f) => f.endsWith('.test.ts')).map((f) => path.join('src/tests', f));
const child = spawn(process.execPath, ['--import', 'tsx', '--test', '--test-concurrency=1', '--test-reporter=spec', ...files], {
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'test', DATABASE_URL: url, UPLOAD_DIR: path.join(tmp, 'uploads'), TMP_DIR: path.join(tmp, 'tmp'), CLIENT_DIST: path.join(tmp, 'dist'), TRUST_PROXY: '1', MAX_IMAGE_MB: '1', PUBLIC_URL: 'https://example.test' },
});
const code: number = await new Promise((r) => child.on('exit', (c) => r(c ?? 1)));
if (pg) await pg.stop();
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(code);
