import { api } from './api.js';
import { characterWidget } from './character.js';
import { escapeHtml } from './utils.js';

export function renderLogin(container, { onSuccess, notice = '' }) {
  container.innerHTML = `
    <div class="login-screen">
      <div class="login-card">
        <div class="login-head">
          <div class="login-figure">${characterWidget('standing')}</div>
          <h1 class="login-title">拾光手记</h1>
          <div class="login-sub">POCKET STUDY DIARY</div>
          <p class="login-desc">复古掌机绿 · 只属于我的学习记录站</p>
        </div>
        <form class="form-stack login-form" data-login-form novalidate>
          <div class="form-error" data-login-error ${notice ? '' : 'hidden'}>${escapeHtml(notice)}</div>
          <label class="field">
            <span class="field-label">账号</span>
            <input class="pixel-input" type="text" name="username" maxlength="64" autocomplete="username" placeholder="请输入账号">
          </label>
          <label class="field">
            <span class="field-label">密码</span>
            <input class="pixel-input" type="password" name="password" maxlength="128" autocomplete="current-password" placeholder="请输入密码">
          </label>
          <button type="submit" class="pixel-btn" data-login-submit>登 录</button>
        </form>
        <div class="login-foot">本地单机使用 · 账号密码由本机 MySQL 校验 · 不开放注册</div>
      </div>
    </div>
  `;

  const form = container.querySelector('[data-login-form]');
  const errorBox = container.querySelector('[data-login-error]');
  const submitBtn = container.querySelector('[data-login-submit]');
  const usernameInput = form.querySelector('input[name="username"]');
  const passwordInput = form.querySelector('input[name="password"]');

  const showError = (msg) => {
    errorBox.textContent = msg;
    errorBox.hidden = !msg;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = usernameInput.value.trim();
    const password = passwordInput.value;
    if (!username || !password) {
      showError('请输入账号和密码');
      (!username ? usernameInput : passwordInput).focus();
      return;
    }
    showError('');
    submitBtn.disabled = true;
    submitBtn.textContent = '登录中…';
    try {
      const res = await api('/auth/login', {
        method: 'POST',
        body: { username, password },
        silent401: true,
      });
      onSuccess(res.user);
    } catch (err) {
      showError(err.message || '登录失败');
      submitBtn.disabled = false;
      submitBtn.textContent = '登 录';
      passwordInput.select();
    }
  });
}
