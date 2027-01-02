import { apiGet, apiPost, apiPut } from './api.js';
import { characterWidget } from './character.js';
import { applyCoinResult, getLook } from './userState.js';
import { showSad } from './reactions.js';
import { focusRecordsHtml } from './components.js';
import {
  applyPomodoroSettings,
  getPomodoroSnapshot,
  resetPomodoro,
  togglePomodoro,
} from './pomodoro.js';
import { confirmModal, pad2, todayStr, toast } from './utils.js';

function formatRemaining(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${pad2(minutes)}:${pad2(seconds)}`;
}

function bubbleText(snap) {
  if (snap.phase === 'long') {
    return snap.running ? '好困呀…先睡一小会儿，醒来继续。' : '睡个短短的觉，休息好了再点开始。';
  }
  if (snap.phase === 'short') {
    return snap.running ? '看会儿书，放松一下眼睛。' : '翻翻书休息一下，准备好了再继续。';
  }
  if (snap.running) return '低头写作业中…我就在桌边陪着你。';
  if (snap.isIdle) return '点开始，我们一起专注吧！';
  return '先歇口气，准备好了再继续。';
}

function poseFor(snap) {
  if (snap.phase === 'focus') return snap.running ? 'study' : 'standing';
  if (snap.phase === 'short') return 'reading';
  if (snap.phase === 'long') return 'sleeping';
  return 'standing';
}

export async function renderStudy(view, { signal }) {
  let snap = getPomodoroSnapshot();
  if (!snap) {
    view.innerHTML = '<section class="pixel-card"><div class="empty-box">番茄钟尚未初始化，请刷新页面。</div></section>';
    return;
  }

  const today = todayStr();
  const recordsData = await apiGet(`/focus-records?date=${today}`);
  if (signal.aborted) return;

  const recordsHtml = (data) => focusRecordsHtml(data.records, data.totalMinutes);

  view.innerHTML = `
    <section class="pixel-card study-main">
      <div class="card-head" style="margin-bottom:10px;">
        <h2 class="card-title">自习室 · 番茄钟</h2>
        <a class="pixel-btn pixel-btn-secondary pixel-btn-sm" href="#/study/settings">番茄钟设置</a>
      </div>
      <div class="study-top">
        <span class="phase-badge" data-phase-badge></span>
        <span class="small muted" data-timer-total></span>
      </div>
      <div class="study-figure-row">
        <div class="study-figure" data-study-figure>${characterWidget(poseFor(snap), getLook())}</div>
        <div class="bubble" data-bubble></div>
      </div>
      <div class="timer-digits" data-timer-digits aria-live="off">00:00</div>
      <div class="timer-status" data-timer-status></div>
      <div class="cycle-row">
        <span>本轮番茄：</span>
        <span class="cycle-dots" data-cycle-dots></span>
        <span data-cycle-text></span>
      </div>
      <div class="timer-controls">
        <button type="button" class="pixel-btn pixel-btn-lg" data-action="toggle"></button>
        <button type="button" class="pixel-btn pixel-btn-secondary" data-action="reset">重置</button>
      </div>
      <div class="timer-tips">
        · 番茄工作法：专注一段时间后休息，每完成若干段专注进入一次长休息。<br>
        · 每一段都需要手动点击开始；完整完成一段专注 +2 金币并写入今日学习记录，中途重置或关闭网页放弃 −1 金币。<br>
        · 暂停或刷新页面会保留进度（刷新后继续走），关闭网页后计时停止，未完成的一段不计入记录。<br>
        · 手机锁屏、切到别的 App 但浏览器未关闭时，会按时间戳继续计时。
      </div>
    </section>

    <section class="pixel-card study-side">
      <div class="card-head">
        <h2 class="card-title">今日专注记录</h2>
        <span class="card-sub">${today}</span>
      </div>
      <div data-focus-list>${recordsHtml(recordsData)}</div>
    </section>
  `;

  const el = {
    digits: view.querySelector('[data-timer-digits]'),
    badge: view.querySelector('[data-phase-badge]'),
    total: view.querySelector('[data-timer-total]'),
    status: view.querySelector('[data-timer-status]'),
    bubble: view.querySelector('[data-bubble]'),
    cycleDots: view.querySelector('[data-cycle-dots]'),
    cycleText: view.querySelector('[data-cycle-text]'),
    toggle: view.querySelector('[data-action="toggle"]'),
    reset: view.querySelector('[data-action="reset"]'),
    focusList: view.querySelector('[data-focus-list]'),
    figure: view.querySelector('[data-study-figure]'),
  };

  let lastKey = '';
  let lastPose = '';
  let forced = null;
  let forceTimer = null;

  function setForcedPose(pose, ms) {
    if (forceTimer) clearTimeout(forceTimer);
    forced = { pose, until: Date.now() + ms };
    lastPose = '';
    lastKey = '';
    paint();
    forceTimer = setTimeout(() => {
      forced = null;
      lastPose = '';
      lastKey = '';
      paint();
    }, ms);
  }

  function paint() {
    const s = getPomodoroSnapshot();
    if (!s) return;
    const forcedActive = Boolean(forced && Date.now() < forced.until);
    const pose = forcedActive ? forced.pose : poseFor(s);
    if (pose !== lastPose) {
      lastPose = pose;
      el.figure.innerHTML = characterWidget(pose, getLook());
    }
    const key = [
      s.phase,
      s.running ? '1' : '0',
      s.isIdle ? '1' : '0',
      s.completedInCycle,
      s.settings.cyclesBeforeLongBreak,
      Math.ceil(s.remainingMs / 1000),
      forcedActive ? `f:${forced.pose}` : '',
    ].join('|');
    if (key === lastKey) return;
    lastKey = key;

    el.digits.textContent = formatRemaining(s.remainingMs);
    const phaseText = s.phase === 'focus' ? '专注时间' : s.phase === 'short' ? '短休息' : '长休息';
    el.badge.textContent = s.running ? `${phaseText} · 进行中` : phaseText;
    el.badge.classList.toggle('break', s.phase !== 'focus');
    const totalMinutes =
      s.phase === 'focus' ? s.settings.focusMinutes : s.phase === 'short' ? s.settings.shortBreakMinutes : s.settings.longBreakMinutes;
    el.total.textContent = `本段共 ${totalMinutes} 分钟`;
    el.status.textContent = s.running
      ? '计时进行中，时间到了会自动结束本段'
      : s.isIdle
        ? '准备开始，点击下方按钮'
        : '已暂停，点击继续';
    el.bubble.textContent = forcedActive
      ? forced.pose === 'sad'
        ? '呜…这段专注没有完成，扣了 1 枚金币…'
        : '耶！完成啦，太棒了！'
      : bubbleText(s);

    const cycles = Math.max(1, s.settings.cyclesBeforeLongBreak);
    const done = Math.min(s.completedInCycle, cycles);
    el.cycleDots.innerHTML = Array.from(
      { length: cycles },
      (_, i) => `<span class="cycle-dot ${i < done ? 'done' : ''}"></span>`,
    ).join('');
    el.cycleText.textContent = `${done} / ${cycles}`;

    if (s.running) {
      el.toggle.textContent = '暂停';
    } else if (s.isIdle) {
      el.toggle.textContent = s.phase === 'focus' ? '开始专注' : '开始休息';
    } else {
      el.toggle.textContent = '继续';
    }
  }

  paint();

  const repaintEvents = ['pomodoro:tick', 'pomodoro:update', 'pomodoro:complete', 'pomodoro:recorded'];
  for (const name of repaintEvents) {
    window.addEventListener(name, paint, { signal });
  }

  async function refreshRecords() {
    try {
      const data = await apiGet(`/focus-records?date=${today}`);
      if (signal.aborted) return;
      el.focusList.innerHTML = recordsHtml(data);
    } catch (err) {
      if (!signal.aborted) toast(err.message, 'error');
    }
  }
  window.addEventListener('pomodoro:recorded', refreshRecords, { signal });
  window.addEventListener(
    'pomodoro:recorded',
    (event) => {
      if (event.detail?.coinDelta) setForcedPose('happy', 2600);
    },
    { signal },
  );

  el.toggle.addEventListener('click', () => {
    togglePomodoro();
    paint();
  });

  el.reset.addEventListener('click', async () => {
    const s = getPomodoroSnapshot();
    if (!s) return;
    if (s.running || !s.isIdle) {
      const ok = await confirmModal({
        title: '重置当前计时',
        message:
          s.phase === 'focus'
            ? '确定要重置当前番茄钟吗？\n这段专注没有完成，会扣除 1 枚金币，且不计入学习记录。'
            : '确定要重置当前休息计时吗？',
        confirmText: '重置',
        danger: true,
      });
      if (!ok) return;
    }
    const abandoned = resetPomodoro();
    paint();
    if (abandoned) {
      try {
        const res = await apiPost('/focus/abandon', {});
        applyCoinResult(res);
        setForcedPose('sad', 2800);
        showSad('这段专注没完成，扣了 1 枚金币');
      } catch (err) {
        toast(err.message, 'error');
      }
    }
  });
}

export async function renderStudySettings(view, { signal }) {
  const { settings } = await apiGet('/settings');
  if (signal.aborted) return;

  view.innerHTML = `
    <section class="pixel-card">
      <div class="card-head">
        <h2 class="card-title">番茄钟设置</h2>
        <a class="pixel-btn pixel-btn-secondary pixel-btn-sm" href="#/study">← 返回自习室</a>
      </div>
      <form class="form-stack" data-settings-form novalidate>
        <div class="settings-grid">
          <label class="field">
            <span class="field-label">专注时长（分钟）</span>
            <input class="pixel-input" type="number" name="focusMinutes" min="1" max="180" step="1" value="${settings.focusMinutes}">
            <span class="field-hint">完成一整段专注才计入学习记录（1 - 180）</span>
          </label>
          <label class="field">
            <span class="field-label">短休息时长（分钟）</span>
            <input class="pixel-input" type="number" name="shortBreakMinutes" min="1" max="60" step="1" value="${settings.shortBreakMinutes}">
            <span class="field-hint">普通番茄结束后的休息（1 - 60）</span>
          </label>
          <label class="field">
            <span class="field-label">长休息时长（分钟）</span>
            <input class="pixel-input" type="number" name="longBreakMinutes" min="1" max="120" step="1" value="${settings.longBreakMinutes}">
            <span class="field-hint">完成一轮番茄后的休息（1 - 120）</span>
          </label>
          <label class="field">
            <span class="field-label">几个番茄后长休息</span>
            <input class="pixel-input" type="number" name="cyclesBeforeLongBreak" min="1" max="12" step="1" value="${settings.cyclesBeforeLongBreak}">
            <span class="field-hint">每完成这么多段专注进入长休息（1 - 12）</span>
          </label>
        </div>
        <div class="timer-tips">
          <strong>番茄钟规则</strong><br>
          · 默认按番茄工作法设置：专注 25 分钟、短休息 5 分钟、长休息 15 分钟，每 4 个番茄后长休息。<br>
          · 每段计时都需要手动点击开始，不会自动进入下一段。<br>
          · 完整完成一段专注 +2 金币并写入当天学习记录；中途重置或关闭网页放弃 −1 金币且不计入记录。<br>
          · 暂停时停止计时；刷新页面后按结束时间继续；手机锁屏、切到别的 App 但浏览器未关闭时继续计时。<br>
          · 修改后的时长会用于之后的新一段计时，正在运行的一段保持原有倒计时。
        </div>
        <div class="settings-actions">
          <button type="button" class="pixel-btn pixel-btn-secondary" data-action="defaults">填入默认值</button>
          <div class="action-row">
            <a class="pixel-btn pixel-btn-secondary" href="#/study">取消</a>
            <button type="submit" class="pixel-btn">保存设置</button>
          </div>
        </div>
      </form>
    </section>
  `;

  const form = view.querySelector('[data-settings-form]');
  form.querySelector('[data-action="defaults"]').addEventListener('click', () => {
    form.focusMinutes.value = 25;
    form.shortBreakMinutes.value = 5;
    form.longBreakMinutes.value = 15;
    form.cyclesBeforeLongBreak.value = 4;
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const read = (name, min, max, label) => {
      const raw = form[name].value.trim();
      const n = Number(raw);
      if (!Number.isInteger(n) || n < min || n > max) {
        toast(`${label}需为 ${min} 到 ${max} 之间的整数`, 'error');
        form[name].focus();
        return null;
      }
      return n;
    };
    const next = {
      focusMinutes: read('focusMinutes', 1, 180, '专注时长'),
      shortBreakMinutes: read('shortBreakMinutes', 1, 60, '短休息时长'),
      longBreakMinutes: read('longBreakMinutes', 1, 120, '长休息时长'),
      cyclesBeforeLongBreak: read('cyclesBeforeLongBreak', 1, 12, '长休息间隔'),
    };
    if (Object.values(next).some((v) => v === null)) return;
    try {
      const res = await apiPut('/settings', next);
      applyPomodoroSettings(res.settings);
      toast('番茄钟设置已保存');
      location.hash = '#/study';
    } catch (err) {
      toast(err.message, 'error');
    }
  });
}
