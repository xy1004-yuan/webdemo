import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../auth.js';
import { cleanDate, HttpError } from '../validators.js';
import {
  diffDays,
  endOfMonth,
  endOfWeek,
  endOfYear,
  startOfMonth,
  startOfWeek,
  startOfYear,
  todayStr,
} from '../time.js';
import { getPlanBooksForDate } from './planBooks.js';
import { getDiaryForDate } from './diary.js';
import { getFocusRecordsForDate } from './focus.js';
import { cleanupExpiredCountdowns, getActiveCountdowns } from './countdowns.js';

export const calendarRouter = Router();
calendarRouter.use(requireAuth);

calendarRouter.get('/calendar', async (req, res) => {
  const userId = req.user.id;
  const year = Number(req.query.year);
  const month = Number(req.query.month);
  if (!Number.isInteger(year) || year < 1970 || year > 2100) throw HttpError(400, '年份不正确');
  if (!Number.isInteger(month) || month < 1 || month > 12) throw HttpError(400, '月份不正确');
  const start = `${year}-${String(month).padStart(2, '0')}-01`;
  const end = endOfMonth(start);

  await cleanupExpiredCountdowns(userId);

  const [planRows, focusRows, diaryRows, countdownRows] = await Promise.all([
    query(
      `SELECT pb.plan_date AS date, COUNT(DISTINCT pb.id) AS books, COUNT(pi.id) AS items
         FROM plan_books pb
         LEFT JOIN plan_items pi ON pi.book_id = pb.id
        WHERE pb.user_id = ? AND pb.plan_date BETWEEN ? AND ?
        GROUP BY pb.plan_date`,
      [userId, start, end],
    ),
    query(
      `SELECT study_date AS date, COUNT(*) AS count, COALESCE(SUM(duration_minutes), 0) AS minutes
         FROM focus_records
        WHERE user_id = ? AND study_date BETWEEN ? AND ?
        GROUP BY study_date`,
      [userId, start, end],
    ),
    query(
      'SELECT diary_date AS date FROM diaries WHERE user_id = ? AND diary_date BETWEEN ? AND ?',
      [userId, start, end],
    ),
    query(
      `SELECT target_date AS date, COUNT(*) AS count
         FROM countdowns
        WHERE user_id = ? AND target_date BETWEEN ? AND ?
        GROUP BY target_date`,
      [userId, start, end],
    ),
  ]);

  const days = {};
  const ensure = (date) => {
    if (!days[date]) {
      days[date] = { planBooks: 0, planItems: 0, focusRecords: 0, focusMinutes: 0, hasDiary: false, countdowns: 0 };
    }
    return days[date];
  };
  for (const row of planRows) {
    const d = ensure(row.date);
    d.planBooks = Number(row.books);
    d.planItems = Number(row.items);
  }
  for (const row of focusRows) {
    const d = ensure(row.date);
    d.focusRecords = Number(row.count);
    d.focusMinutes = Number(row.minutes);
  }
  for (const row of diaryRows) {
    ensure(row.date).hasDiary = true;
  }
  for (const row of countdownRows) {
    ensure(row.date).countdowns = Number(row.count);
  }

  res.json({ year, month, today: todayStr(), days });
});

calendarRouter.get('/day', async (req, res) => {
  const userId = req.user.id;
  const date = cleanDate(req.query.date);
  const today = todayStr();
  await cleanupExpiredCountdowns(userId);
  const [planBooks, focusRecords, diary, countdownRows] = await Promise.all([
    getPlanBooksForDate(userId, date),
    getFocusRecordsForDate(userId, date),
    getDiaryForDate(userId, date),
    query(
      `SELECT id, title, target_date, created_at
         FROM countdowns
        WHERE user_id = ? AND target_date = ?
        ORDER BY id ASC`,
      [userId, date],
    ),
  ]);
  const countdowns = countdownRows.map((row) => ({
    id: row.id,
    title: row.title,
    targetDate: row.target_date,
    daysLeft: diffDays(today, row.target_date),
    createdAt: Number(row.created_at),
  }));
  res.json({
    date,
    today,
    isToday: date === today,
    isPast: date < today,
    planBooks,
    focusRecords,
    diary,
    countdowns,
    canWriteDiary: date === today && !diary,
  });
});

const RANGE_LABELS = { week: '本周', month: '本月', year: '本年' };

calendarRouter.get('/stats', async (req, res) => {
  const userId = req.user.id;
  const range = String(req.query.range || 'month');
  if (!RANGE_LABELS[range]) throw HttpError(400, '统计范围不正确');
  const today = todayStr();
  let start;
  let end;
  if (range === 'week') {
    start = startOfWeek(today);
    end = endOfWeek(today);
  } else if (range === 'month') {
    start = startOfMonth(today);
    end = endOfMonth(today);
  } else {
    start = startOfYear(today);
    end = endOfYear(today);
  }
  const effectiveEnd = end > today ? today : end;
  const rows = await query(
    `SELECT COUNT(pi.id) AS total,
            COALESCE(SUM(pi.checked = 1), 0) AS completed,
            COALESCE(SUM(pi.checked = 0), 0) AS unfinished,
            COUNT(DISTINCT pb.plan_date) AS daysWithPlans
       FROM plan_books pb
       JOIN plan_items pi ON pi.book_id = pb.id
      WHERE pb.user_id = ? AND pb.plan_date BETWEEN ? AND ?`,
    [userId, start, effectiveEnd],
  );
  const row = rows[0] || {};
  const total = Number(row.total || 0);
  const completed = Number(row.completed || 0);
  const unfinished = Number(row.unfinished || 0);
  const daysWithPlans = Number(row.daysWithPlans || 0);
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  const label = RANGE_LABELS[range];
  const summary =
    total > 0
      ? `${label}（${start} 至 ${effectiveEnd}）里，你共完成 ${completed} 项，未完成 ${unfinished} 项，合计 ${total} 项，完成率 ${percent}%。`
      : `${label}（${start} 至 ${effectiveEnd}）还没有计划条目，先写下一点计划吧。`;
  res.json({
    range,
    label,
    start,
    end: effectiveEnd,
    today,
    completed,
    unfinished,
    total,
    daysWithPlans,
    percent,
    summary,
  });
});

calendarRouter.get('/summary', async (req, res) => {
  const userId = req.user.id;
  const bookRows = await query('SELECT COUNT(*) AS count FROM plan_books WHERE user_id = ?', [userId]);
  const countdowns = await getActiveCountdowns(userId);
  res.json({
    today: todayStr(),
    planBookCount: Number(bookRows[0]?.count || 0),
    countdownCount: countdowns.length,
  });
});
