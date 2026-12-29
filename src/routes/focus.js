import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../auth.js';
import { cleanDate, cleanInt, HttpError } from '../validators.js';
import { dateInTz, formatTimeInTz } from '../time.js';

export const focusRouter = Router();
focusRouter.use(requireAuth);

function rowToRecord(row) {
  return {
    id: row.id,
    date: row.study_date,
    startedAt: Number(row.started_at),
    endedAt: Number(row.ended_at),
    durationMinutes: Number(row.duration_minutes),
    startTime: formatTimeInTz(Number(row.started_at)),
    endTime: formatTimeInTz(Number(row.ended_at)),
  };
}

export async function getFocusRecordsForDate(userId, date) {
  const rows = await query(
    `SELECT id, study_date, started_at, ended_at, duration_minutes
       FROM focus_records
      WHERE user_id = ? AND study_date = ?
      ORDER BY started_at ASC, id ASC`,
    [userId, date],
  );
  return rows.map(rowToRecord);
}

focusRouter.get('/focus-records', async (req, res) => {
  const date = cleanDate(req.query.date);
  const records = await getFocusRecordsForDate(req.user.id, date);
  const totalMinutes = records.reduce((sum, r) => sum + r.durationMinutes, 0);
  res.json({ date, records, totalMinutes });
});

focusRouter.post('/focus-records', async (req, res) => {
  const userId = req.user.id;
  const startedAt = cleanInt(req.body?.startedAt, { field: '开始时间', min: 0, max: Number.MAX_SAFE_INTEGER });
  const endedAtRaw = req.body?.endedAt;
  if (typeof endedAtRaw !== 'number' || !Number.isFinite(endedAtRaw) || endedAtRaw <= 0) {
    throw HttpError(400, '结束时间不正确');
  }
  const endedAt = Math.round(endedAtRaw);
  const durationMinutes = cleanInt(req.body?.durationMinutes, { field: '专注时长', min: 1, max: 180 });
  if (endedAt <= startedAt) throw HttpError(400, '结束时间必须晚于开始时间');
  if (endedAt > Date.now() + 5 * 60 * 1000) throw HttpError(400, '结束时间不能晚于当前时间');
  if (endedAt - startedAt > 24 * 60 * 60 * 1000) throw HttpError(400, '专注时间跨度异常');

  const now = Date.now();
  const studyDate = dateInTz(new Date(endedAt));
  const result = await query(
    `INSERT INTO focus_records (user_id, study_date, started_at, ended_at, duration_minutes, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [userId, studyDate, Math.round(startedAt), endedAt, durationMinutes, now],
  );
  res.status(201).json({
    record: {
      id: result.insertId,
      date: studyDate,
      startedAt: Math.round(startedAt),
      endedAt,
      durationMinutes,
      startTime: formatTimeInTz(Math.round(startedAt)),
      endTime: formatTimeInTz(endedAt),
    },
  });
});
