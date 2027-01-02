import fs from 'node:fs';
import path from 'node:path';
import { pool, query } from './db.js';
import { config, rootDir } from './config.js';
import { todayStr } from './time.js';

async function columnExists(table, column) {
  const rows = await query(
    `SELECT COUNT(*) AS count
       FROM information_schema.columns
      WHERE table_schema = ? AND table_name = ? AND column_name = ?`,
    [config.db.database, table, column],
  );
  return Number(rows[0]?.count || 0) > 0;
}

async function ensureColumn(table, column, alterSql) {
  if (await columnExists(table, column)) return false;
  await pool.query(alterSql);
  return true;
}

/** 自动补齐新版本需要的表与字段（幂等，可在每次启动时运行）。 */
export async function migrate() {
  const schemaPath = path.join(rootDir, 'db', 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  for (const statement of schema.split(';').map((s) => s.trim()).filter(Boolean)) {
    await pool.query(statement);
  }

  await ensureColumn('users', 'coins', 'ALTER TABLE users ADD COLUMN coins INT NOT NULL DEFAULT 0');
  await ensureColumn('users', 'coin_start_date', 'ALTER TABLE users ADD COLUMN coin_start_date DATE NULL');

  const today = todayStr();
  await query('UPDATE users SET coin_start_date = ? WHERE coin_start_date IS NULL', [today]);
  await query('INSERT IGNORE INTO user_looks (user_id, updated_at) SELECT id, ? FROM users', [Date.now()]);
}
