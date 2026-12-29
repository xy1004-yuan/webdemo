// 代表“我”的角色：紫色马尾、白大褂的像素女孩。
// 用字符画定义 28x37 的像素网格，再转换成 SVG，保证任何尺寸下都是硬边像素。

const ART = [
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
};

export const CHARACTER_WIDTH = 28;
export const CHARACTER_HEIGHT = ART.length;

function buildSvg() {
  const rects = [];
  for (let y = 0; y < ART.length; y += 1) {
    const row = ART[y];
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
  return rects.join('');
}

const SVG_CONTENT = buildSvg();

export function characterSvg(className = '') {
  return `<svg class="pixel-character ${className}" viewBox="0 0 ${CHARACTER_WIDTH} ${CHARACTER_HEIGHT}" width="${CHARACTER_WIDTH}" height="${CHARACTER_HEIGHT}" shape-rendering="crispEdges" role="img" aria-label="穿白大褂、紫色马尾的像素女孩" xmlns="http://www.w3.org/2000/svg">${SVG_CONTENT}</svg>`;
}
