import { Router } from 'express';
import { createSession, destroySession, resolveSession, verifyPassword } from '../auth.js';
import { query } from '../db.js';
import { getUserCoins, getUserLook, settlePendingDays } from '../economy.js';

export const authRouter = Router();

async function buildSessionPayload(user) {
  const settlement = await settlePendingDays(user.id);
  const [coins, look] = await Promise.all([getUserCoins(user.id), getUserLook(user.id)]);
  return {
    user: { id: user.id, username: user.username, coins, look },
    settlement,
  };
}

authRouter.post('/login', async (req, res) => {
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!rawUsername || !password) {
    return res.status(400).json({ error: '请输入账号和密码' });
  }
  const rows = await query('SELECT id, username, password_hash FROM users WHERE username = ? LIMIT 1', [
    rawUsername,
  ]);
  const user = rows[0];
  const ok = user ? await verifyPassword(password, user.password_hash) : false;
  if (!ok) {
    return res.status(401).json({ error: '账号或密码不正确' });
  }
  await createSession(res, user.id);
  return res.json(await buildSessionPayload(user));
});

authRouter.post('/logout', async (req, res) => {
  await destroySession(req, res);
  res.json({ ok: true });
});

authRouter.get('/me', async (req, res) => {
  const user = await resolveSession(req);
  if (!user) return res.status(401).json({ error: '未登录' });
  return res.json(await buildSessionPayload(user));
});
