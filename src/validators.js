import { isValidDateStr } from './time.js';

export function HttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function cleanText(value, { field = '内容', max = 300, required = true } = {}) {
  if (value === undefined || value === null) {
    if (required) throw HttpError(400, `${field}不能为空`);
    return '';
  }
  if (typeof value !== 'string') throw HttpError(400, `${field}格式不正确`);
  const text = value.trim();
  if (required && !text) throw HttpError(400, `${field}不能为空`);
  if (text.length > max) throw HttpError(400, `${field}不能超过 ${max} 个字符`);
  return text;
}

export function cleanDate(value, field = '日期') {
  if (!isValidDateStr(value)) throw HttpError(400, `${field}格式不正确`);
  return value;
}

export function cleanInt(value, { field = '数值', min = 1, max = 180 } = {}) {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw HttpError(400, `${field}需为 ${min} 到 ${max} 之间的整数`);
  }
  return n;
}

export function cleanId(value, field = '编号') {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw HttpError(400, `${field}不正确`);
  return n;
}
