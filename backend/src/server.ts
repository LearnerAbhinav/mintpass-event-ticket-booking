import { loadConfig } from './config/env.js';
import { createPool } from './db/pool.js';
import { runMigrations } from './db/migrate.js';
import { createApp } from './app.js';

/**
 * HTTP server entrypoint: applies pending SQL migrations (using the direct/unpooled URL
 * when available), starts the Express API on `HOST:PORT`, and drains the pg Pool on exit.
 */
async function main(): Promise<void> {
  const config = loadConfig();

  // Run schema migrations over the unpooled connection so pooler session limits never block DDL.
  if (config.migrationDatabaseUrl !== config.databaseUrl) {
    const migrationPool = createPool(config.migrationDatabaseUrl);
    try {
      await runMigrations(migrationPool);
    } finally {
      await migrationPool.end();
    }
  }

  const pool = createPool(config.databaseUrl);
  if (config.migrationDatabaseUrl === config.databaseUrl) {
    await runMigrations(pool);
  }

  const app = createApp(pool, config);

  const server = app.listen(config.port, config.host, () => {
    console.log(`Event Ticket Booking API listening on http://${config.host}:${config.port}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
