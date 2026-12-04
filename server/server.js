const env = require('./config/env');
const { createApp } = require('./app');
const { openPostgres } = require('./db/postgres');
const { hashPassword } = require('./shared/utils/password');

async function initializeAdmin(database) {
  await database.transaction(async (db) => {
    const administrator = await db.prepare("SELECT 1 FROM users WHERE role = 'ADMIN' AND is_active = 1 LIMIT 1").get();
    if (administrator) return;
    if (env.adminPassword.length < 16) {
      throw new Error('Set ALPEN_ADMIN_PASSWORD to at least 16 characters to create the first administrator');
    }
    await db.prepare("INSERT INTO users (username, full_name, password_hash, role) VALUES ('alpen-admin', 'Alpen Administrator', ?, 'ADMIN')")
      .run(hashPassword(env.adminPassword));
  });
}

async function start() {
  if (env.nodeEnv === 'production') {
    if (!env.databaseUrl) throw new Error('DATABASE_URL is required in production');
    if (env.sessionSecret.length < 32 || env.sessionSecret === 'development-only-change-me') {
      throw new Error('SESSION_SECRET must be a random secret with at least 32 characters');
    }
  }

  const db = env.databaseUrl ? openPostgres(env.databaseUrl) : undefined;
  if (db) {
    try {
      await initializeAdmin(db);
    } catch (error) {
      await db.close();
      throw error;
    }
  }
  const app = createApp({ db });
  const server = app.listen(env.port, '0.0.0.0', () => {
    const { port } = server.address();
    if (env.nodeEnv === 'production') {
      console.log(`Alpen listening on port ${port}`);
      return;
    }
    const path = port === 3000 ? '/' : '/?apiBase=/api';
    console.log(`Alpen is ready. Open http://localhost:${port}${path}`);
  });

  function shutdown(signal) {
    console.log(`${signal}: shutting down`);
    server.close(async () => {
      await app.locals.db.close();
      process.exit(0);
    });
  }

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error) => {
  console.error('Alpen startup failed:', error.code || error.message);
  process.exitCode = 1;
});
