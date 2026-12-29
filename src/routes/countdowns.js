import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../auth.js';
import { cleanDate, cleanId, cleanText, HttpError } from '../validators.js';
import { diffDays, todayStr } from '../time.js';

export const countdownsRouter = Router();
countdownsRouter.use(requireAuth);

/** Permanently remove countdowns whose target date has fully passed. */
export async function cleanupExpiredCountdowns(userId) {
  await query('DELETE FROM countdowns WHERE user_id = ? AND target_date < ?', [userId, todayStr()]);
}

export async function getActiveCountdowns(userId) {
  await cleanupExpiredCountdowns(userId);
  const today = todayStr();
  const rows = await query(
    `SELECT id, title, target_date, created_at
       FROM countdowns
      WHERE user_id = ? AND target_date >= ?
      ORDER BY target_date ASC, id ASC`,
    [userId, today],
  );
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    targetDate: row.target_date,
    daysLeft: diffDays(today, row.target_date),
    createdAt: Number(row.created_at),
  }));
}

countdownsRouter.get('/countdowns', async (req, res) => {
  const countdowns = await getActiveCountdowns(req.user.id);
  res.json({ today: todayStr(), countdowns });
});

countdownsRouter.post('/countdowns', async (req, res) => {
  const userId = req.user.id;
  const title = cleanText(req.body?.title, { field: '倒计时标题', max: 120 });
  const targetDate = cleanDate(req.body?.targetDate, '目标日期');
  const today = todayStr();
  if (targetDate < today) throw HttpError(400, '目标日期不能早于今天');
  const now = Date.now();
  const result = await query(
    'INSERT INTO countdowns (user_id, title, target_date, created_at) VALUES (?, ?, ?, ?)',
    [userId, title, targetDate, now],
  );
  res.status(201).json({
    countdown: {
      id: result.insertId,
      title,
      targetDate,
      daysLeft: diffDays(today, targetDate),
      createdAt: now,
    },
  });
});

countdownsRouter.delete('/countdowns/:id', async (req, res) => {
  const userId = req.user.id;
  const id = cleanId(req.params.id);
  const rows = await query('SELECT id FROM countdowns WHERE id = ? AND user_id = ? LIMIT 1', [id, userId]);
  if (rows.length === 0) throw HttpError(404, '倒计时不存在');
  await query('DELETE FROM countdowns WHERE id = ? AND user_id = ?', [id, userId]);
  res.json({ ok: true });
});
