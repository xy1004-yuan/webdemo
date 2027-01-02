import { apiDelete, apiPatch, apiPost } from './api.js';
import { characterWidget } from './character.js';
import { applyCoinResult, getLook } from './userState.js';
import { confirmModal, escapeHtml, openModal, promptModal, toast, todayStr } from './utils.js';

/* ---------- 计划书 ---------- */

function planBookHtml(book, date) {
  const today = todayStr();
  const locked = date < today;
  const future = date > today;
  const canToggle = !locked && !future;
  const canEdit = !locked;
  const total = book.items.length;
  const done = book.items.filter((it) => it.checked).length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  const itemsHtml =
    total > 0
      ? book.items
          .map((item) => {
            const attrs = canToggle
              ? `data-action="toggle-item" data-id="${item.id}" data-checked="${item.checked ? '1' : '0'}"`
              : 'disabled';
            const textAttrs = canToggle
              ? `data-action="toggle-item" data-id="${item.id}" data-checked="${item.checked ? '1' : '0'}"`
              : '';
            const actions = canEdit
              ? `<span class="plan-item-actions">
                <button type="button" class="pixel-btn pixel-btn-ghost" data-action="edit-item" data-id="${
                  item.id
                }" title="修改条目">改</button>
                <button type="button" class="pixel-btn pixel-btn-ghost" data-action="delete-item" data-id="${
                  item.id
                }" title="删除条目">删</button>
              </span>`
              : '';
            return `
            <li class="plan-item ${item.checked ? 'done' : ''}" data-item-id="${item.id}">
              <button type="button" class="check-btn ${item.checked ? 'checked' : ''}" ${attrs}
                aria-label="${item.checked ? '取消完成' : '标记完成'}">${item.checked ? '✓' : ''}</button>
              <span class="plan-item-text" ${textAttrs}>${escapeHtml(item.content)}</span>
              ${actions}
            </li>`;
          })
          .join('')
      : `<li class="small muted" style="padding:4px 0;">${
          canEdit ? '还没有条目，在下面添加一个吧。' : '没有条目。'
        }</li>`;

  const lockBadge = locked
    ? '<span class="plan-book-lock">已锁定</span>'
    : future
      ? '<span class="plan-book-lock future">到当天可勾选</span>'
      : '';
  const editButtons = canEdit
    ? `<button type="button" class="pixel-btn pixel-btn-ghost" data-action="edit-book" data-id="${
        book.id
      }" data-title="${escapeHtml(book.title)}">改标题</button>
          <button type="button" class="pixel-btn pixel-btn-ghost" data-action="delete-book" data-id="${
            book.id
          }" data-title="${escapeHtml(book.title)}">删除</button>`
    : '';
  const addForm = canEdit
    ? `<form class="plan-add-row plan-add-form" data-book-id="${book.id}">
        <input class="pixel-input plan-add-input" type="text" maxlength="300" placeholder="添加一个条目…" autocomplete="off">
        <button type="submit" class="pixel-btn pixel-btn-sm">＋ 添加</button>
      </form>`
    : '';

  return `
    <article class="plan-book ${locked ? 'locked' : ''}" data-book-id="${book.id}">
      <div class="plan-book-head">
        <div class="plan-book-name">${escapeHtml(book.title)}</div>
        <div class="plan-book-meta">
          ${lockBadge}
          <span class="plan-book-count">${done}/${total}</span>
          ${editButtons}
        </div>
      </div>
      <div class="plan-progress"><div class="plan-progress-fill" style="width:${percent}%"></div></div>
      <ul class="plan-items">${itemsHtml}</ul>
      ${addForm}
    </article>`;
}

export function planBooksHtml(books, { date = todayStr(), emptyText = '这一天还没有计划书。' } = {}) {
  if (!books || books.length === 0) {
    return `<div class="empty-box">${escapeHtml(emptyText)}</div>`;
  }
  return books.map((book) => planBookHtml(book, date)).join('');
}

/**
 * 渲染并绑定一组计划书。onChange 接收 { focusBookId? } 以便重新渲染后把焦点放回添加框。
 */
