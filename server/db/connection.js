const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function ensureParentDirectory(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function openDatabase(filePath) {
  ensureParentDirectory(filePath);
  const db = new DatabaseSync(filePath);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000');
  return db;
}

function initializeSchema(db, schemaPath) {
  const hasTables = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' LIMIT 1").get();
  if (hasTables) {
    ensureCompatibilityMigrations(db);
    return db;
  }

  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schemaSql);
  ensureCompatibilityMigrations(db);
  return db;
}

function ensureCompatibilityMigrations(db) {
  const customerColumns = db.prepare('PRAGMA table_info(customers)').all();
  if (customerColumns.length && !customerColumns.some((column) => column.name === 'email')) {
    db.exec('ALTER TABLE customers ADD COLUMN email TEXT');
  }
  const userColumns = db.prepare('PRAGMA table_info(users)').all();
  if (userColumns.length && !userColumns.some((column) => column.name === 'profile_photo_data')) {
    db.exec('ALTER TABLE users ADD COLUMN profile_photo_data BLOB');
  }
  if (userColumns.length && !userColumns.some((column) => column.name === 'profile_photo_mime')) {
    db.exec('ALTER TABLE users ADD COLUMN profile_photo_mime TEXT');
  }
  const productColumns = db.prepare('PRAGMA table_info(products)').all();
  if (productColumns.length && !productColumns.some((column) => column.name === 'image_data')) {
    db.exec('ALTER TABLE products ADD COLUMN image_data BLOB');
  }
  if (productColumns.length && !productColumns.some((column) => column.name === 'image_mime')) {
    db.exec('ALTER TABLE products ADD COLUMN image_mime TEXT');
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS signup_requests (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING','APPROVED','DECLINED')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      decided_at TEXT,
      decided_by INTEGER REFERENCES users(id)
    );
    CREATE INDEX IF NOT EXISTS idx_signup_requests_status ON signup_requests(status, created_at);
  `);
}

function openInitializedDatabase({ dbPath, schemaPath }) {
  return initializeSchema(openDatabase(dbPath), schemaPath);
}

function sqliteTransaction(db, callback) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = callback();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function sqliteRuntime(connection) {
  let tail = Promise.resolve();
  function queue(callback) {
    const task = tail.then(callback);
    tail = task.catch(() => {});
    return task;
  }

  const runtime = {
    prepare(sql) {
      const statement = connection.prepare(sql);
      return {
        all: (...parameters) => queue(() => statement.all(...parameters)),
        get: (...parameters) => queue(() => statement.get(...parameters)),
        run: (...parameters) => queue(() => statement.run(...parameters)),
      };
    },
    close: () => queue(() => connection.close()),
    transaction: (callback) => queue(async () => {
      connection.exec('BEGIN IMMEDIATE');
      try {
        const result = await callback(connection);
        connection.exec('COMMIT');
        return result;
      } catch (error) {
        connection.exec('ROLLBACK');
        throw error;
      }
    }),
  };
  return runtime;
}

module.exports = {
  openDatabase,
  initializeSchema,
  openInitializedDatabase,
  sqliteRuntime,
  sqliteTransaction,
  transaction: (db, callback) => db.transaction(callback),
};
