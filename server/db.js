import initSqlJs from 'sql.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.CAPTION_DB_PATH || path.join(__dirname, '..', 'caption-engine.db');

let db = null;

export async function getDb() {
  if (db) return db;

  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS captions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      platform TEXT NOT NULL,
      tone TEXT NOT NULL,
      length TEXT NOT NULL,
      include_hashtags INTEGER DEFAULT 1,
      include_emoji INTEGER DEFAULT 1,
      results TEXT NOT NULL,
      image_filename TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`CREATE TABLE IF NOT EXISTS email_deliveries (
    user_id INTEGER NOT NULL, request_id TEXT NOT NULL, fingerprint TEXT NOT NULL,
    recipient TEXT NOT NULL, state TEXT NOT NULL, message_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, request_id)
  )`);

  const columns = queryAll('PRAGMA table_info(captions)').map(column => column.name);
  if (!columns.includes('content_type')) db.run("ALTER TABLE captions ADD COLUMN content_type TEXT DEFAULT 'post'");
  if (!columns.includes('media_manifest')) db.run('ALTER TABLE captions ADD COLUMN media_manifest TEXT');

  try { db.run('CREATE INDEX IF NOT EXISTS idx_captions_user_id ON captions(user_id)'); } catch {}
  try { db.run('CREATE INDEX IF NOT EXISTS idx_captions_created_at ON captions(created_at DESC)'); } catch {}

  saveDb();
  return db;
}

export function saveDb() {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH + '.tmp', buffer);
  fs.renameSync(DB_PATH + '.tmp', DB_PATH);
}

// Helper: run a query and return all rows as objects
export function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

// Helper: run a query and return first row as object
export function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

// Helper: run an INSERT/UPDATE/DELETE and return info
export function run(sql, params = []) {
  db.run(sql, params);
  // Get last insert rowid directly from the database handle
  const rowidRows = queryAll('SELECT last_insert_rowid() as id');
  const lastInsertRowid = rowidRows.length > 0 ? rowidRows[0].id : null;
  const changes = db.getRowsModified();
  saveDb();
  return { lastInsertRowid, changes };
}
