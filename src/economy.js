import { query, withTransaction } from './db.js';
import { todayStr } from './time.js';
import { HttpError } from './validators.js';
import { ITEMS, SLOTS, getItem, sanitizeLook } from '../public/js/shopCatalog.js';

const SLOT_COLUMNS = new Set(SLOTS.map((s) => s.key));

async function run(conn, sql, params = []) {
  if (conn) {
    const [rows] = await conn.query(sql, params);
    return rows;
  }
  return query(sql, params);
}

export async function getUserCoins(userId) {
  const rows = await query('SELECT coins FROM users WHERE id = ? LIMIT 1', [userId]);
  return Number(rows[0]?.coins || 0);
}

export async function getUserLook(userId, conn = null) {
  await run(conn, 'INSERT IGNORE INTO user_looks (user_id, updated_at) VALUES (?, ?)', [userId, Date.now()]);
  const rows = await run(
    conn,
    'SELECT hair, outfit, hat, glasses, handheld, bag FROM user_looks WHERE user_id = ? LIMIT 1',
    [userId],
  );
  const row = rows[0] || {};
  return sanitizeLook({
    hair: row.hair,
    outfit: row.outfit,
    hat: row.hat,
    glasses: row.glasses,
    handheld: row.handheld,
    bag: row.bag,
  });
}

export async function getOwnedIds(userId, conn = null) {
  const owned = new Set(ITEMS.filter((item) => item.price === 0).map((item) => item.id));
  const rows = await run(conn, 'SELECT item_id FROM user_items WHERE user_id = ?', [userId]);
  for (const row of rows) {
    if (getItem(row.item_id)) owned.add(row.item_id);
  }
  return [...owned];
}

export async function getShopState(userId) {
  const [coins, look, owned] = await Promise.all([getUserCoins(userId), getUserLook(userId), getOwnedIds(userId)]);
  return { coins, look, owned };
}

export async function addCoinsInTx(conn, userId, delta) {
  if (!delta) {
    const rows = await run(conn, 'SELECT coins FROM users WHERE id = ? LIMIT 1', [userId]);
    return Number(rows[0]?.coins || 0);
  }
  await conn.query('UPDATE users SET coins = coins + ? WHERE id = ?', [delta, userId]);
  const rows = await run(conn, 'SELECT coins FROM users WHERE id = ? LIMIT 1', [userId]);
  return Number(rows[0]?.coins || 0);
}

/** 按北京时间结算所有已过去、尚未结算的计划日期：每个未完成条目扣 1 枚金币。 */
export async function settlePendingDays(userId) {
  const today = todayStr();
  return withTransaction(async (conn) => {
    const [users] = await conn.query(
      'SELECT coins, coin_start_date FROM users WHERE id = ? FOR UPDATE',
      [userId],
    );
    const user = users[0];
    if (!user) throw HttpError(404, '用户不存在');

    let startDate = user.coin_start_date;
    if (!startDate) {
      startDate = today;
      await conn.query('UPDATE users SET coin_start_date = ? WHERE id = ?', [startDate, userId]);
    }

    const [days] = await conn.query(
      `SELECT DISTINCT pb.plan_date AS date
         FROM plan_books pb
        WHERE pb.user_id = ? AND pb.plan_date < ? AND pb.plan_date >= ?
          AND NOT EXISTS (
            SELECT 1 FROM daily_settlements ds
             WHERE ds.user_id = pb.user_id AND ds.settle_date = pb.plan_date
          )
        ORDER BY pb.plan_date ASC`,
      [userId, today, startDate],
    );

    const settledDays = [];
    let totalPenalty = 0;
    let coins = Number(user.coins);
    for (const { date } of days) {
      const [stats] = await conn.query(
        `SELECT COUNT(pi.id) AS total, COALESCE(SUM(pi.checked = 1), 0) AS completed
           FROM plan_books pb
           JOIN plan_items pi ON pi.book_id = pb.id
          WHERE pb.user_id = ? AND pb.plan_date = ?`,
        [userId, date],
      );
      const total = Number(stats[0]?.total || 0);
      const completed = Number(stats[0]?.completed || 0);
      const unfinished = total - completed;
      const delta = -unfinished;
      const [insert] = await conn.query(
        `INSERT IGNORE INTO daily_settlements
           (user_id, settle_date, total_items, completed_items, unfinished_items, coin_delta, settled_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [userId, date, total, completed, unfinished, delta, Date.now()],
      );
      if (insert.affectedRows === 1) {
        totalPenalty += unfinished;
        coins -= unfinished;
        settledDays.push({ date, total, completed, unfinished, delta });
      }
    }
    if (totalPenalty > 0) {
      await conn.query('UPDATE users SET coins = ? WHERE id = ?', [coins, userId]);
    }
    return { settledDays, totalPenalty, coins };
  });
}

export async function buyItem(userId, itemId) {
  const item = getItem(itemId);
  if (!item) throw HttpError(404, '这件装扮不存在');
  if (item.price <= 0) throw HttpError(400, '基础装扮不需要购买');

  return withTransaction(async (conn) => {
    const [users] = await conn.query('SELECT coins FROM users WHERE id = ? FOR UPDATE', [userId]);
    const coins = Number(users[0]?.coins || 0);
    const [ownedRows] = await conn.query(
      'SELECT 1 FROM user_items WHERE user_id = ? AND item_id = ? LIMIT 1',
      [userId, itemId],
    );
    if (ownedRows.length > 0) throw HttpError(400, '已经拥有这件装扮了');
    if (coins < item.price) throw HttpError(400, `金币不足，还差 ${item.price - coins} 枚`);

    const newCoins = coins - item.price;
    await conn.query('UPDATE users SET coins = ? WHERE id = ?', [newCoins, userId]);
    await conn.query('INSERT INTO user_items (user_id, item_id, acquired_at) VALUES (?, ?, ?)', [
      userId,
      itemId,
      Date.now(),
    ]);
    await getUserLook(userId, conn);
    await conn.query(`UPDATE user_looks SET ${item.slot} = ?, updated_at = ? WHERE user_id = ?`, [
      itemId,
      Date.now(),
      userId,
    ]);
    return {
      coins: newCoins,
      coinDelta: -item.price,
      itemId,
      look: await getUserLook(userId, conn),
      ownedIds: await getOwnedIds(userId, conn),
    };
  });
}

export async function equipItem(userId, slot, rawItemId) {
  if (!SLOT_COLUMNS.has(slot)) throw HttpError(400, '装扮部位不正确');
  const slotDef = SLOTS.find((s) => s.key === slot);
  const itemId = rawItemId === null || rawItemId === undefined || rawItemId === '' ? null : String(rawItemId);

  if (itemId === null) {
    if (!slotDef.multi) throw HttpError(400, '发型和服装需要选择一件');
  } else {
    const item = getItem(itemId);
    if (!item || item.slot !== slot) throw HttpError(400, '装扮与部位不匹配');
    if (item.price > 0) {
      const owned = await query(
        'SELECT 1 FROM user_items WHERE user_id = ? AND item_id = ? LIMIT 1',
        [userId, itemId],
      );
      if (owned.length === 0) throw HttpError(403, '还没有拥有这件装扮');
    }
  }

  return withTransaction(async (conn) => {
    await getUserLook(userId, conn);
    await conn.query(`UPDATE user_looks SET ${slot} = ?, updated_at = ? WHERE user_id = ?`, [
      itemId,
      Date.now(),
      userId,
    ]);
    return { look: await getUserLook(userId, conn) };
  });
}
