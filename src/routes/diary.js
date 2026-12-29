import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../auth.js';
import { cleanDate, cleanId, cleanText, HttpError } from '../validators.js';
import { todayStr } from '../time.js';

export const diariesRouter = Router();
diariesRouter.use(requireAuth);

function rowToDiary(row) {
  if (!row) return null;
  return {
    id: row.id,
    date: row.diary_date,
    title: row.title || '',
    body: row.body,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export async function getDiaryForDate(userId, date) {
  const rows = await query(
    `SELECT id, diary_date, title, body, created_at, updated_at
       FROM diaries WHERE user_id = ? AND diary_date = ? LIMIT 1`,
    [userId, date],
  );
  return rowToDiary(rows[0]);
}

diariesRouter.get('/diaries', async (req, res) => {
  const date = cleanDate(req.query.date);
  const diary = await getDiaryForDate(req.user.id, date);
  res.json({ date, diary });
});

diariesRouter.post('/diaries', async (req, res) => {
  const userId = req.user.id;
  const date = cleanDate(req.body?.date);
  const today = todayStr();
  if (date !== today) throw HttpError(400, '只能写今天的日记');
  const title = cleanText(req.body?.title, { field: '标题', max: 120, required: false });
  const body = cleanText(req.body?.body, { field: '日记正文', max: 20000 });
  const existing = await getDiaryForDate(userId, date);
  if (existing) throw HttpError(409, '今天已经有一篇日记了，可以直接编辑');
  const now = Date.now();
  const result = await query(
    'INSERT INTO diaries (user_id, diary_date, title, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [userId, date, title || null, body, now, now],
  );
  res.status(201).json({
    diary: { id: result.insertId, date, title, body, createdAt: now, updatedAt: now },
  });
});

diariesRouter.patch('/diaries/:id', async (req, res) => {
  const userId = req.user.id;
  const id = cleanId(req.params.id);
  const rows = await query(
    'SELECT id, diary_date, title, body, created_at, updated_at FROM diaries WHERE id = ? AND user_id = ? LIMIT 1',
    [id, userId],
  );
  const existing = rowToDiary(rows[0]);
  if (!existing) throw HttpError(404, '日记不存在');
  const title =
    req.body?.title !== undefined
      ? cleanText(req.body.title, { field: '标题', max: 120, required: false })
      : existing.title;
  const body =
    req.body?.body !== undefined ? cleanText(req.body.body, { field: '日记正文', max: 20000 }) : existing.body;
  const now = Date.now();
  await query('UPDATE diaries SET title = ?, body = ?, updated_at = ? WHERE id = ? AND user_id = ?', [
    title || null,
    body,
    now,
    id,
    userId,
  ]);
  res.json({ diary: { ...existing, title, body, updatedAt: now } });
});

diariesRouter.delete('/diaries/:id', async (req, res) => {
  const userId = req.user.id;
  const id = cleanId(req.params.id);
  const rows = await query('SELECT id FROM diaries WHERE id = ? AND user_id = ? LIMIT 1', [id, userId]);
  if (rows.length === 0) throw HttpError(404, '日记不存在');
  await query('DELETE FROM diaries WHERE id = ? AND user_id = ?', [id, userId]);
  res.json({ ok: true });
});
