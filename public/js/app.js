import { api, apiGet } from './api.js';
import { renderLogin } from './login.js';
import { renderHome } from './home.js';
import { renderMe } from './me.js';
import { renderStudy, renderStudySettings } from './study.js';
import { clearPomodoro, initPomodoro } from './pomodoro.js';
import { escapeHtml } from './utils.js';

const screen = document.getElementById('screen');

const state = {
  user: null,
  templates: [],
  routeAbort: null,
};

const ICONS = {
  home: `<svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="5" y="0" width="2" height="1"/><rect x="4" y="1" width="4" height="1"/>
    <rect x="2" y="2" width="8" height="1"/><rect x="1" y="3" width="10" height="1"/>
    <rect x="1" y="4" width="2" height="8"/><rect x="9" y="4" width="2" height="8"/>
    <rect x="5" y="7" width="2" height="5"/><rect x="3" y="4" width="2" height="2"/>
    <rect x="7" y="4" width="2" height="2"/>
  </svg>`,
  study: `<svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="4" y="0" width="4" height="1"/><rect x="5" y="1" width="2" height="1"/>
    <rect x="2" y="2" width="2" height="1"/><rect x="8" y="2" width="2" height="1"/>
    <rect x="1" y="3" width="1" height="2"/><rect x="10" y="3" width="1" height="2"/>
    <rect x="0" y="5" width="1" height="2"/><rect x="11" y="5" width="1" height="2"/>
    <rect x="1" y="8" width="1" height="2"/><rect x="10" y="8" width="1" height="2"/>
    <rect x="2" y="9" width="2" height="1"/><rect x="8" y="9" width="2" height="1"/>
    <rect x="4" y="10" width="4" height="1"/><rect x="5" y="11" width="2" height="1"/>
    <rect x="5" y="4" width="1" height="2"/><rect x="6" y="5" width="2" height="1"/>
  </svg>`,
  me: `<svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="4" y="0" width="4" height="1"/><rect x="3" y="1" width="6" height="3"/>
    <rect x="4" y="4" width="4" height="1"/><rect x="5" y="5" width="2" height="1"/>
    <rect x="2" y="6" width="8" height="1"/><rect x="1" y="7" width="10" height="4"/>
    <rect x="4" y="9" width="4" height="2"/>
  </svg>`,
};

const ROUTES = {
  '#/home': { nav: 'home', render: (view, ctx) => renderHome(view, ctx) },
  '#/study': { nav: 'study', render: (view, ctx) => renderStudy(view, ctx) },
  '#/study/settings': { nav: 'study', render: (view, ctx) => renderStudySettings(view, ctx) },
  '#/me': { nav: 'me', render: (view, ctx) => renderMe(view, ctx) },
};

function shellHtml() {
  return `
    <header class="topbar">
      <div class="brand">
        <div class="brand-mark">PS</div>
        <div class="brand-text">
          <div class="brand-title">拾光手记</div>
          <div class="brand-sub">POCKET STUDY DIARY</div>
        </div>
      </div>
      <div class="topbar-right">
        <span class="topbar-user" title="当前账号">${escapeHtml(state.user.username)}</span>
        <button type="button" class="pixel-btn pixel-btn-sm pixel-btn-secondary" data-action="logout">退出</button>
      </div>
    </header>
    <main id="view" class="view"></main>
    <nav class="bottom-nav" aria-label="主导航">
      <a class="nav-item" data-nav="home" href="#/home">${ICONS.home}<span>主页</span></a>
      <a class="nav-item" data-nav="study" href="#/study">${ICONS.study}<span>自习室</span></a>
      <a class="nav-item" data-nav="me" href="#/me">${ICONS.me}<span>我的</span></a>
    </nav>
  `;
}

function updateNav(navKey) {
  document.querySelectorAll('.nav-item').forEach((item) => {
    item.classList.toggle('active', item.dataset.nav === navKey);
  });
}

function abortRoute() {
  if (state.routeAbort) {
    state.routeAbort.abort();
    state.routeAbort = null;
  }
}

async function handleRoute() {
  if (!state.user) return;
  const hash = location.hash;
  if (!ROUTES[hash]) {
    location.hash = '#/home';
    return;
  }
  abortRoute();
  const ac = new AbortController();
  state.routeAbort = ac;
  const route = ROUTES[hash];
  updateNav(route.nav);
  const view = document.getElementById('view');
  if (!view) return;
  view.innerHTML = '<div class="loading-screen"><span class="loading-text">读取中</span></div>';
  try {
    await route.render(view, { signal: ac.signal, templates: state.templates });
  } catch (err) {
    if (ac.signal.aborted) return;
    view.innerHTML = `
      <section class="pixel-card">
        <div class="card-head"><h2 class="card-title">页面加载失败</h2></div>
        <div class="empty-box">${escapeHtml(err.message || '未知错误')}</div>
        <div class="action-row" style="margin-top:12px;">
          <button type="button" class="pixel-btn" data-action="retry">重试</button>
        </div>
      </section>`;
    const retryBtn = view.querySelector('[data-action="retry"]');
    if (retryBtn) retryBtn.addEventListener('click', () => handleRoute());
  }
}

function renderShell() {
  screen.innerHTML = shellHtml();
  const logoutBtn = screen.querySelector('[data-action="logout"]');
  if (logoutBtn) logoutBtn.addEventListener('click', logout);
}

async function enterApp(user) {
  state.user = user;
  try {
    const [settingsRes, templatesRes] = await Promise.all([apiGet('/settings'), apiGet('/templates')]);
    state.templates = templatesRes.templates || [];
    initPomodoro(user.id, settingsRes.settings);
  } catch (err) {
    if (err.status === 401) return; // auth:expired 会切回登录页
    state.templates = [];
    initPomodoro(user.id, {
      focusMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      cyclesBeforeLongBreak: 4,
    });
  }
  renderShell();
  if (ROUTES[location.hash]) {
    await handleRoute();
  } else {
    location.hash = '#/home';
  }
}

function showLogin(notice = '') {
  abortRoute();
  renderLogin(screen, {
    notice,
    onSuccess: (user) => {
      enterApp(user).catch((err) => {
        showLogin(err.message || '进入失败，请重试');
      });
    },
  });
}

async function logout() {
  try {
    await api('/auth/logout', { method: 'POST', silent401: true });
  } catch {
    /* 忽略网络错误，本地仍然退出 */
  }
  state.user = null;
  state.templates = [];
  if (state.routeAbort) {
    state.routeAbort.abort();
    state.routeAbort = null;
  }
  clearPomodoro();
  showLogin();
}

window.addEventListener('hashchange', () => {
  if (state.user) handleRoute();
});

window.addEventListener('auth:expired', () => {
  if (!state.user) return;
  state.user = null;
  clearPomodoro();
  showLogin('登录已过期，请重新登录');
});

async function boot() {
  try {
    const res = await api('/auth/me', { silent401: true });
    await enterApp(res.user);
  } catch (err) {
    showLogin(err.status === 401 ? '' : '无法连接本地服务，请确认服务已启动');
  }
}

boot();
