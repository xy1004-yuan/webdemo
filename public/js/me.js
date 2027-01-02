import { apiGet } from './api.js';
import { characterWidget } from './character.js';
import { getLook } from './userState.js';
import {
  deleteCountdown,
  deleteDiary,
  focusRecordsHtml,
  focusPlanAddInput,
  openCountdownModal,
  openDiaryModal,
  openPlanBookModal,
  renderPlanBooks,
} from './components.js';
import {
  addDays,
  daysInMonth,
  escapeHtml,
  formatDateCN,
  formatTime,
  pad2,
  parseDateParts,
  todayStr,
  toast,
  weekdayOf,
} from './utils.js';

const RANGE_TABS = [
  ['week', '本周'],
  ['month', '本月'],
  ['year', '本年'],
];

export async function renderMe(view, { signal, templates }) {
  const TODAY = todayStr();
  const START = parseDateParts(TODAY);
  const state = {
    year: START.y,
    month: START.m,
    selected: TODAY,
    expanded: null,
    range: 'month',
  };

  async function loadAll() {
    const [calendar, day, stats, summary] = await Promise.all([
      apiGet(`/calendar?year=${state.year}&month=${state.month}`),
      apiGet(`/day?date=${state.selected}`),
      apiGet(`/stats?range=${state.range}`),
      apiGet('/summary'),
    ]);
    return { calendar, day, stats, summary };
  }

  async function render(opts = {}) {
    const data = await loadAll();
    if (signal.aborted) return;
    draw(data, opts);
  }

  function safeRender(opts = {}) {
    render(opts).catch((err) => {
      if (!signal.aborted) toast(err.message, 'error');
    });
  }

  function shiftMonth(delta) {
    let m = state.month + delta;
    let y = state.year;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    state.year = y;
    state.month = m;
    const prefix = `${y}-${pad2(m)}`;
    state.selected = TODAY.startsWith(prefix) ? TODAY : `${prefix}-01`;
    state.expanded = null;
  }

  function calendarHtml(calendar) {
    const { year, month } = state;
    const prefix = `${year}-${pad2(month)}`;
    const first = `${prefix}-01`;
    const leading = (weekdayOf(first) + 6) % 7; // 周一为一周开始
    const totalDays = daysInMonth(year, month);
    const cellsCount = Math.ceil((leading + totalDays) / 7) * 7;
    const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
    let cells = '';
    for (let i = 0; i < cellsCount; i += 1) {
      const date = addDays(first, i - leading);
      const inMonth = date.slice(0, 7) === prefix;
      const info = calendar.days[date] || {};
      const dots = [];
      if (info.planBooks > 0) dots.push('<i class="cal-dot cal-dot-plan"></i>');
      if (info.focusRecords > 0) dots.push('<i class="cal-dot cal-dot-focus"></i>');
      if (info.hasDiary) dots.push('<i class="cal-dot cal-dot-diary"></i>');
      if (info.countdowns > 0) dots.push('<i class="cal-dot cal-dot-countdown"></i>');
      const classes = ['cal-cell'];
      if (!inMonth) classes.push('outside');
      if (date === TODAY) classes.push('today');
      if (date === state.selected) classes.push('selected');
      cells += `
        <button type="button" class="${classes.join(' ')}" data-date="${date}"
          aria-label="${date}" aria-pressed="${date === state.selected}">
          <span class="cal-daynum">${Number(date.slice(8, 10))}</span>
          <span class="cal-dots">${dots.join('')}</span>
        </button>`;
    }
    return `
      <div class="cal-grid">
        ${weekdays.map((d) => `<div class="cal-weekday">${d}</div>`).join('')}
        ${cells}
      </div>
      <div class="cal-legend">
        <span class="cal-legend-item"><i class="plan"></i>计划书</span>
        <span class="cal-legend-item"><i class="focus"></i>专注记录</span>
        <span class="cal-legend-item"><i class="diary"></i>日记</span>
        <span class="cal-legend-item"><i class="countdown"></i>倒计时</span>
      </div>`;
  }

  function dayPanelHtml(day) {
    const hasPlans = day.planBooks.length > 0;
    const hasFocus = day.focusRecords.length > 0;
    const hasDiary = Boolean(day.diary);
    const dayBadge = day.isToday ? '今天' : day.isPast ? '过去' : '未来';

    const dataButtons = [];
    if (hasPlans) {
      dataButtons.push(
        `<button type="button" class="pixel-btn pixel-btn-sm ${
          state.expanded === 'plans' ? 'active' : ''
        }" data-expand="plans">计划书 ${day.planBooks.length}</button>`,
      );
    }
    if (hasFocus) {
      dataButtons.push(
        `<button type="button" class="pixel-btn pixel-btn-sm ${
          state.expanded === 'focus' ? 'active' : ''
        }" data-expand="focus">专注记录 ${day.focusRecords.length}</button>`,
      );
    }
    if (hasDiary) {
      dataButtons.push(
        `<button type="button" class="pixel-btn pixel-btn-sm ${
          state.expanded === 'diary' ? 'active' : ''
        }" data-expand="diary">日记</button>`,
      );
    }

    const totalFocusMinutes = day.focusRecords.reduce((sum, r) => sum + r.durationMinutes, 0);

    let expandedHtml = '';
    if (state.expanded === 'plans') {
      expandedHtml = '<div class="day-content" data-day-content="plans"><div id="me-planbooks"></div></div>';
    } else if (state.expanded === 'focus') {
      expandedHtml = `<div class="day-content" data-day-content="focus">${focusRecordsHtml(
        day.focusRecords,
        totalFocusMinutes,
      )}</div>`;
    } else if (state.expanded === 'diary' && day.diary) {
      const diary = day.diary;
      expandedHtml = `
        <div class="day-content" data-day-content="diary">
          <div class="diary-title">${escapeHtml(diary.title || '无标题日记')}</div>
          <div class="diary-meta">写于 ${formatTime(diary.createdAt)}${
            diary.updatedAt && diary.updatedAt - diary.createdAt > 60000
              ? ` · 更新于 ${formatTime(diary.updatedAt)}`
              : ''
          }</div>
          <div class="diary-full">${escapeHtml(diary.body)}</div>
          <div class="action-row" style="margin-top:10px;">
            <button type="button" class="pixel-btn pixel-btn-sm" data-action="edit-day-diary">编辑日记</button>
            <button type="button" class="pixel-btn pixel-btn-sm pixel-btn-secondary" data-action="delete-day-diary">删除日记</button>
          </div>
        </div>`;
    }

    const canAddCountdown = state.selected >= TODAY;
    const countdownList = day.countdowns.length
      ? `<div class="day-countdown-list">${day.countdowns
          .map(
            (cd) => `
          <div class="day-countdown-item">
            <span>${escapeHtml(cd.title)}</span>
            <span class="cd-days">${cd.daysLeft === 0 ? '就是今天' : `还剩 ${cd.daysLeft} 天`}</span>
            <button type="button" class="pixel-btn pixel-btn-ghost" data-action="delete-day-countdown" data-id="${
              cd.id
            }" data-title="${escapeHtml(cd.title)}">删</button>
          </div>`,
          )
          .join('')}</div>`
      : '<div class="small muted" style="margin-bottom:6px;">这一天没有设置倒计时。</div>';

    return `
      <div class="day-panel">
        <div class="day-panel-head">
          <div class="day-panel-date">${formatDateCN(day.date, true)} <span class="day-badge">${dayBadge}</span></div>
        </div>

        ${
          dataButtons.length > 0
            ? `<div class="day-actions">${dataButtons.join('')}</div>`
            : '<div class="empty-box" style="margin-bottom:10px;">这一天没有计划书、专注记录或日记。</div>'
        }

        <div class="day-create-row">
          ${
            state.selected >= TODAY
              ? '<button type="button" class="pixel-btn pixel-btn-sm" data-action="new-day-plan">＋ 为这一天新建计划书</button>'
              : ''
          }
          ${
            day.canWriteDiary
              ? '<button type="button" class="pixel-btn pixel-btn-sm pixel-btn-secondary" data-action="write-day-diary">写今日日记</button>'
              : ''
          }
          ${
            canAddCountdown
              ? '<button type="button" class="pixel-btn pixel-btn-sm pixel-btn-secondary" data-action="add-day-countdown">＋ 添加倒计时</button>'
              : ''
          }
        </div>

        ${expandedHtml}

        <div class="day-section-label">这一天的倒计时</div>
        ${countdownList}
      </div>`;
  }

  function draw({ calendar, day, stats, summary }, opts = {}) {
    // 清理无效的展开项
    if (state.expanded === 'plans' && day.planBooks.length === 0) state.expanded = null;
    if (state.expanded === 'focus' && day.focusRecords.length === 0) state.expanded = null;
    if (state.expanded === 'diary' && !day.diary) state.expanded = null;

    view.innerHTML = `
      <section class="pixel-card dressup-entry">
        <div class="dressup-figure">${characterWidget('standing', getLook())}</div>
        <div class="dressup-info">
          <h2 class="card-title">我的小人</h2>
          <p class="small muted" style="margin-top:4px;">赚取金币解锁新发型、服装和配饰，给小人换个造型吧。</p>
          <div class="action-row" style="margin-top:8px;">
            <a class="pixel-btn pixel-btn-sm" href="#/dressup">给小人换装 →</a>
          </div>
        </div>
      </section>

      <section class="pixel-card">
        <div class="card-head">
          <h2 class="card-title">学习统计</h2>
          <span class="card-sub">统计单位：计划条目（完成项）</span>
        </div>
        <div class="stats-tabs">
          ${RANGE_TABS.map(
            ([key, label]) =>
              `<button type="button" class="pixel-btn pixel-btn-sm ${
                state.range === key ? 'active' : ''
              }" data-range="${key}">${label}</button>`,
          ).join('')}
        </div>
        <div class="stats-grid">
          <div class="stat-box"><strong>${stats.completed}</strong><span>已完成</span></div>
          <div class="stat-box"><strong>${stats.unfinished}</strong><span>未完成</span></div>
          <div class="stat-box"><strong>${stats.total}</strong><span>总计</span></div>
        </div>
        <div class="stats-summary">
          ${escapeHtml(stats.summary)}
          <div class="small" style="margin-top:4px;">有计划的天数：${stats.daysWithPlans} 天 · 完成率 ${stats.percent}%</div>
        </div>
        <div class="summary-counts">
          <div class="summary-count"><span>计划书总数</span><strong>${summary.planBookCount} 份</strong></div>
          <div class="summary-count"><span>有效倒计时</span><strong>${summary.countdownCount} 个</strong></div>
        </div>
      </section>

      <section class="pixel-card">
        <div class="card-head">
          <h2 class="card-title">我的日历</h2>
          <span class="card-sub">周一为一周开始 · 默认选中今天</span>
        </div>
        <div class="calendar-head">
          <button type="button" class="pixel-btn pixel-btn-sm pixel-btn-secondary" data-cal-prev>‹ 上月</button>
          <div class="calendar-month">${state.year} 年 ${state.month} 月</div>
          <div class="calendar-nav">
            <button type="button" class="pixel-btn pixel-btn-sm pixel-btn-secondary" data-cal-today>今天</button>
            <button type="button" class="pixel-btn pixel-btn-sm pixel-btn-secondary" data-cal-next>下月 ›</button>
          </div>
        </div>
        ${calendarHtml(calendar)}
        ${dayPanelHtml(day)}
      </section>
    `;

    // 计划书列表（展开时）
    const planContainer = view.querySelector('#me-planbooks');
    if (planContainer) {
      renderPlanBooks(planContainer, day.planBooks, {
        date: state.selected,
        onChange: (changeOpts) => {
          state.expanded = 'plans';
          safeRender(changeOpts);
        },
      });
      if (opts.focusBookId) focusPlanAddInput(planContainer, opts.focusBookId);
    }

    // 统计范围切换
    view.querySelectorAll('[data-range]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.range === btn.dataset.range) return;
        state.range = btn.dataset.range;
        safeRender();
      });
    });

    // 月份切换
    view.querySelector('[data-cal-prev]').addEventListener('click', () => {
      shiftMonth(-1);
      safeRender();
    });
    view.querySelector('[data-cal-next]').addEventListener('click', () => {
      shiftMonth(1);
      safeRender();
    });
    view.querySelector('[data-cal-today]').addEventListener('click', () => {
      state.year = START.y;
      state.month = START.m;
      state.selected = TODAY;
      state.expanded = null;
      safeRender();
    });

    // 选择日期
    view.querySelectorAll('.cal-cell').forEach((cell) => {
      cell.addEventListener('click', () => {
        const date = cell.dataset.date;
        if (!date) return;
        const { y, m } = parseDateParts(date);
        if (date !== state.selected || y !== state.year || m !== state.month) {
          state.selected = date;
          state.year = y;
          state.month = m;
          state.expanded = null;
        }
        safeRender();
      });
    });

    // 展开某一类数据
    view.querySelectorAll('[data-expand]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.expand;
        state.expanded = state.expanded === target ? null : target;
        safeRender();
      });
    });

    // 新建计划书（过去日期不提供入口）
    const newPlanBtn = view.querySelector('[data-action="new-day-plan"]');
    if (newPlanBtn) {
      newPlanBtn.addEventListener('click', () => {
        openPlanBookModal({
          date: state.selected,
          templates,
          onSaved: () => {
            state.expanded = 'plans';
            safeRender();
          },
        });
      });
    }

    // 写今日日记（只在今天且没有日记时出现）
    const writeBtn = view.querySelector('[data-action="write-day-diary"]');
    if (writeBtn) {
      writeBtn.addEventListener('click', () => {
        openDiaryModal({
          date: TODAY,
          onSaved: () => {
            state.expanded = 'diary';
            safeRender();
          },
        });
      });
    }

    // 编辑 / 删除已有日记
    const editDiaryBtn = view.querySelector('[data-action="edit-day-diary"]');
    if (editDiaryBtn && day.diary) {
      editDiaryBtn.addEventListener('click', () => {
        openDiaryModal({
          date: day.date,
          diary: day.diary,
          onSaved: () => safeRender(),
        });
      });
    }
    const deleteDiaryBtn = view.querySelector('[data-action="delete-day-diary"]');
    if (deleteDiaryBtn && day.diary) {
      deleteDiaryBtn.addEventListener('click', async () => {
        const ok = await deleteDiary(day.diary);
        if (ok) {
          state.expanded = null;
          safeRender();
        }
      });
    }

    // 这一天的倒计时
    const addCdBtn = view.querySelector('[data-action="add-day-countdown"]');
    if (addCdBtn) {
      addCdBtn.addEventListener('click', () => {
        openCountdownModal({ targetDate: state.selected, onSaved: () => safeRender() });
      });
    }
    view.querySelectorAll('[data-action="delete-day-countdown"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const cd = day.countdowns.find((c) => String(c.id) === btn.dataset.id);
        if (!cd) return;
        const ok = await deleteCountdown(cd);
        if (ok) safeRender();
      });
    });
  }

  window.addEventListener(
    'pomodoro:recorded',
    () => {
      safeRender();
    },
    { signal },
  );

  await render();
}
