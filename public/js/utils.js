export const TZ = 'Asia/Shanghai';
export const WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function dateInTz(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function todayStr() {
  return dateInTz(new Date());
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

export function diffDays(a, b) {
  const A = parseDateParts(a);
  const B = parseDateParts(b);
  return Math.round((Date.UTC(B.y, B.m - 1, B.d) - Date.UTC(A.y, A.m - 1, A.d)) / 86400000);
}

export function weekdayOf(dateStr) {
  const { y, m, d } = parseDateParts(dateStr);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function formatDateCN(dateStr, withYear = false) {
  const { y, m, d } = parseDateParts(dateStr);
  const base = `${m}月${d}日 ${WEEKDAY_CN[weekdayOf(dateStr)]}`;
  return withYear ? `${y}年${base}` : base;
}

export function formatTime(ms) {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(ms));
}

export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function $selector(selector, root = document) {
  return root.querySelector(selector);
}

export function $selectorAll(selector, root = document) {
  return [...root.querySelectorAll(selector)];
}

/* ---------- toast ---------- */

export function toast(message, type = 'info', duration = 2600) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const node = document.createElement('div');
  node.className = `toast toast-${type}`;
  node.textContent = message;
  root.appendChild(node);
  requestAnimationFrame(() => node.classList.add('show'));
  setTimeout(() => {
    node.classList.remove('show');
    setTimeout(() => node.remove(), 220);
  }, duration);
}

/* ---------- modal ---------- */

const modalStack = [];

function updateBodyLock() {
  document.body.classList.toggle('modal-open', modalStack.length > 0);
}

export function openModal({ title = '', body = '', footer = '', className = '', onMount = null, onClose = null }) {
  const root = document.getElementById('modal-root');
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-box ${className}" role="dialog" aria-modal="true">
      <div class="modal-head">
        <div class="modal-title">${escapeHtml(title)}</div>
        <button type="button" class="pixel-btn pixel-btn-ghost pixel-btn-icon" data-modal-close aria-label="关闭">×</button>
      </div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
    </div>
  `;
  root.appendChild(backdrop);

  let closed = false;
  const handle = {
    root: backdrop,
    box: backdrop.querySelector('.modal-box'),
    close(result) {
      if (closed) return;
      closed = true;
      const idx = modalStack.indexOf(handle);
      if (idx >= 0) modalStack.splice(idx, 1);
      backdrop.remove();
      document.removeEventListener('keydown', onKey);
      updateBodyLock();
      if (onClose) onClose(result);
    },
  };
  function onKey(e) {
    if (e.key === 'Escape' && modalStack[modalStack.length - 1] === handle) handle.close();
  }
  modalStack.push(handle);
  updateBodyLock();
  document.addEventListener('keydown', onKey);
  backdrop.addEventListener('mousedown', (e) => {
    if (e.target === backdrop) handle.close();
  });
  backdrop.querySelector('[data-modal-close]').addEventListener('click', () => handle.close());
  if (onMount) onMount(handle);
  const firstInput = backdrop.querySelector('input, textarea, select');
  if (firstInput) setTimeout(() => firstInput.focus(), 30);
  return handle;
}

export function confirmModal({ title = '确认操作', message = '', confirmText = '确认', cancelText = '取消', danger = false }) {
  return new Promise((resolve) => {
    let result = false;
    const modal = openModal({
      title,
      body: `<p class="confirm-text">${escapeHtml(message)}</p>`,
      footer: `
        <button type="button" class="pixel-btn pixel-btn-secondary" data-cancel>${escapeHtml(cancelText)}</button>
        <button type="button" class="pixel-btn ${danger ? 'pixel-btn-danger' : ''}" data-confirm>${escapeHtml(confirmText)}</button>
      `,
      className: 'modal-small',
      onMount(h) {
        h.box.querySelector('[data-cancel]').addEventListener('click', () => h.close());
        h.box.querySelector('[data-confirm]').addEventListener('click', () => {
          result = true;
          h.close();
        });
      },
      onClose() {
        resolve(result);
      },
    });
    void modal;
  });
}

export function promptModal({ title = '修改', label = '', value = '', placeholder = '', maxLength = 120, confirmText = '保存' }) {
  return new Promise((resolve) => {
    let result = null;
    openModal({
      title,
      className: 'modal-small',
      body: `
        <form class="form-stack" data-prompt-form>
          <label class="field">
            <span class="field-label">${escapeHtml(label)}</span>
            <input class="pixel-input" type="text" name="value" maxlength="${maxLength}" placeholder="${escapeHtml(
              placeholder,
            )}" value="${escapeHtml(value)}" autocomplete="off">
          </label>
        </form>
      `,
      footer: `
        <button type="button" class="pixel-btn pixel-btn-secondary" data-cancel>取消</button>
        <button type="button" class="pixel-btn" data-confirm>${escapeHtml(confirmText)}</button>
      `,
      onMount(h) {
        const form = h.box.querySelector('[data-prompt-form]');
        const input = form.querySelector('input');
        const submit = () => {
          const v = input.value.trim();
          if (!v) {
            toast('内容不能为空', 'error');
            input.focus();
            return;
          }
          result = v;
          h.close();
        };
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          submit();
        });
        h.box.querySelector('[data-cancel]').addEventListener('click', () => h.close());
        h.box.querySelector('[data-confirm]').addEventListener('click', submit);
      },
      onClose() {
        resolve(result);
      },
    });
  });
}

export function debounce(fn, wait = 200) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}
