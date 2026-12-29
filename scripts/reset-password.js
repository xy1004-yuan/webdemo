import { pool, query } from '../src/db.js';
import { hashPassword } from '../src/auth.js';
import { config } from '../src/config.js';

async function main() {
  const newPassword = process.argv[2];
  const username = process.argv[3] || config.admin.username;
  if (!newPassword || newPassword.length < 6) {
    console.error('用法：npm run account:reset-password -- <新密码(至少6位)> [账号名]');
    process.exit(1);
  }
  const rows = await query('SELECT id FROM users WHERE username = ? LIMIT 1', [username]);
  if (rows.length === 0) {
    console.error(`账号 "${username}" 不存在，请先运行 npm run db:init`);
    process.exit(1);
  }
  const hash = await hashPassword(newPassword);
  await query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, rows[0].id]);
  await query('DELETE FROM sessions WHERE user_id = ?', [rows[0].id]);
  console.log(`账号 "${username}" 的密码已更新，旧登录会话已全部失效。`);
  await pool.end();
}

main().catch(async (err) => {
  console.error('重置密码失败：', err.message);
  await pool.end().catch(() => {});
  process.exit(1);
});
