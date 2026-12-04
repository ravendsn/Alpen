const fs = require('node:fs');
const env = require('../server/config/env');
const { openInitializedDatabase, sqliteRuntime } = require('../server/db/connection');
const { recordAudit } = require('../server/shared/audit/service');
const { hashPassword } = require('../server/shared/utils/password');

async function main() {
  const [mode, ...extraArgs] = process.argv.slice(2);
  if (extraArgs.length || !['--bootstrap', '--reset'].includes(mode)) {
    throw new Error('Choose --bootstrap to create the first Admin, or --reset to reset an existing Admin password.');
  }
  if (env.databaseUrl || env.nodeEnv === 'production') {
    throw new Error('This command recovers admins in a local SQLite database. For Alpen on Render, recover the admin in Supabase.');
  }

  const username = process.env.ADMIN_USERNAME?.trim();
  const password = process.env.ADMIN_PASSWORD;
  if (!username || username.length > 100) throw new Error('Set ADMIN_USERNAME to a valid username.');
  if (!password || password !== password.trim() || password.length < 12 || password.length > 200) {
    throw new Error('Set ADMIN_PASSWORD to 12–200 characters with no leading or trailing whitespace.');
  }
  if (mode === '--reset' && !fs.existsSync(env.dbPath)) {
    throw new Error('The SQLite file does not exist. Check DB_PATH against the running service.');
  }

  const database = sqliteRuntime(openInitializedDatabase(env));
  try {
    const message = await database.transaction(async (db) => {
      if (mode === '--bootstrap' && db.prepare("SELECT 1 FROM users WHERE role = 'ADMIN' LIMIT 1").get()) {
        return 'An Admin already exists. Bootstrap skipped.';
      }

      const account = db.prepare('SELECT id, role, is_active FROM users WHERE username = ?').get(username);
      if (mode === '--reset') {
        if (account?.role !== 'ADMIN' || !account.is_active) {
          throw new Error('Password reset requires an existing, active Admin with that username.');
        }
        db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), account.id);
        await recordAudit(db, { action: 'ADMIN_PASSWORD_RESET', entityType: 'USER', entityId: account.id });
        return 'Admin password reset.';
      }

      const requested = db.prepare('SELECT 1 FROM signup_requests WHERE username = ?').get(username);
      if (account || requested) throw new Error('Choose a username that is unused by any account or signup request.');
      const result = db.prepare("INSERT INTO users (username, full_name, password_hash, role) VALUES (?, 'Administrator', ?, 'ADMIN')")
        .run(username, hashPassword(password));
      await recordAudit(db, { action: 'ADMIN_BOOTSTRAPPED', entityType: 'USER', entityId: result.lastInsertRowid });
      return 'Admin account created.';
    });
    console.log(message);
  } finally {
    await database.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
