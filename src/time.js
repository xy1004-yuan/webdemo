import { config } from './config.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 'YYYY-MM-DD' for the given instant in the app timezone. */
export function dateInTz(date = new Date(), tz = config.timezone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function todayStr(tz = config.timezone) {
  return dateInTz(new Date(), tz);
}

export function isValidDateStr(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function parseDateParts(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { y, m, d };
}

export function addDays(dateStr, days) {
  const { y, m, d } = parseDateParts(dateStr);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate(),
  ).padStart(2, '0')}`;
}

/** Whole days from a to b (b - a). */
export function diffDays(a, b) {
  const { y: ay, m: am, d: ad } = parseDateParts(a);
  const { y: by, m: bm, d: bd } = parseDateParts(b);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
}

export function weekdayOf(dateStr) {
  const { y, m, d } = parseDateParts(dateStr);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
}

export function startOfWeek(dateStr) {
  const dow = weekdayOf(dateStr);
  return addDays(dateStr, -((dow + 6) % 7)); // Monday as first day
}

export function endOfWeek(dateStr) {
  return addDays(startOfWeek(dateStr), 6);
}

export function startOfMonth(dateStr) {
  return `${dateStr.slice(0, 7)}-01`;
}

export function endOfMonth(dateStr) {
  const { y, m } = parseDateParts(dateStr);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${dateStr.slice(0, 7)}-${String(lastDay).padStart(2, '0')}`;
}

export function startOfYear(dateStr) {
  return `${dateStr.slice(0, 4)}-01-01`;
}

export function endOfYear(dateStr) {
  return `${dateStr.slice(0, 4)}-12-31`;
}

export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function formatTimeInTz(ms, tz = config.timezone) {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(ms));
}