export function renderPlanBooks(container, books, { onChange, date = todayStr() }) {
  if (!container) return;
  if (container._abortController) container._abortController.abort();
  const ac = new AbortController();
  container._abortController = ac;
  container.innerHTML = planBooksHtml(books, { date });

  container.addEventListener(
    'click',
    async (event) => {
      const target = event.target.closest('[data-action]');
      if (!target || !container.contains(target)) return;
      const action = target.dataset.action;
      const id = target.dataset.id;
      try {
        if (action === 'toggle-item') {
          const nextChecked = target.dataset.checked !== '1';
          const res = await apiPatch(`/plan-items/${id}`, { checked: nextChecked });
          applyCoinResult(res);
          if (res.coinDelta > 0) {
            toast(`完成任务 +${res.coinDelta} 金币`, 'info');
            window.dispatchEvent(
              new CustomEvent('character:celebrate', {
                detail: { source: 'task', message: `完成任务 +${res.coinDelta} 金币` },
              }),
            );
          } else if (res.coinDelta < 0) {
            toast(`${res.coinDelta} 金币`, 'info');
          }
          onChange({});
        } else if (action === 'edit-item') {
          const li = target.closest('.plan-item');
          const current = li?.querySelector('.plan-item-text')?.textContent || '';
          const value = await promptModal({
            title: '修改条目',
            label: '条目内容',
            value: current,
            maxLength: 300,
          });
          if (value === null) return;
          await apiPatch(`/plan-items/${id}`, { content: value });
          onChange({});
        } else if (action === 'delete-item') {
          const ok = await confirmModal({
            title: '删除条目',
            message: '确定要删除这个条目吗？',
            confirmText: '删除',
            danger: true,
          });
          if (!ok) return;
          const res = await apiDelete(`/plan-items/${id}`);
          applyCoinResult(res);
          if (res.coinDelta < 0) {
            toast(`删除已完成条目 ${res.coinDelta} 金币`, 'info');
          } else {
            toast('条目已删除');
          }
          onChange({});
        } else if (action === 'edit-book') {
          const value = await promptModal({
            title: '修改计划书标题',
            label: '标题',
            value: target.dataset.title || '',
            maxLength: 120,
          });
          if (value === null) return;
          await apiPatch(`/plan-books/${id}`, { title: value });
          onChange({});
        } else if (action === 'delete-book') {
          const ok = await confirmModal({
            title: '删除计划书',
            message: `确定要删除计划书「${target.dataset.title || ''}」吗？\n里面的所有条目也会一起删除。`,
            confirmText: '删除',
            danger: true,
          });
          if (!ok) return;
          const res = await apiDelete(`/plan-books/${id}`);
          applyCoinResult(res);
          if (res.coinDelta < 0) {
            toast(`计划书已删除 ${res.coinDelta} 金币`, 'info');
          } else {
            toast('计划书已删除');
          }
          onChange({});
        }
      } catch (err) {
        toast(err.message, 'error');
      }
    },
    { signal: ac.signal },
  );

  container.addEventListener(
    'submit',
    async (event) => {
      const form = event.target.closest('.plan-add-form');
      if (!form) return;
      event.preventDefault();
      const input = form.querySelector('.plan-add-input');
      const content = input.value.trim();
      if (!content) {
        toast('请先输入条目内容', 'error');
        input.focus();
        return;
      }
      const bookId = form.dataset.bookId;
      try {
        await apiPost(`/plan-books/${bookId}/items`, { content });
        onChange({ focusBookId: Number(bookId) });
      } catch (err) {
        toast(err.message, 'error');
      }
    },
    { signal: ac.signal },
  );
}

export function focusPlanAddInput(container, bookId) {
  if (!container || !bookId) return;
  const book = container.querySelector(`.plan-book[data-book-id="${bookId}"]`);
  const input = book?.querySelector('.plan-add-input');
  if (input) {
    input.focus();
    input.scrollIntoView({ block: 'nearest' });
  }
}

