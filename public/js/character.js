// 代表“我”的角色：紫色马尾、白大褂的像素女孩。
// 用字符画定义像素网格，再转换成 SVG；不同 pose 对应不同动作和表情。

const BASE = [
  '..........oooooooo..........',
  '........oooooooooooo........',
  '......opppPPPPPPPPpppo......',
  '......opppPPPPPPPPpppo......',
  '......oppPPPPPPPPPPppo......',
  '......opppPPPPPPPPpppo......',
  '......oppssssssssssppo......',
  '......oppssssssssssppottto..',
  '......oppsseesseessppoppPPpo',
  '......oppsseesseessppoppPPpo',
  '......oppssssssssssppopPPo..',
  '......opprssssssssrppopPPo..',
  '......oppssssmmssssppoppPo..',
  '......oppssssssssssppo.ppo..',
  '.......opsssssssssspo.......',
  '........ooSSSSSSSSoo........',
  '...........osssso...........',
  '........owwwwwwwwwwo........',
  '.......owwwwwwwwwwwwo.......',
  '......owwwwwllllwwwwwo......',
  '.....owwwwwwllllwwwwwwo.....',
  '.....owwwwwwwllwwwwwwwo.....',
  '.....owwwwwwwllwwwwwwwo.....',
  '.....owwwwwwwllwwwwwwwo.....',
  '.....owwwwwwwllwwwwwwwo.....',
  '.....owWwwwwwllwwwwwWwo.....',
  '.....ossswwwwllwwwwssso.....',
  '.....ossswwwwllwwwwssso.....',
  '......owwwwwwwwwwwwwwo......',
  '.......oWWWWWWWWWWWWo.......',
  '........obbbboobbbbo........',
  '........obbbboobbbbo........',
  '........obbbboobbbbo........',
  '........obbbboobbbbo........',
  '.......ohhhhh..hhhhho.......',
  '.......ohhhhh..hhhhho.......',
];

const PALETTE = {
  o: '#1c2230',
  p: '#6d51ad',
  P: '#9d82dc',
  t: '#e8c95a',
  s: '#f7d4b2',
  S: '#d9a67e',
  e: '#1c2230',
  m: '#c46a78',
  r: '#f2a3a3',
  w: '#f7f7ec',
  W: '#cfd6c4',
  l: '#b9c2b0',
  b: '#3d4a6b',
  B: '#566692',
  h: '#33334a',
  // 桌面 / 书本等场景颜色
  D: '#b07a4a',
  d: '#7a4f2e',
  c: '#3f7fa0',
  C: '#79b8d9',
  n: '#f7f7ec',
};

const ROW = 28;

/** 开心：弯弯的笑眼 + 大微笑 */
const HAPPY_ART = (() => {
  const art = [...BASE];
  art[8] = '......oppsseesseessppoppPPpo';
  art[9] = '......oppsesseessesppoppPPpo';
  art[12] = '......oppsssmmmmsssppoppPo..';
  return art;
})();

/** 思考：眼睛向上看、小嘴、右手托腮 */
const THINKING_ART = (() => {
  const art = [...BASE];
  art[7] = '......oppsseesseessppottto..';
  art[8] = '......oppsseesseessppoppPPpo';
  art[9] = '......oppssssssssssppoppPPpo';
  art[12] = '......oppsssssmssssppoppPo..';
  art[14] = '.......opsssssosssopo.......';
  art[15] = '........ooSSSSSsssoo........';
  art[16] = '..........osssosssso........';
  art[26] = '.....ossswwwwllwwwwwwwo.....';
  art[27] = '.....ossswwwwllwwwwwwwo.....';
  return art;
})();

/** 自习：坐在书桌前低头写作业 */
const STUDY_ART = (() => {
  const deskRow = (mid) => `o${'D'.repeat(8)}${mid}${'D'.repeat(8)}o`;
  const panel = `o${'dddddD'.repeat(4)}ddo`;
  return [
    ...BASE.slice(0, 8),
    '......oppssssssssssppoppPPpo',
    BASE[9],
    '......oppsseesseessppopPPo..',
    BASE[11],
    BASE[12],
    ...BASE.slice(13, 24),
    `o${'D'.repeat(26)}o`,
    deskRow('cccccccccc'),
    deskRow('cwwwwwwwwc'),
    deskRow('cweewweewc'),
    deskRow('cwwwwwwwwc'),
    deskRow('cweewweewc'),
    deskRow('cccccccccc'),
    `o${'d'.repeat(26)}o`,
    panel,
    panel,
    panel,
    panel,
  ];
})();

/** 看书：坐在那里捧着一本打开的书 */
const READING_ART = (() => {
  const line = '.....cccccccccccccccccc.....';
  const page = '.....cwwwwwwwccwwwwwwwc.....';
  const text = '.....cweeweewccweeweewc.....';
  const pageHold = '..osscwwwwwwwccwwwwwwwcsso..';
  const holdText = '..osscweeweewccweeweewcsso..';
  return [
    ...BASE.slice(0, 8),
    '......oppssssssssssppoppPPpo',
    BASE[9],
    '......oppsseesseessppopPPo..',
    BASE[11],
    BASE[12],
    ...BASE.slice(13, 21),
    line,
    page,
    text,
    pageHold,
    holdText,
    page,
    text,
    page,
    line,
    ...BASE.slice(30),
  ];
})();

