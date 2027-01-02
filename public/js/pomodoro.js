import { apiPost } from './api.js';
import { toast } from './utils.js';
import { applyCoinResult } from './userState.js';

const STORAGE_PREFIX = 'shiguang.pomodoro.v1.';
const SESSION_MARK = 'shiguang.pomodoro.tab';

const DEFAULT_SETTINGS = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4,
};

const PHASE_LABEL = { focus: '专注', short: '短休息', long: '长休息' };

let state = null;
let storageKey = null;
let timerId = null;
let visibilityBound = false;

function emit(type, detail = {}) {
  window.dispatchEvent(new CustomEvent(`pomodoro:${type}`, { detail: { ...snapshot(), ...detail } }));
}

function durationMs(phase, settings) {
  if (phase === 'focus') return settings.focusMinutes * 60000;
  if (phase === 'short') return settings.shortBreakMinutes * 60000;
  return settings.longBreakMinutes * 60000;
}

function normalizeSettings(input) {
  const s = { ...DEFAULT_SETTINGS, ...(input || {}) };
  return {
    focusMinutes: Number(s.focusMinutes) || DEFAULT_SETTINGS.focusMinutes,
    shortBreakMinutes: Number(s.shortBreakMinutes) || DEFAULT_SETTINGS.shortBreakMinutes,
    longBreakMinutes: Number(s.longBreakMinutes) || DEFAULT_SETTINGS.longBreakMinutes,
    cyclesBeforeLongBreak: Number(s.cyclesBeforeLongBreak) || DEFAULT_SETTINGS.cyclesBeforeLongBreak,
  };
}

function makeDefaultState(settings) {
  const s = normalizeSettings(settings);
  return {
    phase: 'focus',
    remainingMs: durationMs('focus', s),
    running: false,
    endAt: null,
    startedAt: null,
    segmentMinutes: null,
    completedInCycle: 0,
    settings: s,
  };
}

function loadState(settings) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return makeDefaultState(settings);
    const saved = JSON.parse(raw);
    if (!saved || !['focus', 'short', 'long'].includes(saved.phase)) return makeDefaultState(settings);
    const s = normalizeSettings(saved.settings || settings);
    const st = {
      phase: saved.phase,
      remainingMs: Number(saved.remainingMs) > 0 ? Number(saved.remainingMs) : durationMs(saved.phase, s),
      running: Boolean(saved.running),
      endAt: typeof saved.endAt === 'number' ? saved.endAt : null,
      startedAt: typeof saved.startedAt === 'number' ? saved.startedAt : null,
      segmentMinutes: Number(saved.segmentMinutes) || null,
      completedInCycle: Number(saved.completedInCycle) || 0,
      settings: s,
    };
    if (st.running && !st.endAt) {
      st.running = false;
      st.remainingMs = durationMs(st.phase, st.settings);
    }
    return st;
  } catch {
    return makeDefaultState(settings);
  }
}

function save() {
  if (!state || !storageKey) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    /* localStorage 不可用时忽略 */
  }
}

function snapshot() {
  if (!state) return null;
  const totalMs =
    state.phase === 'focus' && state.segmentMinutes
      ? state.segmentMinutes * 60000
      : durationMs(state.phase, state.settings);
  const remainingMs = state.running ? Math.max(0, (state.endAt || Date.now()) - Date.now()) : state.remainingMs;
  return {
    phase: state.phase,
    phaseLabel: PHASE_LABEL[state.phase],
    running: state.running,
    remainingMs,
    totalMs,
    settings: { ...state.settings },
    completedInCycle: state.completedInCycle,
    isIdle: !state.running && state.startedAt === null && remainingMs >= totalMs,
  };
}

function tick() {
  if (!state || !state.running) return;
  const remaining = (state.endAt || 0) - Date.now();
  if (remaining <= 0) {
    handleComplete();
    return;
  }
  emit('tick');
}

async function handleComplete() {
  if (!state) return;
  const finishedPhase = state.phase;
  const completedAt = state.endAt || Date.now();
  const finishedTotal = durationMs(finishedPhase, state.settings);
  const startedAt =
    state.startedAt !== null && state.startedAt !== undefined ? state.startedAt : completedAt - finishedTotal;

  state.running = false;
  state.endAt = null;
  state.startedAt = null;

  if (finishedPhase === 'focus') {
    const durationMinutes = state.segmentMinutes || state.settings.focusMinutes;
    state.segmentMinutes = null;
    state.completedInCycle += 1;
    const nextPhase = state.completedInCycle >= state.settings.cyclesBeforeLongBreak ? 'long' : 'short';
    state.phase = nextPhase;
    state.remainingMs = durationMs(nextPhase, state.settings);
    save();
    emit('complete', { completedPhase: 'focus', nextPhase, shouldRecord: true });
    try {
      const res = await apiPost('/focus-records', {
        startedAt: Math.round(startedAt),
        endedAt: Math.round(completedAt),
        durationMinutes,
      });
      applyCoinResult(res);
      const reward = typeof res.coinDelta === 'number' ? res.coinDelta : 2;
      toast(`专注完成！+${reward} 金币`, 'info');
      emit('recorded', { record: res.record, coins: res.coins, coinDelta: reward });
      window.dispatchEvent(new CustomEvent('character:celebrate', { detail: { source: 'focus', message: `专注完成 +${reward} 金币` } }));
    } catch (err) {
      toast(`专注记录保存失败：${err.message}`, 'error', 4000);
    }
  } else {
    state.segmentMinutes = null;
    if (finishedPhase === 'long') state.completedInCycle = 0;
    state.phase = 'focus';
    state.remainingMs = durationMs('focus', state.settings);
    save();
    emit('complete', { completedPhase: finishedPhase, nextPhase: 'focus' });
    toast('休息结束，准备开始下一个番茄钟', 'info');
  }
}

