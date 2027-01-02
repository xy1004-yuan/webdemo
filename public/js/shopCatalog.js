// 换装商店目录：服务端和前端共用（不依赖浏览器 API）

export const SLOTS = [
  { key: 'hair', name: '发型', multi: false },
  { key: 'outfit', name: '服装', multi: false },
  { key: 'hat', name: '帽子', multi: true },
  { key: 'glasses', name: '眼镜', multi: true },
  { key: 'handheld', name: '手持', multi: true },
  { key: 'bag', name: '背包', multi: true },
];

export const DEFAULT_LOOK = {
  hair: 'ponytail',
  outfit: 'labcoat',
  hat: null,
  glasses: null,
  handheld: null,
  bag: null,
};

export const ITEMS = [
  // 发型
  { id: 'ponytail', slot: 'hair', name: '高马尾', price: 0, desc: '基础发型，紫色高马尾' },
  { id: 'twintails', slot: 'hair', name: '双马尾', price: 10, desc: '俏皮可爱的双马尾' },
  { id: 'bob', slot: 'hair', name: '日系短发', price: 10, desc: '清爽的齐下巴短发' },
  { id: 'lowpony', slot: 'hair', name: '低马尾', price: 8, desc: '温柔的低扎马尾' },
  { id: 'curly', slot: 'hair', name: '卷发', price: 14, desc: '蓬松的卷卷长发' },
  { id: 'longstraight', slot: 'hair', name: '长直发', price: 12, desc: '垂顺的长直发' },
  { id: 'texturedbangs', slot: 'hair', name: '微分碎盖', price: 14, desc: '层次分明的碎盖短发' },
  { id: 'wolfcut', slot: 'hair', name: '狼尾', price: 14, desc: '上短下长的狼尾发型' },
  // 服装
  { id: 'labcoat', slot: 'outfit', name: '白大褂', price: 0, desc: '基础服装，白色实验袍' },
  { id: 'sailor', slot: 'outfit', name: '水手服', price: 16, desc: '海军领水手服配百褶裙' },
  { id: 'sportswear', slot: 'outfit', name: '运动服', price: 12, desc: '活力运动套装' },
  { id: 'casual', slot: 'outfit', name: '休闲服', price: 12, desc: '宽松卫衣配牛仔裤' },
  { id: 'threepiece', slot: 'outfit', name: '三件套装', price: 20, desc: '学院风外套、马甲与衬衫' },
  // 帽子
  { id: 'beret', slot: 'hat', name: '贝雷帽', price: 10, desc: '红色画家贝雷帽' },
  { id: 'baseballcap', slot: 'hat', name: '棒球帽', price: 8, desc: '休闲棒球帽' },
  { id: 'beanie', slot: 'hat', name: '毛线帽', price: 8, desc: '带毛球的针织帽' },
  // 眼镜
  { id: 'blackglasses', slot: 'glasses', name: '黑框眼镜', price: 8, desc: '斯文的黑框眼镜' },
  // 手持
  { id: 'flower', slot: 'handheld', name: '花', price: 5, desc: '手里拿着一朵小红花' },
  { id: 'gift', slot: 'handheld', name: '礼物', price: 8, desc: '系着缎带的礼物盒' },
  { id: 'pen', slot: 'handheld', name: '笔', price: 5, desc: '随手记笔记的笔' },
  { id: 'book', slot: 'handheld', name: '书', price: 5, desc: '一本合上的小书' },
  // 背包
  { id: 'shoulderbag', slot: 'bag', name: '单肩包', price: 10, desc: '斜挎的单肩包' },
  { id: 'backpack', slot: 'bag', name: '双肩包', price: 12, desc: '装满东西的双肩包' },
];

export const ITEM_MAP = new Map(ITEMS.map((item) => [item.id, item]));

export function getItem(id) {
  return ITEM_MAP.get(id) || null;
}

export function itemsBySlot(slot) {
  return ITEMS.filter((item) => item.slot === slot);
}

export function isFreeItem(id) {
  const item = getItem(id);
  return Boolean(item && item.price === 0);
}

export function sanitizeLook(look) {
  const input = look || {};
  const out = { ...DEFAULT_LOOK };
  for (const slot of SLOTS) {
    const value = input[slot.key];
    if (value === null || value === undefined || value === '') {
      if (slot.multi) out[slot.key] = null;
      continue;
    }
    const item = getItem(value);
    if (item && item.slot === slot.key) out[slot.key] = value;
  }
  return out;
}
