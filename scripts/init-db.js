import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { config, rootDir } from '../src/config.js';
import { hashPassword } from '../src/auth.js';
import { todayStr } from '../src/time.js';

function fail(message) {
  console.error(`[db:init] ${message}`);
  process.exit(1);
}

async function main() {
  const dbName = config.db.database;
  if (!/^[A-Za-z0-9_]+$/.test(dbName)) fail('DB_NAME 只能包含字母、数字和下划线');

  const username = process.argv[2] || config.admin.username;
  const password = process.argv[3] || config.admin.password;
  if (!username) fail('缺少管理员账号，请在 .env 中设置 ADMIN_USERNAME 或传入参数');
  if (!password || password.length < 6) fail('管理员密码至少 6 位，请在 .env 中设置 ADMIN_PASSWORD 或传入参数');
  if (username.length > 64) fail('管理员账号最长 64 个字符');

  const schema = fs.readFileSync(path.join(rootDir, 'db', 'schema.sql'), 'utf8');

  const conn = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    multipleStatements: true,
    charset: 'utf8mb4',
    allowPublicKeyRetrieval: true,
  });

  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    await conn.query(`USE \`${dbName}\``);
    await conn.query(schema);

    const [rows] = await conn.query('SELECT id FROM users WHERE username = ? LIMIT 1', [username]);
    if (rows.length > 0) {
      console.log(`[db:init] 数据库和表已就绪；账号 "${username}" 已存在，未修改密码。`);
      console.log('[db:init] 如需修改密码：npm run account:reset-password -- <新密码>');
    } else {
      const hash = await hashPassword(password);
      await conn.query(
        'INSERT INTO users (username, password_hash, created_at, coin_start_date) VALUES (?, ?, ?, ?)',
        [username, hash, Date.now(), todayStr()],
      );
      await conn.query('INSERT IGNORE INTO user_looks (user_id, updated_at) SELECT id, ? FROM users WHERE username = ?', [
        Date.now(),
        username,
      ]);
      console.log(`[db:init] 数据库和表已创建，管理员账号 "${username}" 已创建。`);
    }
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('[db:init] 失败：', err.message);
  process.exit(1);
});
