import { apiGet } from './api.js';
import { characterWidget } from './character.js';
import { getLook } from './userState.js';
import {
  countdownItemHtml,
  deleteCountdown,
  deleteDiary,
  focusRecordsHtml,
  focusPlanAddInput,
  openCountdownModal,
  openDiaryModal,
  openPlanBookModal,
  renderPlanBooks,
} from './components.js';
import { escapeHtml, formatDateCN, formatTime, TZ, todayStr, toast } from './utils.js';

function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(new Date()),
  );
  if (hour >= 5 && hour < 11) return '早上好';
  if (hour >= 11 && hour < 14) return '中午好';
  if (hour >= 14 && hour < 18) return '下午好';
  if (hour >= 18 && hour < 23) return '晚上好';
  return '夜深了';
}

export async function renderHome(view, { signal, templates }) {
  let celebrateUntil = 0;
  let celebrateTimer = null;
  let sadTimer = null;

  function setHeroPose(pose) {
    const frame = view.querySelector('[data-home-character]');
    if (frame) frame.innerHTML = characterWidget(pose, getLook());
  }

  function playCelebrate() {
    celebrateUntil = Date.now() + 2800;
    setHeroPose('happy');
    clearTimeout(celebrateTimer);
    celebrateTimer = setTimeout(() => {
      celebrateUntil = 0;
      setHeroPose(Date.now() < celebrateUntil ? 'happy' : 'standing');
    }, 2800);
  }

  function playSad() {
    setHeroPose('sad');
    clearTimeout(sadTimer);
    sadTimer = setTimeout(() => {
      setHeroPose(Date.now() < celebrateUntil ? 'happy' : 'standing');
    }, 3000);
  }

  async function load() {
    const today = todayStr();
    const [day, cdData] = await Promise.all([apiGet(`/day?date=${today}`), apiGet('/countdowns')]);
    return { today, day, countdowns: cdData.countdowns };
  }

  async function render(opts = {}) {
    const data = await load();
    if (signal.aborted) return;
    draw(data, opts);
  }

  function draw({ today, day, countdowns }, opts = {}) {
    const total = day.planBooks.reduce((sum, b) => sum + b.items.length, 0);
    const done = day.planBooks.reduce((sum, b) => sum + b.items.filter((it) => it.checked).length, 0);
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    const diary = day.diary;
    const totalMinutes = day.focusRecords.reduce((sum, r) => sum + r.durationMinutes, 0);
    const heroPose = Date.now() < celebrateUntil ? 'happy' : 'standing';

    const diaryHtml = diary
      ? `
        <div class="diary-title">${escapeHtml(diary.title || '无标题日记')}</div>
        <div class="diary-meta">写于 ${formatTime(diary.createdAt)}${
          diary.updatedAt && diary.updatedAt - diary.createdAt > 60000 ? ` · 更新于 ${formatTime(diary.updatedAt)}` : ''
        }</div>
        <div class="diary-excerpt">${escapeHtml(diary.body)}</div>
        <div class="action-row">
          <button type="button" class="pixel-btn pixel-btn-sm" data-action="edit-diary">编辑日记</button>
          <button type="button" class="pixel-btn pixel-btn-sm pixel-btn-secondary" data-action="delete-diary">删除日记</button>
        </div>`
      : `
        <div class="empty-box">今天还没有写日记摘写。</div>
        <div class="action-row" style="margin-top:10px;">
          <button type="button" class="pixel-btn" data-action="write-diary">写今日日记</button>
        </div>`;

    view.innerHTML = `
      <section class="pixel-card hero-card">
        <div class="character-frame" data-home-character>${characterWidget(heroPose, getLook())}</div>
        <div class="hero-info">
          <div>
            <div class="hero-date">${formatDateCN(today, true)}</div>
            <div class="hero-greeting">${greeting()}，今天也一起慢慢完成吧。</div>
          </div>
          <div class="progress-panel">
            <div class="progress-top">
              <span class="progress-label">今日计划完成进度</span>
              <span class="progress-fraction">${done} / ${total} <small>项</small></span>
            </div>
            <div class="pixel-progress"><div class="pixel-progress-fill" style="width:${percent}%"></div></div>
            <div class="progress-foot">
              <span>已完成 ${done} 项 · 未完成 ${total - done} 项</span>
              <span>${percent}%</span>
            </div>
          </div>
        </div>
      </section>

      <section class="pixel-card">
        <div class="card-head">
          <h2 class="card-title">今日计划书</h2>
          <button type="button" class="pixel-btn pixel-btn-sm" data-action="new-plan">＋ 新建计划书</button>
        </div>
        <div id="home-planbooks"></div>
      </section>

      <section class="pixel-card">
        <div class="card-head">
          <h2 class="card-title">倒计时</h2>
          <button type="button" class="pixel-btn pixel-btn-sm" data-action="new-countdown">＋ 新建倒计时</button>
        </div>
        <div class="countdown-list">
          ${
            countdowns.length > 0
              ? countdowns.map(countdownItemHtml).join('')
              : '<div class="empty-box">还没有倒计时。添加一个重要的日子吧。</div>'
          }
        </div>
      </section>

      <section class="pixel-card">
        <div class="card-head">
          <h2 class="card-title">今日专注记录</h2>
          <a class="pixel-btn pixel-btn-secondary pixel-btn-sm" href="#/study">去自习室</a>
        </div>
        ${focusRecordsHtml(day.focusRecords, totalMinutes)}
      </section>

      <section class="pixel-card">
        <div class="card-head">
          <h2 class="card-title">今日日记摘写</h2>
          <span class="card-sub">每天最多一篇 · 只能新增今天</span>
        </div>
        ${diaryHtml}
      </section>
    `;

    const planContainer = view.querySelector('#home-planbooks');
    renderPlanBooks(planContainer, day.planBooks, {
      onChange: (changeOpts) => {
        render(changeOpts).catch((err) => {
          if (!signal.aborted) toast(err.message, 'error');
        });
      },
    });
    if (opts.focusBookId) focusPlanAddInput(planContainer, opts.focusBookId);

    view.querySelector('[data-action="new-plan"]').addEventListener('click', () => {
      openPlanBookModal({ date: today, templates, onSaved: () => safeRender() });
    });

    view.querySelector('[data-action="new-countdown"]').addEventListener('click', () => {
      openCountdownModal({ targetDate: today, onSaved: () => safeRender() });
    });

    view.querySelectorAll('[data-action="delete-countdown"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const cd = countdowns.find((c) => String(c.id) === btn.dataset.id);
        if (!cd) return;
        const ok = await deleteCountdown(cd);
        if (ok) safeRender();
      });
    });

    const writeBtn = view.querySelector('[data-action="write-diary"]');
    if (writeBtn) {
      writeBtn.addEventListener('click', () => {
        openDiaryModal({ date: today, onSaved: () => safeRender() });
      });
    }
    const editBtn = view.querySelector('[data-action="edit-diary"]');
    if (editBtn) {
      editBtn.addEventListener('click', () => {
        openDiaryModal({ date: today, diary, onSaved: () => safeRender() });
      });
    }
    const delBtn = view.querySelector('[data-action="delete-diary"]');
    if (delBtn) {
      delBtn.addEventListener('click', async () => {
        const ok = await deleteDiary(diary);
        if (ok) safeRender();
      });
    }
  }

  function safeRender(opts = {}) {
    render(opts).catch((err) => {
      if (!signal.aborted) toast(err.message, 'error');
    });
  }

  window.addEventListener(
    'character:celebrate',
    () => {
      playCelebrate();
    },
    { signal },
  );

  window.addEventListener(
    'character:sad',
    () => {
      playSad();
    },
    { signal },
  );

  window.addEventListener(
    'pomodoro:recorded',
    () => {
      safeRender();
    },
    { signal },
  );

  await render();
}
