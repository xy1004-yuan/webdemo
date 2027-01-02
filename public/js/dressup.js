import { apiGet, apiPost } from './api.js';
import { characterWidget } from './character.js';
import { SLOTS, sanitizeLook, getItem as catalogItem } from './shopCatalog.js';
import { applyCoinResult, getCoins, setLook } from './userState.js';
import { showSad } from './reactions.js';
import { escapeHtml, toast } from './utils.js';

const COIN_MINI = `<svg class="coin-mini" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">
  <rect x="2" y="0" width="4" height="1" fill="#1c2230"/>
  <rect x="1" y="1" width="6" height="5" fill="#f2d36b"/>
  <rect x="2" y="6" width="4" height="1" fill="#1c2230"/>
  <rect x="1" y="1" width="1" height="1" fill="#1c2230"/>
  <rect x="6" y="1" width="1" height="1" fill="#1c2230"/>
  <rect x="1" y="5" width="1" height="1" fill="#1c2230"/>
  <rect x="6" y="5" width="1" height="1" fill="#1c2230"/>
  <rect x="3" y="3" width="2" height="1" fill="#b98a22"/>
</svg>`;

function penaltyMessage(settlement) {
  if (!settlement || !settlement.totalPenalty) return '';
  const unfinished = (settlement.settledDays || []).reduce((sum, day) => sum + Number(day.unfinished || 0), 0);
  return unfinished ? `有 ${unfinished} 项计划没在当天完成，扣了 ${unfinished} 枚金币` : '';
}