export function openPlanBookModal({ date, templates, onSaved }) {
  const usableTemplates = (templates || []).length
    ? templates
    : [{ id: 'blank', name: '空白计划', title: '', items: [] }];

  const modal = openModal({
    title: `新建计划书 · ${date}`,
    className: 'modal-plan',
    body: `
      <div class="plan-modal-char">
        <div class="plan-char-figure">${characterWidget('thinking', getLook())}</div>
        <div class="plan-char-bubble">嗯…想一想，
今天要完成些什么呢？</div>
      </div>
      <div class="form-stack">
        <div class="field">
          <span class="field-label">选择模板（可选）</span>
          <div class="template-picker">
            ${usableTemplates
              .map(
                (t) =>
                  `<button type="button" class="template-pill ${
                    t.id === 'blank' ? 'active' : ''
                  }" data-template="${escapeHtml(t.id)}">${escapeHtml(t.name)}</button>`,
              )
              .join('')}
          </div>
          <span class="field-hint">选择模板会填入示例条目，之后仍可自由增删改。</span>
        </div>
        <label class="field">
          <span class="field-label">计划书标题</span>
          <input class="pixel-input" type="text" name="title" maxlength="120" placeholder="例如：今天的复习清单" autocomplete="off">
        </label>
        <div class="field">
          <span class="field-label">计划条目</span>
          <div class="item-editor" data-item-editor></div>
          <div style="margin-top:6px;">
            <button type="button" class="pixel-btn pixel-btn-secondary pixel-btn-sm" data-add-item>＋ 添加条目</button>
          </div>
        </div>
      </div>
    `,
    footer: `
      <button type="button" class="pixel-btn pixel-btn-secondary" data-cancel>取消</button>
      <button type="button" class="pixel-btn" data-save>保存计划书</button>
    `,
    onMount(h) {
      const box = h.box;
      const titleInput = box.querySelector('input[name="title"]');
      const editor = box.querySelector('[data-item-editor]');

      const addRow = (value = '') => {
        const row = document.createElement('div');
        row.className = 'item-editor-row';
        row.innerHTML = `
          <input class="pixel-input" type="text" maxlength="300" placeholder="写下一条计划…" autocomplete="off" value="${escapeHtml(
            value,
          )}">
          <button type="button" class="pixel-btn pixel-btn-ghost" data-remove-row title="移除">×</button>`;
        row.querySelector('[data-remove-row]').addEventListener('click', () => {
          row.remove();
          if (!editor.children.length) addRow('');
        });
        editor.appendChild(row);
        return row;
      };

      const setItems = (items) => {
        editor.innerHTML = '';
        if (items.length === 0) addRow('');
        else items.forEach((text) => addRow(text));
      };

      setItems([]);

      box.querySelectorAll('.template-pill').forEach((pill) => {
        pill.addEventListener('click', () => {
          box.querySelectorAll('.template-pill').forEach((p) => p.classList.remove('active'));
          pill.classList.add('active');
          const tpl = usableTemplates.find((t) => t.id === pill.dataset.template);
          if (!tpl) return;
          titleInput.value = tpl.title || '';
          setItems(tpl.items || []);
          const first = editor.querySelector('input');
          if (first) first.focus();
        });
      });

      box.querySelector('[data-add-item]').addEventListener('click', () => {
        const row = addRow('');
        row.querySelector('input').focus();
      });

      box.querySelector('[data-cancel]').addEventListener('click', () => h.close());

      box.querySelector('[data-save]').addEventListener('click', async () => {
        const title = titleInput.value.trim();
        const items = [...editor.querySelectorAll('input')]
          .map((input) => input.value.trim())
          .filter(Boolean);
        if (!title) {
          toast('请填写计划书标题', 'error');
          titleInput.focus();
          return;
        }
        if (items.length === 0) {
          toast('请至少填写一个计划条目', 'error');
          return;
        }
        try {
          await apiPost('/plan-books', { date, title, items });
          h.close();
          toast('计划书已创建');
          onSaved();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    },
  });
  return modal;
}

/* ---------- 日记 ---------- */

export function openDiaryModal({ date, diary = null, onSaved }) {
  const isEdit = Boolean(diary);
  const modal = openModal({
    title: isEdit ? `编辑日记 · ${date}` : `写今日日记 · ${date}`,
    className: 'modal-diary',
    body: `
      <div class="form-stack">
        <label class="field">
          <span class="field-label">标题（可选）</span>
          <input class="pixel-input" type="text" name="title" maxlength="120" placeholder="给今天起个标题…" autocomplete="off" value="${escapeHtml(
            diary?.title || '',
          )}">
        </label>
        <label class="field">
          <span class="field-label">正文（纯文本）</span>
          <textarea class="pixel-textarea" name="body" maxlength="20000" placeholder="写下今天值得记住的事…">${escapeHtml(
            diary?.body || '',
          )}</textarea>
        </label>
      </div>
    `,
    footer: `
      <button type="button" class="pixel-btn pixel-btn-secondary" data-cancel>取消</button>
      <button type="button" class="pixel-btn" data-save>${isEdit ? '保存修改' : '保存日记'}</button>
    `,
    onMount(h) {
      const box = h.box;
      const titleInput = box.querySelector('input[name="title"]');
      const bodyInput = box.querySelector('textarea[name="body"]');
      box.querySelector('[data-cancel]').addEventListener('click', () => h.close());
      box.querySelector('[data-save]').addEventListener('click', async () => {
        const title = titleInput.value.trim();
        const body = bodyInput.value.trim();
        if (!body) {
          toast('日记正文不能为空', 'error');
          bodyInput.focus();
          return;
        }
        try {
          if (isEdit) {
            await apiPatch(`/diaries/${diary.id}`, { title, body });
            toast('日记已更新');
          } else {
            await apiPost('/diaries', { date, title, body });
            toast('日记已保存');
          }
          h.close();
          onSaved();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    },
  });
  return modal;
}

export async function deleteDiary(diary) {
  const ok = await confirmModal({
    title: '删除日记',
    message: '确定要删除这篇日记吗？删除后无法恢复。',
    confirmText: '删除',
    danger: true,
  });
  if (!ok) return false;
  try {
    await apiDelete(`/diaries/${diary.id}`);
    toast('日记已删除');
    return true;
  } catch (err) {
    toast(err.message, 'error');
    return false;
  }
}

/* ---------- 倒计时 ---------- */

export function openCountdownModal({ targetDate = todayStr(), onSaved }) {
  const today = todayStr();
  const initialDate = targetDate && targetDate >= today ? targetDate : today;
  const modal = openModal({
    title: '新建倒计时',
    className: 'modal-small',
    body: `
      <div class="form-stack">
        <label class="field">
          <span class="field-label">倒计时标题</span>
          <input class="pixel-input" type="text" name="title" maxlength="120" placeholder="例如：期末考试" autocomplete="off">
        </label>
        <label class="field">
          <span class="field-label">目标日期（当天仍有效，次日 00:00 自动删除）</span>
          <input class="pixel-input" type="date" name="targetDate" min="${today}" value="${initialDate}">
        </label>
      </div>
    `,
    footer: `
      <button type="button" class="pixel-btn pixel-btn-secondary" data-cancel>取消</button>
      <button type="button" class="pixel-btn" data-save>创建倒计时</button>
    `,
    onMount(h) {
      const box = h.box;
      const titleInput = box.querySelector('input[name="title"]');
      const dateInput = box.querySelector('input[name="targetDate"]');
      box.querySelector('[data-cancel]').addEventListener('click', () => h.close());
      box.querySelector('[data-save]').addEventListener('click', async () => {
        const title = titleInput.value.trim();
        const date = dateInput.value;
        if (!title) {
          toast('请填写倒计时标题', 'error');
          titleInput.focus();
          return;
        }
        if (!date) {
          toast('请选择目标日期', 'error');
          dateInput.focus();
          return;
        }
        if (date < today) {
          toast('目标日期不能早于今天', 'error');
          dateInput.focus();
          return;
        }
        try {
          await apiPost('/countdowns', { title, targetDate: date });
          h.close();
          toast('倒计时已创建');
          onSaved();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    },
  });
  return modal;
}

export async function deleteCountdown(countdown) {
  const ok = await confirmModal({
    title: '删除倒计时',
    message: `确定要删除倒计时「${countdown.title}」吗？`,
    confirmText: '删除',
    danger: true,
  });
  if (!ok) return false;
  try {
    await apiDelete(`/countdowns/${countdown.id}`);
    toast('倒计时已删除');
    return true;
  } catch (err) {
    toast(err.message, 'error');
    return false;
  }
}

/* ---------- 通用渲染片段 ---------- */

export function countdownItemHtml(cd) {
  const today = todayStr();
  const isToday = cd.targetDate === today;
  const daysText =
    cd.daysLeft === 0 ? '今天' : `<strong>${cd.daysLeft}</strong><span>天</span>`;
  return `
    <div class="countdown-item ${isToday ? 'is-today' : ''}" data-countdown-id="${cd.id}">
      <div class="countdown-days">${daysText}</div>
      <div class="countdown-info">
        <div class="countdown-title">${escapeHtml(cd.title)}</div>
        <div class="countdown-date">目标日期：${escapeHtml(cd.targetDate)}${
          isToday ? ' · 今天仍有效' : ''
        }</div>
      </div>
      <button type="button" class="pixel-btn pixel-btn-ghost" data-action="delete-countdown" data-id="${
        cd.id
      }" data-title="${escapeHtml(cd.title)}">删</button>
    </div>`;
}

export function focusRecordsHtml(records, totalMinutes) {
  if (!records || records.length === 0) {
    return '<div class="empty-box">还没有专注记录，去自习室完成一个番茄钟吧。</div>';
  }
  return `
    <div class="focus-summary-row">
      <span class="mini-stat"><strong>${records.length}</strong>段专注</span>
      <span class="mini-stat"><strong>${totalMinutes}</strong>分钟</span>
    </div>
    <div class="record-list">
      ${records
        .map(
          (r) => `
        <div class="record-item">
          <span class="record-time">${escapeHtml(r.startTime)} - ${escapeHtml(r.endTime)}</span>
          <span class="record-duration">专注 ${r.durationMinutes} 分钟</span>
        </div>`,
        )
        .join('')}
    </div>`;
}
