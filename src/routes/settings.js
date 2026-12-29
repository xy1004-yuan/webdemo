import { Router } from 'express';
import { query } from '../db.js';
import { requireAuth } from '../auth.js';
import { cleanInt } from '../validators.js';

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

export const DEFAULT_SETTINGS = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4,
};

function rowToSettings(row) {
  if (!row) return { ...DEFAULT_SETTINGS };
  return {
    focusMinutes: Number(row.focus_minutes),
    shortBreakMinutes: Number(row.short_break_minutes),
    longBreakMinutes: Number(row.long_break_minutes),
    cyclesBeforeLongBreak: Number(row.cycles_before_long_break),
  };
}

export async function getSettingsForUser(userId) {
  const rows = await query(
    `SELECT focus_minutes, short_break_minutes, long_break_minutes, cycles_before_long_break
       FROM settings WHERE user_id = ? LIMIT 1`,
    [userId],
  );
  return rowToSettings(rows[0]);
}

settingsRouter.get('/settings', async (req, res) => {
  res.json({ settings: await getSettingsForUser(req.user.id) });
});

settingsRouter.put('/settings', async (req, res) => {
  const focusMinutes = cleanInt(req.body?.focusMinutes, { field: '专注时长', min: 1, max: 180 });
  const shortBreakMinutes = cleanInt(req.body?.shortBreakMinutes, {
    field: '短休息时长',
    min: 1,
    max: 60,
  });
  const longBreakMinutes = cleanInt(req.body?.longBreakMinutes, {
    field: '长休息时长',
    min: 1,
    max: 120,
  });
  const cyclesBeforeLongBreak = cleanInt(req.body?.cyclesBeforeLongBreak, {
    field: '长休息间隔',
    min: 1,
    max: 12,
  });
  await query(
    `INSERT INTO settings (user_id, focus_minutes, short_break_minutes, long_break_minutes, cycles_before_long_break)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       focus_minutes = VALUES(focus_minutes),
       short_break_minutes = VALUES(short_break_minutes),
       long_break_minutes = VALUES(long_break_minutes),
       cycles_before_long_break = VALUES(cycles_before_long_break)`,
    [req.user.id, focusMinutes, shortBreakMinutes, longBreakMinutes, cyclesBeforeLongBreak],
  );
  res.json({
    settings: { focusMinutes, shortBreakMinutes, longBreakMinutes, cyclesBeforeLongBreak },
  });
});