export async function renderDressup(view, { signal }) {
  const data = await apiGet('/shop');
  if (signal.aborted) return;

  applyCoinResult(data);
  const penalty = penaltyMessage(data.settlement);
  if (penalty) showSad(penalty);

  const items = data.items || [];
  const slots = data.slots || SLOTS;
  const itemsBySlot = (slotKey) => items.filter((item) => item.slot === slotKey);
  const findItem = (id) => items.find((item) => item.id === id) || catalogItem(id);

  let equipped = sanitizeLook(data.look);
  let owned = new Set(data.owned || []);
  let activeSlot = 'hair';
  let previewItemId = null;
  let previewLook = { ...equipped };

  function resetPreview() {
    previewItemId = null;
    previewLook = { ...equipped };
  }

  function slotName(key) {
    return slots.find((s) => s.key === key)?.name || key;
  }

  async function equip(slot, itemId) {
    try {
      const res = await apiPost('/shop/equip', { slot, itemId });
      setLook(res.look);
      equipped = sanitizeLook(res.look);
      resetPreview();
      const item = itemId ? findItem(itemId) : null;
      toast(item ? `已穿戴「${item.name}」` : `已卸下${slotName(slot)}`);
      draw();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function buyAndEquip(item) {
    try {
      const res = await apiPost('/shop/buy', { itemId: item.id });
      applyCoinResult(res);
      setLook(res.look);
      equipped = sanitizeLook(res.look);
      owned = new Set(res.ownedIds || owned);
      resetPreview();
      toast(`已购买并穿戴「${item.name}」，花费 ${item.price} 金币`);
      draw();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function itemCardHtml(item) {
    const isOwned = owned.has(item.id);
    const isEquipped = equipped[activeSlot] === item.id;
    const isPreview = previewItemId === item.id;
    const status = isEquipped
      ? '<span class="shop-status-equipped">已穿戴</span>'
      : isOwned
        ? '<span class="shop-status-owned">点击穿戴</span>'
        : `<span class="shop-price">${COIN_MINI}${item.price} 金币</span>`;
    const cls = ['shop-item'];
    if (isEquipped) cls.push('equipped');
    if (isPreview) cls.push('previewing');
    if (!isOwned) cls.push('unowned');
    return `
      <button type="button" class="${cls.join(' ')}" data-shop-item="${item.id}" data-owned="${isOwned ? '1' : '0'}">
        <span class="shop-item-name">${escapeHtml(item.name)}</span>
        <span class="shop-item-desc">${escapeHtml(item.desc || '')}</span>
        ${status}
      </button>`;
  }

  function unloadCardHtml() {
    const isNone = previewLook[activeSlot] === null;
    return `
      <button type="button" class="shop-item shop-item-none ${isNone ? 'equipped' : ''}" data-shop-unload>
        <span class="shop-item-name">不佩戴</span>
        <span class="shop-item-desc">空着这个部位</span>
        <span class="${isNone ? 'shop-status-equipped' : 'shop-status-owned'}">${isNone ? '已卸下' : '点击卸下'}</span>
      </button>`;
  }

  function stageActionHtml() {
    if (!previewItemId) {
      const current = activeSlot === 'hair' || activeSlot === 'outfit'
        ? findItem(equipped[activeSlot])?.name
        : equipped[activeSlot]
          ? findItem(equipped[activeSlot])?.name
          : '无';
      return `<div class="dressup-current">当前${escapeHtml(slotName(activeSlot))}：<strong>${escapeHtml(
        current || '无',
      )}</strong></div>`;
    }
    const item = findItem(previewItemId);
    if (!item) return '';
    const coins = getCoins();
    const short = coins < item.price;
    return `
      <div class="dressup-tryon">试穿中：<strong>${escapeHtml(item.name)}</strong>（${item.price} 金币）</div>
      ${
        short
          ? `<div class="small" style="color:var(--danger);font-weight:700;">金币不足，还差 ${item.price - coins} 枚</div>`
          : ''
      }
      <div class="action-row" style="justify-content:center;margin-top:8px;">
        <button type="button" class="pixel-btn pixel-btn-sm" data-shop-buy ${short ? 'disabled' : ''}>购买并穿戴 · ${item.price} 金币</button>
        <button type="button" class="pixel-btn pixel-btn-sm pixel-btn-secondary" data-shop-cancel-try>取消试穿</button>
      </div>`;
  }

  function draw() {
    const currentItems = itemsBySlot(activeSlot);
    const slotDef = slots.find((s) => s.key === activeSlot);
    previewLook = previewItemId ? { ...equipped, [activeSlot]: previewItemId } : { ...equipped };

    view.innerHTML = `
      <section class="pixel-card dressup-page">
        <div class="card-head">
          <h2 class="card-title">小人的衣橱</h2>
          <a class="pixel-btn pixel-btn-secondary pixel-btn-sm" href="#/me">← 返回我的</a>
        </div>
        <div class="dressup-layout">
          <div class="dressup-stage">
            <div class="dressup-preview-frame">${characterWidget('standing', previewLook)}</div>
            <div class="dressup-coin-line">金币余额：<strong>${COIN_MINI}<span data-coin-balance>${getCoins()}</span></strong> 枚</div>
            ${stageActionHtml()}
          </div>
          <div class="dressup-panel">
            <div class="shop-tabs">
              ${slots
                .map(
                  (slot) =>
                    `<button type="button" class="pixel-btn pixel-btn-sm ${
                      activeSlot === slot.key ? 'active' : ''
                    }" data-shop-slot="${slot.key}">${escapeHtml(slot.name)}</button>`,
                )
                .join('')}
            </div>
            <div class="shop-grid">
              ${slotDef?.multi ? unloadCardHtml() : ''}
              ${currentItems.map(itemCardHtml).join('')}
            </div>
            <div class="dressup-tip">
              · 高马尾和白大褂是免费的基础打扮，其余发型、服装和配饰需要用金币购买。<br>
              · 点击未拥有的装扮可以先试穿，再花金币购买并穿戴；已拥有的可以随时免费更换。<br>
              · 发型、服装、帽子、眼镜、手持和背包每个部位一次只能穿戴一件，可以卸下配饰。
            </div>
          </div>
        </div>
      </section>
    `;
    bind();
  }

  function bind() {
    view.querySelectorAll('[data-shop-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (activeSlot === btn.dataset.shopSlot) return;
        activeSlot = btn.dataset.shopSlot;
        resetPreview();
        draw();
      });
    });

    view.querySelectorAll('[data-shop-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const itemId = btn.dataset.shopItem;
        const item = findItem(itemId);
        if (!item) return;
        if (owned.has(itemId)) {
          if (equipped[item.slot] === itemId) return;
          equip(item.slot, itemId);
        } else {
          previewItemId = itemId;
          previewLook = { ...equipped, [item.slot]: itemId };
          draw();
        }
      });
    });

    const unloadBtn = view.querySelector('[data-shop-unload]');
    if (unloadBtn) {
      unloadBtn.addEventListener('click', () => {
        if (previewLook[activeSlot] === null && equipped[activeSlot] === null) return;
        if (equipped[activeSlot] === null) {
          resetPreview();
          draw();
        } else {
          equip(activeSlot, null);
        }
      });
    }

    const buyBtn = view.querySelector('[data-shop-buy]');
    if (buyBtn) {
      buyBtn.addEventListener('click', () => {
        const item = findItem(previewItemId);
        if (!item) return;
        buyAndEquip(item);
      });
    }

    const cancelBtn = view.querySelector('[data-shop-cancel-try]');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        resetPreview();
        draw();
      });
    }
  }

  draw();
}
