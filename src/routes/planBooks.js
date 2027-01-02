import { Router } from 'express';
import { query, withTransaction } from '../db.js';
import { cleanDate, cleanId, cleanText, HttpError } from '../validators.js';
import { requireAuth } from '../auth.js';
import { todayStr } from '../time.js';
import { addCoinsInTx, settlePendingDays } from '../economy.js';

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
  const rows = await query('SELECT id, plan_date FROM plan_books WHERE id = ? AND user_id = ? LIMIT 1', [
    bookId,
    userId,
  ]);
  if (rows.length === 0) throw HttpError(404, '计划书不存在');
  return { id: rows[0].id, planDate: rows[0].plan_date };
}

function assertPastLocked(planDate, message = '过去的计划书已锁定，不能再修改') {
  if (planDate < todayStr()) throw HttpError(403, message);
}

planBooksRouter.get('/plan-books', async (req, res) => {
  const date = cleanDate(req.query.date);
  const books = await getPlanBooksForDate(req.user.id, date);
  res.json({ date, books });
});

planBooksRouter.post('/plan-books', async (req, res) => {
  const userId = req.user.id;
  const date = cleanDate(req.body?.date);
  if (date < todayStr()) throw HttpError(400, '不能在过去日期新建计划书');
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
  const book = await getOwnedBook(userId, bookId);
  assertPastLocked(book.planDate);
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
  const book = await getOwnedBook(userId, bookId);
  assertPastLocked(book.planDate, '过去的计划书已锁定，不能删除');
  await settlePendingDays(userId);
  const result = await withTransaction(async (conn) => {
    const [items] = await conn.query(
      'SELECT COUNT(*) AS checkedCount FROM plan_items WHERE book_id = ? AND checked = 1',
      [bookId],
    );
    const checkedCount = Number(items[0]?.checkedCount || 0);
    const delta = -checkedCount;
    await conn.query('DELETE FROM plan_books WHERE id = ? AND user_id = ?', [bookId, userId]);
    const coins = await addCoinsInTx(conn, userId, delta);
    return { coins, coinDelta: delta };
  });
  res.json({ ok: true, ...result });
});

planBooksRouter.post('/plan-books/:id/items', async (req, res) => {
  const userId = req.user.id;
  const bookId = cleanId(req.params.id);
  const book = await getOwnedBook(userId, bookId);
  assertPastLocked(book.planDate);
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
    `SELECT pi.id, pi.book_id AS bookId, pi.checked, pb.plan_date AS planDate
       FROM plan_items pi JOIN plan_books pb ON pb.id = pi.book_id
      WHERE pi.id = ? AND pb.user_id = ? LIMIT 1`,
    [itemId, userId],
  );
  if (rows.length === 0) throw HttpError(404, '条目不存在');
  const item = rows[0];
  const today = todayStr();

  const wantsContent = req.body && req.body.content !== undefined;
  const wantsChecked = req.body && req.body.checked !== undefined;
  if (!wantsContent && !wantsChecked) throw HttpError(400, '没有需要修改的内容');

  let content = null;
  if (wantsContent) {
    if (item.planDate < today) {
      throw HttpError(403, '过去的计划书已锁定，不能修改条目');
    }
    content = cleanText(req.body.content, { field: '条目内容', max: 300 });
  }

  let nextChecked = null;
  if (wantsChecked) {
    if (typeof req.body.checked !== 'boolean') throw HttpError(400, '完成状态格式不正确');
    if (item.planDate < today) {
      throw HttpError(403, '过去的任务已锁定，不能再更改完成状态');
    }
    if (item.planDate > today) {
      throw HttpError(400, '还没到这一天，暂时不能勾选任务');
    }
    nextChecked = req.body.checked;
  }

  await settlePendingDays(userId);
  const result = await withTransaction(async (conn) => {
    const [locked] = await conn.query('SELECT checked FROM plan_items WHERE id = ? FOR UPDATE', [itemId]);
    const currentChecked = Boolean(locked[0]?.checked);
    const sets = [];
    const params = [];
    let delta = 0;
    if (wantsContent) {
      sets.push('content = ?');
      params.push(content);
    }
    if (wantsChecked) {
      delta = (nextChecked ? 1 : 0) - (currentChecked ? 1 : 0);
      sets.push('checked = ?');
      params.push(nextChecked ? 1 : 0);
    }
    if (sets.length > 0) {
      params.push(itemId);
      await conn.query(`UPDATE plan_items SET ${sets.join(', ')} WHERE id = ?`, params);
      await conn.query('UPDATE plan_books SET updated_at = ? WHERE id = ? AND user_id = ?', [
        Date.now(),
        item.bookId,
        userId,
      ]);
    }
    const coins = await addCoinsInTx(conn, userId, delta);
    return { coins, coinDelta: delta };
  });
  res.json({ ok: true, ...result });
});

planBooksRouter.delete('/plan-items/:id', async (req, res) => {
  const userId = req.user.id;
  const itemId = cleanId(req.params.id);
  const rows = await query(
    `SELECT pi.book_id AS bookId, pi.checked, pb.plan_date AS planDate
       FROM plan_items pi JOIN plan_books pb ON pb.id = pi.book_id
      WHERE pi.id = ? AND pb.user_id = ? LIMIT 1`,
    [itemId, userId],
  );
  if (rows.length === 0) throw HttpError(404, '条目不存在');
  const item = rows[0];
  assertPastLocked(item.planDate, '过去的计划书已锁定，不能删除条目');
  await settlePendingDays(userId);
  const result = await withTransaction(async (conn) => {
    const [locked] = await conn.query('SELECT checked FROM plan_items WHERE id = ? FOR UPDATE', [itemId]);
    const checked = Boolean(locked[0]?.checked);
    const delta = checked ? -1 : 0;
    await conn.query('DELETE FROM plan_items WHERE id = ?', [itemId]);
    await conn.query('UPDATE plan_books SET updated_at = ? WHERE id = ? AND user_id = ?', [
      Date.now(),
      item.bookId,
      userId,
    ]);
    const coins = await addCoinsInTx(conn, userId, delta);
    return { coins, coinDelta: delta };
  });
  res.json({ ok: true, ...result });
});
