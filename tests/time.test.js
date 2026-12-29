import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  dateInTz,
  diffDays,
  endOfMonth,
  endOfWeek,
  endOfYear,
  isValidDateStr,
  startOfMonth,
  startOfWeek,
  startOfYear,
  todayStr,
  weekdayOf,
} from '../src/time.js';

test('dateInTz 使用东八区计算日期', () => {
  assert.equal(dateInTz(new Date('2026-12-28T16:00:00Z'), 'Asia/Shanghai'), '2026-12-29');
  assert.equal(dateInTz(new Date('2026-12-28T15:59:59Z'), 'Asia/Shanghai'), '2026-12-28');
  assert.match(todayStr(), /^\d{4}-\d{2}-\d{2}$/);
});

test('isValidDateStr 校验日期格式和真实日期', () => {
  assert.equal(isValidDateStr('2026-02-28'), true);
  assert.equal(isValidDateStr('2026-02-29'), false);
  assert.equal(isValidDateStr('2024-02-29'), true);
  assert.equal(isValidDateStr('2026-13-01'), false);
  assert.equal(isValidDateStr('2026-1-1'), false);
  assert.equal(isValidDateStr(''), false);
});

test('addDays 与 diffDays 跨月跨年正确', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(diffDays('2026-12-29', '2027-01-01'), 3);
  assert.equal(diffDays('2026-12-29', '2026-12-29'), 0);
});

test('周范围从周一开始，到周日结束', () => {
  // 2026-12-29 是周二
  assert.equal(weekdayOf('2026-12-29'), 2);
  assert.equal(startOfWeek('2026-12-29'), '2026-12-28');
  assert.equal(endOfWeek('2026-12-29'), '2027-01-03');
  // 周日应归属前一个周一开始的一周
  assert.equal(startOfWeek('2026-12-27'), '2026-12-21');
  assert.equal(endOfWeek('2026-12-27'), '2026-12-27');
});

test('月范围与年范围', () => {
  assert.equal(startOfMonth('2026-12-29'), '2026-12-01');
  assert.equal(endOfMonth('2026-12-29'), '2026-12-31');
  assert.equal(endOfMonth('2024-02-10'), '2024-02-29');
  assert.equal(startOfYear('2026-12-29'), '2026-01-01');
  assert.equal(endOfYear('2026-12-29'), '2026-12-31');
});
