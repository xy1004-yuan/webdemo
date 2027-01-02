import { characterWidget } from './character.js';
import { getLook } from './userState.js';
import { escapeHtml } from './utils.js';

/** 在右下角弹出一个角色小窗，用于庆祝或伤心反馈。 */
export function showReaction(kind, message = '', duration = 3000) {
  document.querySelectorAll('.reaction-pop').forEach((node) => node.remove());
  const pop = document.createElement('div');
  const pose = kind === 'sad' ? 'sad' : 'happy';
  pop.className = `reaction-pop reaction-${kind}`;
  pop.innerHTML = `
    <div class="reaction-figure">${characterWidget(pose, getLook())}</div>
    ${message ? `<div class="reaction-text">${escapeHtml(message)}</div>` : ''}
  `;
  document.body.appendChild(pop);
  setTimeout(() => pop.remove(), duration);
}

export function showCelebrate(message = '太棒啦！') {
  showReaction('happy', message);
}

export function showSad(message = '呜…') {
  showReaction('sad', message, 3200);
}
