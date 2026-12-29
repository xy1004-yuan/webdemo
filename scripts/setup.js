import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { rootDir } from '../src/config.js';

function envValue(value) {
  if (value === '') return '""';
  if (/^[A-Za-z0-9_.@-]+$/.test(value)) return value;
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = async (label, def = '') => {
    const answer = (await rl.question(def ? `${label} [${def}]: ` : `${label}: `)).trim();
    return answer || def;
  };

  console.log('=== 拾光手记 · 初始化向导 ===');
  console.log('请填写本机 MySQL 信息与站点唯一账号（只需配置一次）。\n');

  const dbHost = await ask('MySQL 主机', '127.0.0.1');
  const dbPortRaw = await ask('MySQL 端口', '3306');
  const dbUser = await ask('MySQL 账号（需要建库建表权限）', 'root');
  const dbPassword = await ask('MySQL 密码（直接回车表示空密码）', '');
  const dbName = await ask('数据库名', 'shiguang_notes');
  console.log('');
  const adminUser = await ask('网站登录账号', 'admin');
  let adminPassword = '';
  while (adminPassword.length < 6) {
    adminPassword = await ask('网站登录密码（至少 6 位）');
    if (adminPassword.length < 6) console.log('密码至少需要 6 位，请重新输入。');
  }
  rl.close();

  const dbPort = Number(dbPortRaw);
  if (!Number.isInteger(dbPort) || dbPort < 1 || dbPort > 65535) {
    console.error('端口号不正确，请重新运行 npm run setup');
    process.exit(1);
  }
  if (!/^[A-Za-z0-9_]+$/.test(dbName)) {
    console.error('数据库名只能包含字母、数字和下划线，请重新运行 npm run setup');
    process.exit(1);
  }

  const envContent = `# 由 npm run setup 生成
HOST=127.0.0.1
PORT=3000

DB_HOST=${envValue(dbHost)}
DB_PORT=${dbPort}
DB_USER=${envValue(dbUser)}
DB_PASSWORD=${envValue(dbPassword)}
DB_NAME=${dbName}

ADMIN_USERNAME=${envValue(adminUser)}
ADMIN_PASSWORD=${envValue(adminPassword)}

SESSION_SECRET=${crypto.randomBytes(32).toString('hex')}
APP_TIMEZONE=Asia/Shanghai
`;

  fs.writeFileSync(path.join(rootDir, '.env'), envContent, 'utf8');
  console.log('\n已写入 .env，正在初始化数据库与账号...\n');

  const result = spawnSync(process.execPath, [path.join(rootDir, 'scripts', 'init-db.js')], {
    cwd: rootDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      DB_HOST: dbHost,
      DB_PORT: String(dbPort),
      DB_USER: dbUser,
      DB_PASSWORD: dbPassword,
      DB_NAME: dbName,
      ADMIN_USERNAME: adminUser,
      ADMIN_PASSWORD: adminPassword,
    },
  });

  if (result.status !== 0) {
    console.error('\n初始化失败：请检查 MySQL 账号、密码和端口是否正确，然后重新运行 npm run setup。');
    process.exit(1);
  }

  console.log('\n初始化完成！');
  console.log(`接下来运行：npm start`);
  console.log(`然后在浏览器打开 http://127.0.0.1:3000 ，用账号「${adminUser}」登录。`);
}

main().catch((err) => {
  console.error('初始化向导出错：', err.message);
  process.exit(1);
});
