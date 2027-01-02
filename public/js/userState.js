import { DEFAULT_LOOK, sanitizeLook } from './shopCatalog.js';

let coins = 0;
let look = { ...DEFAULT_LOOK };

function renderCoin() {
  document.querySelectorAll('[data-coin-balance]').forEach((node) => {
    node.textContent = String(coins);
  });
}

export function initUserState(user) {
  coins = Number(user?.coins) || 0;
  look = sanitizeLook(user?.look || DEFAULT_LOOK);
  renderCoin();
}

export function getCoins() {
  return coins;
}

export function getLook() {
  return { ...look };
}

export function setCoins(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return;
  const changed = n !== coins;
  coins = n;
  renderCoin();
  if (changed) {
    window.dispatchEvent(new CustomEvent('wallet:update', { detail: { coins } }));
  }
}

export function applyCoinResult(result) {
  if (result && typeof result.coins === 'number') {
    setCoins(result.coins);
  }
}

export function setLook(nextLook) {
  look = sanitizeLook(nextLook);
  window.dispatchEvent(new CustomEvent('look:update', { detail: { look: { ...look } } }));
}

export function refreshCoinDisplay() {
  renderCoin();
}