/** 睡觉：趴在书桌上睡着，头顶冒出 Zzz */
const SLEEPING_ART = (() => {
  const panel = `o${'dddddD'.repeat(4)}ddo`;
  const head = [...BASE.slice(0, 15)];
  head[9] = '......oppssssssssssppoppPPpo';
  if (head[9].length !== ROW) throw new Error('sleeping row width');
  return [
    ...Array(5).fill('.'.repeat(ROW)),
    ...head,
    `....o${'w'.repeat(18)}o....`,
    `....osss${'w'.repeat(12)}ssso....`,
    `....o${'w'.repeat(18)}o....`,
    `o${'D'.repeat(26)}o`,
    `o${'D'.repeat(26)}o`,
    `o${'D'.repeat(26)}o`,
    `o${'D'.repeat(26)}o`,
    `o${'d'.repeat(26)}o`,
    ...Array(8).fill(panel),
  ];
})();

const PORTRAIT_POSES = {
  standing: BASE,
  happy: HAPPY_ART,
  thinking: THINKING_ART,
  study: STUDY_ART,
  reading: READING_ART,
  sleeping: SLEEPING_ART,
};

const HEART_SVG = `<svg viewBox="0 0 7 6" shape-rendering="crispEdges" aria-hidden="true">
  <g fill="#e5484d">
    <rect x="1" y="0" width="2" height="1"/><rect x="4" y="0" width="2" height="1"/>
    <rect x="0" y="1" width="7" height="2"/>
    <rect x="1" y="3" width="5" height="1"/>
    <rect x="2" y="4" width="3" height="1"/>
    <rect x="3" y="5" width="1" height="1"/>
  </g>
  <rect x="1" y="1" width="1" height="1" fill="#ffd6d6"/>
</svg>`;

export const CHARACTER_WIDTH = 28;
export const CHARACTER_HEIGHT = BASE.length;

function buildSvg(art, pose) {
  const rects = [];
  for (let y = 0; y < art.length; y += 1) {
    const row = art[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.' || !PALETTE[ch]) {
        x += 1;
        continue;
      }
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) run += 1;
      rects.push(`<rect x="${x}" y="${y}" width="${run}" height="1" fill="${PALETTE[ch]}"/>`);
      x += run;
    }
  }
  if (pose === 'study') {
    rects.push(`
      <g class="pose-writing-hand">
        <rect x="14" y="27" width="1" height="1" fill="#1c2230"/>
        <rect x="15" y="26" width="1" height="1" fill="#e8c95a"/>
        <rect x="16" y="25" width="1" height="1" fill="#e8c95a"/>
        <rect x="17" y="24" width="1" height="1" fill="#e8c95a"/>
        <rect x="18" y="23" width="1" height="1" fill="#e8c95a"/>
        <rect x="19" y="22" width="1" height="1" fill="#c46a78"/>
        <rect x="14" y="25" width="3" height="2" fill="#f7d4b2"/>
        <rect x="14" y="25" width="1" height="1" fill="#d9a67e"/>
      </g>`);
  }
  return rects.join('');
}

const SVG_CACHE = Object.fromEntries(
  Object.entries(PORTRAIT_POSES).map(([pose, art]) => [pose, buildSvg(art, pose)]),
);

function effectsFor(pose) {
  if (pose === 'happy') {
    return `<div class="char-fx char-hearts" aria-hidden="true">
      <span class="pixel-heart h1">${HEART_SVG}</span>
      <span class="pixel-heart h2">${HEART_SVG}</span>
      <span class="pixel-heart h3">${HEART_SVG}</span>
      <span class="pixel-heart h4">${HEART_SVG}</span>
      <span class="pixel-heart h5">${HEART_SVG}</span>
    </div>`;
  }
  if (pose === 'thinking') {
    return `<div class="char-fx char-thoughts" aria-hidden="true"><i></i><i></i><i></i></div>`;
  }
  if (pose === 'sleeping') {
    return `<div class="char-fx char-zzz" aria-hidden="true"><span>Z</span><span>z</span><span>z</span></div>`;
  }
  return '';
}

export function characterSvg(pose = 'standing', className = '') {
  const key = PORTRAIT_POSES[pose] ? pose : 'standing';
  return `<svg class="pixel-character ${className}" viewBox="0 0 ${CHARACTER_WIDTH} ${CHARACTER_HEIGHT}" width="${CHARACTER_WIDTH}" height="${CHARACTER_HEIGHT}" shape-rendering="crispEdges" role="img" aria-label="穿白大褂、紫色马尾的像素女孩" xmlns="http://www.w3.org/2000/svg">${SVG_CACHE[key]}</svg>`;
}

/** 带表情/动作和特效的完整角色组件，传入 standing / happy / thinking / study / reading / sleeping */
export function characterWidget(pose = 'standing', className = '') {
  const key = PORTRAIT_POSES[pose] ? pose : 'standing';
  return `<div class="character-widget pose-${key} ${className}">${characterSvg(key)}${effectsFor(key)}</div>`;
}

// 开发期自检：所有姿态必须是 28 列、36 行
for (const [name, art] of Object.entries(PORTRAIT_POSES)) {
  if (art.length !== 36 || art.some((row) => row.length !== ROW)) {
    console.warn(`[character] 姿态 ${name} 像素尺寸不一致`);
  }
}