function bindVisibility() {
  if (visibilityBound) return;
  visibilityBound = true;
  const refresh = () => {
    if (document.visibilityState === 'visible' && state && state.running) tick();
  };
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('focus', refresh);
}

export function initPomodoro(userId, settings) {
  clearPomodoro({ keepStorage: true, keepSessionMark: true });
  storageKey = `${STORAGE_PREFIX}${userId}`;
  state = loadState(settings);
  state.settings = normalizeSettings(settings);

  const isReload = sessionStorage.getItem(SESSION_MARK) === '1';
  let abandonedOnClose = false;
  if (isReload) {
    // 刷新后继续按结束时间戳计时
    if (state.running && (state.endAt || 0) - Date.now() <= 0) tick();
  } else {
    const lostFocus = state.phase === 'focus' && (state.running || state.startedAt !== null);
    if (lostFocus) {
      // 关闭网页时有一段专注没有完成，稍后由外层扣除金币
      abandonedOnClose = true;
      state.running = false;
      state.endAt = null;
      state.startedAt = null;
      state.segmentMinutes = null;
      state.remainingMs = durationMs('focus', state.settings);
    } else if (state.running) {
      // 关闭网页时休息段停止并重置，不扣金币
      state.running = false;
      state.endAt = null;
      state.startedAt = null;
      state.remainingMs = durationMs(state.phase, state.settings);
    } else if (state.startedAt === null && state.remainingMs > durationMs(state.phase, state.settings)) {
      state.remainingMs = durationMs(state.phase, state.settings);
    }
  }

  sessionStorage.setItem(SESSION_MARK, '1');
  save();
  bindVisibility();
  timerId = setInterval(tick, 250);
  emit('update');
  return { abandonedOnClose };
}

export function clearPomodoro({ keepStorage = false, keepSessionMark = false } = {}) {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
  if (!keepStorage && storageKey) {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* ignore */
    }
  }
  if (!keepSessionMark) {
    try {
      sessionStorage.removeItem(SESSION_MARK);
    } catch {
      /* ignore */
    }
  }
  state = null;
}

export function getPomodoroSnapshot() {
  return snapshot();
}

export function startPomodoro() {
  if (!state || state.running) return;
  if (state.phase === 'focus' && state.startedAt === null) {
    state.segmentMinutes = state.settings.focusMinutes;
  }
  const total =
    state.phase === 'focus' && state.segmentMinutes
      ? state.segmentMinutes * 60000
      : durationMs(state.phase, state.settings);
  if (state.remainingMs <= 0) state.remainingMs = total;
  state.running = true;
  state.endAt = Date.now() + state.remainingMs;
  state.startedAt = Date.now() - Math.max(0, total - state.remainingMs);
  save();
  emit('update');
}

export function pausePomodoro() {
  if (!state || !state.running) return;
  const remaining = (state.endAt || 0) - Date.now();
  if (remaining <= 0) {
    handleComplete();
    return;
  }
  state.remainingMs = remaining;
  state.running = false;
  state.endAt = null;
  save();
  emit('update');
}

export function togglePomodoro() {
  if (!state) return;
  if (state.running) pausePomodoro();
  else startPomodoro();
}

export function resetPomodoro() {
  if (!state) return false;
  if (state.running && (state.endAt || 0) - Date.now() <= 0) {
    handleComplete();
    return false;
  }
  const abandoned = state.phase === 'focus' && (state.running || state.startedAt !== null);
  state.running = false;
  state.endAt = null;
  state.startedAt = null;
  state.segmentMinutes = null;
  state.remainingMs = durationMs(state.phase, state.settings);
  save();
  emit('update');
  return abandoned;
}

export function applyPomodoroSettings(settings) {
  if (!state) return;
  const next = normalizeSettings(settings);
  const oldTotal = durationMs(state.phase, state.settings);
  const wasIdle = !state.running && state.remainingMs >= oldTotal - 1000 && state.startedAt === null;
  state.settings = next;
  if (!state.running) {
    if (wasIdle || state.startedAt === null) {
      state.segmentMinutes = null;
      state.remainingMs = durationMs(state.phase, next);
    } else {
      state.remainingMs = Math.min(state.remainingMs, durationMs(state.phase, next));
    }
  }
  save();
  emit('update');
}

export { PHASE_LABEL };
