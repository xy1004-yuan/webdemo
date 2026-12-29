import { Router } from 'express';
import { query, withTransaction } from '../db.js';
import { cleanDate, cleanId, cleanText, HttpError } from '../validators.js';
import { requireAuth } from '../auth.js';

export const planBooksRouter = Router();
planBooksRouter.use(requireAuth);

export async function getPlanBooksForDate(userId, date) {
  const books = await query(
    `SELECT id, plan_date AS date, title
       FROM plan_books
      WHERE user_id = ? AND plan_date = ?
      ORDER BY id ASC`,
    [userId, date],
  );
  if (books.length === 0) return [];
  const items = await query(
    `SELECT pi.id, pi.book_id AS bookId, pi.content, pi.checked
       FROM plan_items pi
       JOIN plan_books pb ON pb.id = pi.book_id
      WHERE pb.user_id = ? AND pb.plan_date = ?
      ORDER BY pi.position ASC, pi.id ASC`,
    [userId, date],
  );
  const byBook = new Map(books.map((b) => [b.id, { ...b, items: [] }]));
  for (const item of items) {
    const book = byBook.get(item.bookId);
    if (book) {
      book.items.push({ id: item.id, content: item.content, checked: Boolean(item.checked) });
    }
  }
  return [...byBook.values()];
}

async function getOwnedBook(userId, bookId) {
  const rows = await query('SELECT id FROM plan_books WHERE id = ? AND user_id = ? LIMIT 1', [
    bookId,
    userId,
  ]);
  if (rows.length === 0) throw HttpError(404, '计划书不存在');
  return rows[0];
}

planBooksRouter.get('/plan-books', async (req, res) => {
  const date = cleanDate(req.query.date);
  const books = await getPlanBooksForDate(req.user.id, date);
  res.json({ date, books });
});

planBooksRouter.post('/plan-books', async (req, res) => {
  const userId = req.user.id;
  const date = cleanDate(req.body?.date);
  const title = cleanText(req.body?.title, { field: '计划书标题', max: 120 });
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  if (rawItems.length > 100) throw HttpError(400, '一份计划书最多 100 个条目');
  const items = [];
  for (const raw of rawItems) {
    if (typeof raw !== 'string') throw HttpError(400, '条目格式不正确');
    const text = raw.trim();
    if (!text) continue;
    if (text.length > 300) throw HttpError(400, '条目不能超过 300 个字符');
    items.push(text);
  }
  const now = Date.now();
  const bookId = await withTransaction(async (conn) => {
    const [result] = await conn.query(
      'INSERT INTO plan_books (user_id, plan_date, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      [userId, date, title, now, now],
    );
    const id = result.insertId;
    let position = 0;
    for (const text of items) {
      await conn.query(
        'INSERT INTO plan_items (book_id, content, checked, position, created_at) VALUES (?, ?, 0, ?, ?)',
        [id, text, position++, now],
      );
    }
    return id;
  });
  const books = await getPlanBooksForDate(userId, date);
  res.status(201).json({ book: books.find((b) => b.id === bookId), books });
});

planBooksRouter.patch('/plan-books/:id', async (req, res) => {
  const userId = req.user.id;
  const bookId = cleanId(req.params.id);
  const title = cleanText(req.body?.title, { field: '计划书标题', max: 120 });
  await getOwnedBook(userId, bookId);
  await query('UPDATE plan_books SET title = ?, updated_at = ? WHERE id = ? AND user_id = ?', [
    title,
    Date.now(),
    bookId,
    userId,
  ]);
  res.json({ ok: true });
});

planBooksRouter.delete('/plan-books/:id', async (req, res) => {
  const userId = req.user.id;
  const bookId = cleanId(req.params.id);
  await getOwnedBook(userId, bookId);
  await query('DELETE FROM plan_books WHERE id = ? AND user_id = ?', [bookId, userId]);
  res.json({ ok: true });
});

planBooksRouter.post('/plan-books/:id/items', async (req, res) => {
  const userId = req.user.id;
  const bookId = cleanId(req.params.id);
  await getOwnedBook(userId, bookId);
  const content = cleanText(req.body?.content, { field: '条目内容', max: 300 });
  const rows = await query('SELECT COALESCE(MAX(position), -1) AS maxPos FROM plan_items WHERE book_id = ?', [
    bookId,
  ]);
  const position = Number(rows[0].maxPos) + 1;
  const now = Date.now();
  const result = await query(
    'INSERT INTO plan_items (book_id, content, checked, position, created_at) VALUES (?, ?, 0, ?, ?)',
    [bookId, content, position, now],
  );
  await query('UPDATE plan_books SET updated_at = ? WHERE id = ? AND user_id = ?', [now, bookId, userId]);
  res.status(201).json({ item: { id: result.insertId, content, checked: false } });
});

planBooksRouter.patch('/plan-items/:id', async (req, res) => {
  const userId = req.user.id;
  const itemId = cleanId(req.params.id);
  const rows = await query(
    `SELECT pi.id, pi.book_id AS bookId
       FROM plan_items pi JOIN plan_books pb ON pb.id = pi.book_id
      WHERE pi.id = ? AND pb.user_id = ? LIMIT 1`,
    [itemId, userId],
  );
  if (rows.length === 0) throw HttpError(404, '条目不存在');
  const sets = [];
  const params = [];
  if (req.body && req.body.content !== undefined) {
    sets.push('content = ?');
    params.push(cleanText(req.body.content, { field: '条目内容', max: 300 }));
  }
  if (req.body && req.body.checked !== undefined) {
    if (typeof req.body.checked !== 'boolean') throw HttpError(400, '完成状态格式不正确');
    sets.push('checked = ?');
    params.push(req.body.checked ? 1 : 0);
  }
  if (sets.length === 0) throw HttpError(400, '没有需要修改的内容');
  params.push(itemId);
  await query(`UPDATE plan_items SET ${sets.join(', ')} WHERE id = ?`, params);
  await query('UPDATE plan_books SET updated_at = ? WHERE id = ? AND user_id = ?', [
    Date.now(),
    rows[0].bookId,
    userId,
  ]);
  res.json({ ok: true });
});

planBooksRouter.delete('/plan-items/:id', async (req, res) => {
  const userId = req.user.id;
  const itemId = cleanId(req.params.id);
  const rows = await query(
    `SELECT pi.book_id AS bookId
       FROM plan_items pi JOIN plan_books pb ON pb.id = pi.book_id
      WHERE pi.id = ? AND pb.user_id = ? LIMIT 1`,
    [itemId, userId],
  );
  if (rows.length === 0) throw HttpError(404, '条目不存在');
  await query('DELETE FROM plan_items WHERE id = ?', [itemId]);
  await query('UPDATE plan_books SET updated_at = ? WHERE id = ? AND user_id = ?', [
    Date.now(),
    rows[0].bookId,
    userId,
  ]);
  res.json({ ok: true });
});
