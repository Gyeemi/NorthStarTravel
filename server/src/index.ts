import { config } from './config.js';
import { createApp } from './app.js';
import { migrate } from './db/migrate.js';
import { logger } from './lib/logger.js';
import { pool } from './db/pool.js';

async function main() {
  const applied = await migrate(); // safe to run on every start: only applies new migrations
  if (applied.length) logger.info({ applied }, 'database migrated');
  const app = createApp();
  const server = app.listen(config.port, '0.0.0.0', () => logger.info(`North Star Travel API listening on :${config.port} (${config.env})`));
  const stop = (sig: string) => {
    logger.info(`${sig} received, shutting down`);
    server.close(() => pool.end().then(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => stop('SIGTERM'));
  process.on('SIGINT', () => stop('SIGINT'));
}
main().catch((e) => {
  logger.fatal({ err: e }, 'failed to start');
  process.exit(1);
});
