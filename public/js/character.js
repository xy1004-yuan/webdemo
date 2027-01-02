// 代表“我”的像素角色：支持姿势、表情，以及发型/服装/配饰的分层换装。
// 角色网格固定为 28 列 x 36 行；每一层都是字符画，'.' 表示透明。

import { DEFAULT_LOOK, sanitizeLook } from './shopCatalog.js';

const ROW = 28;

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
  q: '#4a347e',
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
  D: '#b07a4a',
  d: '#7a4f2e',
  c: '#3f7fa0',
  C: '#79b8d9',
  n: '#f7f7ec',
  k: '#23232f',
  g: '#8f959e',
  G: '#c4c9d0',
  R: '#d9534f',
  j: '#2f3e66',
  J: '#4f6599',
  v: '#4e8a53',
  V: '#8cc48f',
  y: '#f2d36b',
  x: '#f0a6b8',
  u: '#8a5a3c',
  U: '#b07a4a',
  f: '#e6c79c',
};

/* ======================= 基础姿势（默认发型 + 白大褂） ======================= */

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

/** 伤心：眼睛低垂、皱眉、挂着泪珠 */
const SAD_ART = (() => {
  const art = [...BASE];
  art[8] = '......oppssssssssssppoppPPpo';
  art[9] = '......oppsseesseessppoppPPpo';
  art[10] = '......oppssssssCsssppopPPo..';
  art[11] = '......opprsssssCssrppopPPo..';
  art[13] = '......oppsssmssmsssppo.ppo..';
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

/** 看书：捧着一本打开的书 */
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

/** 睡觉：趴在书桌上睡着 */
const SLEEPING_ART = (() => {
  const panel = `o${'dddddD'.repeat(4)}ddo`;
  const head = [...BASE.slice(0, 15)];
  head[9] = '......oppssssssssssppoppPPpo';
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

const POSE_ARTS = {
  standing: BASE,
  happy: HAPPY_ART,
  thinking: THINKING_ART,
  sad: SAD_ART,
  study: STUDY_ART,
  reading: READING_ART,
  sleeping: SLEEPING_ART,
};

/* ======================= 发型层（除默认高马尾外） ======================= */

const TOP_HAIR = [
  '..........oooooooo..........',
  '........oooooooooooo........',
  '......opppPPPPPPPPpppo......',
  '......opppPPPPPPPPpppo......',
  '......oppPPPPPPPPPPppo......',
  '......opppPPPPPPPPpppo......',
];

const TWINTAILS_HAIR = {
  0: TOP_HAIR[0],
  1: TOP_HAIR[1],
  2: TOP_HAIR[2],
  3: TOP_HAIR[3],
  4: TOP_HAIR[4],
  5: TOP_HAIR[5],
  6: '...tttoppssssssssssppottt...',
  7: '.oPpPo' + 'opp' + 'ssssssssss' + 'ppo' + 'opPpo.',
  8: '.oPpPo' + 'opp' + 'sseesseess' + 'ppo' + 'opPpo.',
  9: '.oPpPo' + 'opp' + 'sseesseess' + 'ppo' + 'opPpo.',
  10: '.oPpPo' + 'opp' + 'ssssssssss' + 'ppo' + 'opPpo.',
  11: '.oPpPo' + 'opp' + 'rssssssssr' + 'ppo' + 'opPpo.',
  12: '.oPpPo' + 'opp' + 'ssssmmssss' + 'ppo' + 'opPpo.',
  13: '.oPpPo' + 'opp' + 'ssssssssss' + 'ppo' + 'opPpo.',
  14: '.oPpPo' + '.'.repeat(16) + 'opPpo.',
  15: '.oPpPo' + '.'.repeat(16) + 'opPpo.',
  16: '.oPpPo' + '.'.repeat(16) + 'opPpo.',
  17: '.oPpPo' + '.'.repeat(16) + 'opPpo.',
  18: '.oPpPo' + '.'.repeat(16) + 'opPpo.',
  19: '.oPpPo' + '.'.repeat(16) + 'opPpo.',
  20: '..oPo.' + '.'.repeat(16) + '.oPo..',
  21: '...o..' + '.'.repeat(16) + '..o...',
};

const BOB_HAIR = {
  0: TOP_HAIR[0],
  1: TOP_HAIR[1],
  2: TOP_HAIR[2],
  3: TOP_HAIR[3],
  4: TOP_HAIR[4],
  5: TOP_HAIR[5],
  6: '......oppssssssssssppo......',
  7: '......opp' + 'ssppppppss' + 'ppo......',
  8: '......oppsseesseessppo......',
  9: '......oppsseesseessppo......',
  10: '......oppssssssssssppo......',
  11: '......opprssssssssrppo......',
  12: '......oppssssmmssssppo......',
  13: '....oppppssssssssssppppo....',
  14: '....oppppssssssssssppppo....',
  15: '.....opp............ppo.....',
  16: '......op............po......',
};

const LOWPONY_HAIR = {
  0: TOP_HAIR[0],
  1: TOP_HAIR[1],
  2: TOP_HAIR[2],
  3: TOP_HAIR[3],
  4: TOP_HAIR[4],
  5: TOP_HAIR[5],
  6: '......oppssssssssssppo......',
  7: '......oppssssssssssppo......',
  8: '......oppsseesseessppo......',
  9: '......oppsseesseessppo......',
  10: '......oppssssssssssppo......',
  11: '......opprssssssssrppo......',
  12: '......oppssssmmssssppo......',
  13: '......oppssssssssssttt......',
  14: '.'.repeat(21) + 'opPpo' + '..',
  15: '.'.repeat(22) + 'oPpo' + '..',
  16: '.'.repeat(22) + 'opPo' + '..',
  17: '.'.repeat(22) + 'oPpo' + '..',
  18: '.'.repeat(22) + 'opPo' + '..',
  19: '.'.repeat(22) + 'oPpo' + '..',
  20: '.'.repeat(22) + 'opPo' + '..',
  21: '.'.repeat(21) + 'oppo' + '...',
  22: '.'.repeat(21) + 'opo' + '....',
  23: '.'.repeat(22) + 'po' + '....',
};

const CURLY_HAIR = {
  0: TOP_HAIR[0],
  1: TOP_HAIR[1],
  2: TOP_HAIR[2],
  3: TOP_HAIR[3],
  4: TOP_HAIR[4],
  5: TOP_HAIR[5],
  6: '.....opppsssssssssspppo.....',
  7: '....oppppssssssssssppppo....',
  8: '....oppppsseesseessppppo....',
  9: '.....opppsseesseesspppo.....',
  10: '....oppppssssssssssppppo....',
  11: '....opppprssssssssrppppo....',
  12: '.....opppssssmmsssspppo.....',
  13: '.....opppsssssssssspppo.....',
  14: '..' + 'oPpPo' + '.'.repeat(14) + 'opPpo' + '..',
  15: '..' + 'opPpo' + '.'.repeat(14) + 'opPpo' + '..',
  16: '..' + 'oppPo' + '.'.repeat(14) + 'oPppo' + '..',
  17: '.' + 'opPpo' + '.'.repeat(16) + 'opPpo' + '.',
  18: '.' + 'oppPo' + '.'.repeat(16) + 'oPppo' + '.',
  19: '..' + 'opPpo' + '.'.repeat(14) + 'opPpo' + '..',
  20: '..' + 'oppPo' + '.'.repeat(14) + 'oPppo' + '..',
  21: '...' + 'oPpo' + '.'.repeat(14) + 'oPpo' + '...',
  22: '...' + 'oppo' + '.'.repeat(14) + 'oppo' + '...',
  23: '....' + 'opo' + '.'.repeat(14) + 'opo' + '....',
};

const LONGSTRAIGHT_HAIR = {
  0: TOP_HAIR[0],
  1: TOP_HAIR[1],
  2: TOP_HAIR[2],
  3: TOP_HAIR[3],
  4: TOP_HAIR[4],
  5: TOP_HAIR[5],
  6: '......oppssssssssssppo......',
  7: '......oppssssssssssppo......',
  8: '......oppsseesseessppo......',
  9: '......oppsseesseessppo......',
  10: '......oppssssssssssppo......',
  11: '......opprssssssssrppo......',
  12: '......oppssssmmssssppo......',
  13: '......oppssssssssssppo......',
  14: '....' + 'oPpp' + '.'.repeat(12) + 'ppPo' + '....',
  15: '...' + 'oPpp' + '.'.repeat(14) + 'ppPo' + '...',
  16: '...' + 'opPp' + '.'.repeat(14) + 'pPpo' + '...',
  17: '...' + 'oPpp' + '.'.repeat(14) + 'ppPo' + '...',
  18: '...' + 'opPp' + '.'.repeat(14) + 'pPpo' + '...',
  19: '...' + 'oPpp' + '.'.repeat(14) + 'ppPo' + '...',
  20: '...' + 'opPp' + '.'.repeat(14) + 'pPpo' + '...',
  21: '...' + 'oPpp' + '.'.repeat(14) + 'ppPo' + '...',
  22: '...' + 'opPp' + '.'.repeat(14) + 'pPpo' + '...',
  23: '...' + 'oPpp' + '.'.repeat(14) + 'ppPo' + '...',
  24: '...' + 'opPp' + '.'.repeat(14) + 'pPpo' + '...',
  25: '...' + 'oPpp' + '.'.repeat(14) + 'ppPo' + '...',
  26: '...' + 'opPp' + '.'.repeat(14) + 'pPpo' + '...',
  27: '...' + 'oPpp' + '.'.repeat(14) + 'ppPo' + '...',
  28: '....' + 'oPp' + '.'.repeat(14) + 'pPo' + '....',
};

const TEXTURED_HAIR = {
  0: TOP_HAIR[0],
  1: TOP_HAIR[1],
  2: TOP_HAIR[2],
  3: TOP_HAIR[3],
  4: TOP_HAIR[4],
  5: TOP_HAIR[5],
  6: '......oppppppppppppppo......',
  7: '......opp' + 'ppspsspspp' + 'ppo......',
  8: '......oppsseesseessppo......',
  9: '......oppsseesseessppo......',
  10: '......oppssssssssssppo......',
  11: '......opprssssssssrppo......',
  12: '......oppssssmmssssppo......',
  13: '......oppssssssssssppo......',
  14: '....opp' + '.'.repeat(14) + 'ppo....',
  15: '.....opp' + '.'.repeat(12) + 'ppo.....',
  16: '......o' + '.'.repeat(14) + 'o......',
};

const WOLFCUT_HAIR = {
  0: TOP_HAIR[0],
  1: TOP_HAIR[1],
  2: TOP_HAIR[2],
  3: TOP_HAIR[3],
  4: TOP_HAIR[4],
  5: TOP_HAIR[5],
  6: '......oppppppppppppppo......',
  7: '......opp' + 'ppsssssspp' + 'ppo......',
  8: '......oppsseesseessppo......',
  9: '......oppsseesseessppo......',
  10: '......oppssssssssssppo......',
  11: '......opprssssssssrppo......',
  12: '......oppssssmmssssppo......',
  13: '....oppppssssssssssppppo....',
  14: '....oppppssssssssssppppo....',
  15: '...opppp' + '.'.repeat(12) + 'ppppo...',
  16: '..oppppp' + '.'.repeat(12) + 'pppppo..',
  17: '..opppp' + '.'.repeat(14) + 'ppppo..',
  18: '..opppp' + '.'.repeat(14) + 'ppppo..',
  19: '..opppp' + '.'.repeat(14) + 'ppppo..',
  20: '..opppp' + '.'.repeat(14) + 'ppppo..',
  21: '...opp' + '.'.repeat(16) + 'ppo...',
  22: '...opp' + '.'.repeat(16) + 'ppo...',
  23: '...opp' + '.'.repeat(16) + 'ppo...',
  24: '.....op' + '.'.repeat(14) + 'po.....',
  25: '......o' + '.'.repeat(14) + 'o......',
};

const HAIR_LAYERS = {
  twintails: TWINTAILS_HAIR,
  bob: BOB_HAIR,
  lowpony: LOWPONY_HAIR,
  curly: CURLY_HAIR,
  longstraight: LONGSTRAIGHT_HAIR,
  texturedbangs: TEXTURED_HAIR,
  wolfcut: WOLFCUT_HAIR,
};

/* ======================= 服装层（除默认白大褂外） ======================= */

/** 水手服：白色上衣 + 海军领 + 红色领结 + 蓝色百褶裙 */
const SAILOR_OUTFIT = {
  17: '........owwwwwwwwwwo........',
  18: '.......ojwwwwwwwwwwjo.......',
  19: '......ojjwwwwllwwwwjjo......',
  20: '.....o' + 'wwwwwjjRRjjwwwww' + 'o.....',
  21: '.....o' + 'wwwwwjRRRRjwwwww' + 'o.....',
  22: '.....o' + 'wwwwwjRRRRjwwwww' + 'o.....',
  23: '.....o' + 'wwwwwjjRRjjwwwww' + 'o.....',
  24: '.....owwwwwwwwwwwwwwwwo.....',
  25: '.....owjjwwwwwwwwwwjjwo.....',
  26: '.....o' + 'sss' + 'wwwwwwwwww' + 'sss' + 'o.....',
  27: '.....o' + 'sss' + 'wwwwwwwwww' + 'sss' + 'o.....',
  28: '......owwwwwwwwwwwwwwo......',
  29: '.....ojjjjjjjjjjjjjjjjo.....',
  30: '.....ojJjjjJjjjJjjjJjjo.....',
  31: '.....ojJjjjJjjjJjjjJjjo.....',
  32: '....ojjjjjjjjjjjjjjjjjjo....',
  33: '........owwwwoowwwwo........',
  34: '.......ohhhhh..hhhhho.......',
  35: '.......ohhhhh..hhhhho.......',
};

/** 运动服：绿色拉链外套 + 白色条纹 + 绿色运动裤 + 白球鞋 */
const SPORTS_WEAR_OUTFIT = {
  17: '........ovvvvvvvvvvo........',
  18: '.......ovvvvvwwvvvvvo.......',
  19: '......ovvvvvvwwvvvvvvo......',
  20: '.....owvvvvvvwwvvvvvvwo.....',
  21: '.....owvvvvvvwwvvvvvvwo.....',
  22: '.....owvvvvvvwwvvvvvvwo.....',
  23: '.....owvvvvvvwwvvvvvvwo.....',
  24: '.....owvvvvvvwwvvvvvvwo.....',
  25: '.....o' + 'wwvvvvvwwvvvvvww' + 'o.....',
  26: '.....osssvvvvwwvvvvssso.....',
  27: '.....osssvvvvwwvvvvssso.....',
  28: '......ovvvvvvwwvvvvvvo......',
  29: '.......ovvvvvvvvvvvvo.......',
  30: '........owvvvoovvvwo........',
  31: '........owVvvoovVvwo........',
  32: '........owvvvoovvvwo........',
  33: '........owvvvoovvvwo........',
  34: '.......owwwww..wwwwwo.......',
  35: '.......oggggg..gggggo.......',
};

/** 休闲服：黄色连帽卫衣 + 牛仔裤 + 白球鞋 */
const CASUAL_OUTFIT = {
  17: '........oyyyyyyyyyyo........',
  18: '.......oyyyyyyyyyyyyo.......',
  19: '......oyyyyyffffyyyyyo......',
  20: '.....oyyyyyyywwyyyyyyyo.....',
  21: '.....oyyyyyyywwyyyyyyyo.....',
  22: '.....oyyyyyyywwyyyyyyyo.....',
  23: '.....oyyyyyyyyyyyyyyyyo.....',
  24: '.....oyyyyyyffffyyyyyyo.....',
  25: '.....oyyyyyyffffyyyyyyo.....',
  26: '.....o' + 'sssyyyyyyyyyysss' + 'o.....',
  27: '.....o' + 'sssyyyyyyyyyysss' + 'o.....',
  28: '......oyyyyyyyyyyyyyyo......',
  29: '.......obbbbbbbbbbbbo.......',
  30: '........obBbbobbBbbo........',
  31: '........obBbbobbBbbo........',
  32: '........obBbbobbBbbo........',
  33: '........obBbbobbBbbo........',
  34: '.......owwwww..wwwwwo.......',
  35: '.......oggggg..gggggo.......',
};

/** 三件套装：藏青西装外套 + 米色马甲 + 衬衫领带 + 灰色百褶裙 */
const THREEPIECE_OUTFIT = {
  17: '........ojjjjjjjjjjo........',
  18: '.......ojJjjwwwwjjJjo.......',
  19: '......ojjjwwwwwwwwjjjo......',
  20: '.....ojjjjwwwRRwwwjjjjo.....',
  21: '.....o' + 'jjjjfffRRfffjjjj' + 'o.....',
  22: '.....o' + 'jjjjfffRRfffjjjj' + 'o.....',
  23: '.....o' + 'jjjjfffRRfffjjjj' + 'o.....',
  24: '.....o' + 'jjjjfffRRfffjjjj' + 'o.....',
  25: '.....o' + 'jjjjfffRRfffjjjj' + 'o.....',
  26: '.....o' + 'sssjfffRRfffjsss' + 'o.....',
  27: '.....o' + 'sssjfffRRfffjsss' + 'o.....',
  28: '......ojjjjjjjjjjjjjjo......',
  29: '......oggggggggggggggo......',
  30: '.....o' + 'gGgg'.repeat(4) + 'o.....',
  31: '.....o' + 'gGgg'.repeat(4) + 'o.....',
  32: '....ojjjjjjjjjjjjjjjjjjo....',
  33: '........owwwwoowwwwo........',
  34: '.......ohhhhh..hhhhho.......',
  35: '.......ohhhhh..hhhhho.......',
};

const OUTFIT_LAYERS = {
  sailor: SAILOR_OUTFIT,
  sportswear: SPORTS_WEAR_OUTFIT,
  casual: CASUAL_OUTFIT,
  threepiece: THREEPIECE_OUTFIT,
};

/* ======================= 配饰层 ======================= */

const HAT_LAYERS = {
  beret: {
    0: '.............oo.............',
    1: '..........oooooooo..........',
    2: '........ooRRRRRRRRoo........',
    3: '.......oRRRxxRRRRRRRo.......',
    4: '......oRRRxxRRRRRRRRRo......',
    5: '......o' + 'R'.repeat(14) + 'o......',
    6: '.......ooRRRRRRRRRRoo.......',
  },
  baseballcap: {
    0: '..........oooooooo..........',
    1: '........oojjjjjjjjoo........',
    2: '.......o' + 'jjjJJJJJJjjj' + 'o.......',
    3: '.......o' + 'jjjJJJJJJjjj' + 'o.......',
    4: '......o' + 'jjjjjJJJJjjjjj' + 'o......',
    5: '......o' + 'j'.repeat(12) + 'JJJJJJ' + 'o..',
    6: '..................oooooooo..',
  },
  beanie: {
    0: '............owwo............',
    1: '..........oowwwwoo..........',
    2: '........ooyyyyyyyyoo........',
    3: '.......oyyyyyyyyyyyyo.......',
    4: '......oyyyyyyyyyyyyyyo......',
    5: '......ofwwwwwwwwwwwwfo......',
    6: '......owwwwwwwwwwwwwwo......',
  },
};

const GLASSES_LAYER = {
  7: '..........kkkkkkkk..........',
  8: '........kkk..kk..kkk........',
  9: '..........k..kk..k..........',
  10: '..........kkkkkkkk..........',
};

const HANDHELD_LAYERS = {
  flower: {
    13: '...oo..',
    14: '..oRRo.',
    15: '.oRxyRo',
    16: '..oRRo.',
    17: '...oo..',
    18: '....v..',
    19: '....v..',
    20: '....v..',
    21: '..vVv..',
    22: '...vv..',
    23: '....v..',
    24: '...vVv.',
    25: '....v..',
    26: '....v..',
    27: '....v..',
    28: '....v..',
  },
  gift: {
    20: '..y.y..',
    21: '..yyy..',
    22: '..ooo..',
    23: '.oRRRo.',
    24: '.oRyRo.',
    25: '.oRyRo.',
    26: '.oRyRo.',
    27: '.oRyRo.',
    28: '..ooo..',
  },
  pen: {
    16: '...oo..',
    17: '...RR..',
    18: '...yy..',
    19: '...yy..',
    20: '...yy..',
    21: '...yy..',
    22: '...yy..',
    23: '...yy..',
    24: '...yy..',
    25: '...yy..',
    26: '...yy..',
    27: '...yy..',
    28: '...oo..',
  },
  book: {
    21: '.ooo...',
    22: 'ocCco..',
    23: 'ocyco..',
    24: 'ocwco..',
    25: 'occco..',
    26: 'occco..',
    27: 'occco..',
    28: 'ooooo..',
  },
};

const SHOULDERBAG_LAYER = (() => {
  const rows = {};
  const put = (y, x, ch) => {
    if (y < 0 || y >= 36 || x < 0 || x >= ROW) return;
    if (!rows[y]) rows[y] = Array(ROW).fill('.');
    rows[y][x] = ch;
  };
  for (let y = 17; y <= 24; y += 1) {
    const x = Math.round(9 + ((20 - 9) * (y - 17)) / 7);
    put(y, x, 'u');
    put(y, x + 1, 'U');
  }
  const bagRows = {
    24: 'oUUUUo',
    25: 'oUUUUo',
    26: 'oUyyUo',
    27: 'ouuuuo',
    28: 'ouuuuo',
    29: 'ouuuuo',
    30: '.oooo.',
  };
  for (const [y, text] of Object.entries(bagRows)) {
    for (let i = 0; i < text.length; i += 1) put(Number(y), 20 + i, text[i]);
  }
  return Object.fromEntries(Object.entries(rows).map(([y, arr]) => [y, arr.join('')]));
})();

const BACKPACK_LAYER = (() => {
  const rows = {};
  const put = (y, x, ch) => {
    if (y < 0 || y >= 36 || x < 0 || x >= ROW) return;
    if (!rows[y]) rows[y] = Array(ROW).fill('.');
    rows[y][x] = ch;
  };
  for (let y = 17; y <= 25; y += 1) {
    put(y, 9, 'u');
    put(y, 10, 'U');
    put(y, 17, 'U');
    put(y, 18, 'u');
  }
  for (let y = 20; y <= 28; y += 1) {
    for (const [x, ch] of [
      [2, 'o'],
      [3, 'U'],
      [4, 'U'],
      [5, 'o'],
      [22, 'o'],
      [23, 'U'],
      [24, 'U'],
      [25, 'o'],
    ]) {
      put(y, x, ch);
    }
  }
  put(19, 3, 'o');
  put(19, 4, 'o');
  put(19, 23, 'o');
  put(19, 24, 'o');
  put(21, 4, 'y');
  put(21, 23, 'y');
  for (let x = 3; x <= 4; x += 1) {
    put(29, x, 'o');
    put(29, x + 20, 'o');
  }
  return Object.fromEntries(Object.entries(rows).map(([y, arr]) => [y, arr.join('')]));
})();

const BAG_LAYERS = {
  shoulderbag: SHOULDERBAG_LAYER,
  backpack: BACKPACK_LAYER,
};

/* ======================= 合成与渲染 ======================= */

function makeGrid(art) {
  return art.map((row) => row.split(''));
}

function stripHair(grid, headDy) {
  for (let y = headDy; y <= 5 + headDy; y += 1) {
    if (!grid[y]) continue;
    for (let x = 0; x < ROW; x += 1) grid[y][x] = '.';
  }
  for (let y = 6 + headDy; y <= 13 + headDy; y += 1) {
    if (!grid[y]) continue;
    for (let x = 6; x <= 8; x += 1) grid[y][x] = '.';
    for (let x = 19; x < ROW; x += 1) grid[y][x] = '.';
  }
}

function applyLayer(grid, rows, { dy = 0, clip = null } = {}) {
  if (!rows) return;
  for (const [yKey, line] of Object.entries(rows)) {
    const y = Number(yKey) + dy;
    if (y < 0 || y >= grid.length) continue;
    if (clip && !clip(y)) continue;
    for (let x = 0; x < line.length && x < ROW; x += 1) {
      const ch = line[x];
      if (ch === '.' || !PALETTE[ch]) continue;
      grid[y][x] = ch;
    }
  }
}

function poseConfig(pose) {
  if (pose === 'sleeping') {
    return {
      headDy: 5,
      outfitDy: 3,
      outfitClip: (y) => y >= 20 && y <= 22,
      hairDy: 5,
      hairClip: (y) => y <= 22,
      hatDy: 5,
      glassesDy: 5,
      eyeOffset: 0,
      specialAccessories: false,
    };
  }
  if (pose === 'study') {
    return {
      headDy: 0,
      outfitDy: 0,
      outfitClip: (y) => y >= 17 && y <= 23,
      hairDy: 0,
      hairClip: (y) => y <= 23,
      hatDy: 0,
      glassesDy: 0,
      eyeOffset: 1,
      specialAccessories: false,
    };
  }
  if (pose === 'reading') {
    return {
      headDy: 0,
      outfitDy: 0,
      outfitClip: (y) => (y >= 17 && y <= 20) || (y >= 30 && y <= 35),
      hairDy: 0,
      hairClip: null,
      hatDy: 0,
      glassesDy: 0,
      eyeOffset: 1,
      specialAccessories: false,
    };
  }
  return {
    headDy: 0,
    outfitDy: 0,
    outfitClip: (y) => y >= 17 && y <= 35,
    hairDy: 0,
    hairClip: null,
    hatDy: 0,
    glassesDy: 0,
    eyeOffset: pose === 'thinking' ? -1 : 0,
    specialAccessories: true,
  };
}

function composeArt(pose, look) {
  const key = POSE_ARTS[pose] ? pose : 'standing';
  const safeLook = sanitizeLook(look);
  const base = POSE_ARTS[key];
  const cfg = poseConfig(key);
  const grid = makeGrid(base);

  if (safeLook.hair !== 'ponytail') {
    stripHair(grid, cfg.headDy);
    applyLayer(grid, HAIR_LAYERS[safeLook.hair], { dy: cfg.hairDy, clip: cfg.hairClip });
  }
  applyLayer(grid, OUTFIT_LAYERS[safeLook.outfit], { dy: cfg.outfitDy, clip: cfg.outfitClip });

  if (safeLook.hat) applyLayer(grid, HAT_LAYERS[safeLook.hat], { dy: cfg.hatDy });
  if (safeLook.glasses) applyLayer(grid, GLASSES_LAYER, { dy: cfg.glassesDy + cfg.eyeOffset });
  if (safeLook.bag && cfg.specialAccessories) applyLayer(grid, BAG_LAYERS[safeLook.bag]);
  if (safeLook.handheld && cfg.specialAccessories) applyLayer(grid, HANDHELD_LAYERS[safeLook.handheld]);

  return grid.map((row) => row.join(''));
}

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

const STAR_SVG = `<svg viewBox="0 0 5 5" shape-rendering="crispEdges" aria-hidden="true">
  <g fill="#f5d547">
    <rect x="2" y="0" width="1" height="1"/>
    <rect x="1" y="1" width="3" height="1"/>
    <rect x="0" y="2" width="5" height="1"/>
    <rect x="1" y="3" width="3" height="1"/>
    <rect x="2" y="4" width="1" height="1"/>
  </g>
  <rect x="2" y="2" width="1" height="1" fill="#fff6c2"/>
</svg>`;

const CLOUD_SVG = `<svg viewBox="0 0 11 6" shape-rendering="crispEdges" aria-hidden="true">
  <g fill="#9aa0a6">
    <rect x="3" y="0" width="4" height="1"/>
    <rect x="2" y="1" width="7" height="1"/>
    <rect x="1" y="2" width="9" height="2"/>
    <rect x="0" y="3" width="11" height="1"/>
  </g>
</svg>`;

function effectsFor(pose) {
  if (pose === 'happy') {
    return `
      <div class="char-fx char-stars" aria-hidden="true">
        <span class="pixel-star s1">${STAR_SVG}</span>
        <span class="pixel-star s2">${STAR_SVG}</span>
        <span class="pixel-star s3">${STAR_SVG}</span>
        <span class="pixel-star s4">${STAR_SVG}</span>
        <span class="pixel-star s5">${STAR_SVG}</span>
      </div>
      <div class="char-fx char-hearts" aria-hidden="true">
        <span class="pixel-heart h1">${HEART_SVG}</span>
        <span class="pixel-heart h2">${HEART_SVG}</span>
        <span class="pixel-heart h3">${HEART_SVG}</span>
        <span class="pixel-heart h4">${HEART_SVG}</span>
        <span class="pixel-heart h5">${HEART_SVG}</span>
      </div>`;
  }
  if (pose === 'thinking') {
    return '<div class="char-fx char-thoughts" aria-hidden="true"><i></i><i></i><i></i></div>';
  }
  if (pose === 'sleeping') {
    return '<div class="char-fx char-zzz" aria-hidden="true"><span>Z</span><span>z</span><span>z</span></div>';
  }
  if (pose === 'sad') {
    return `<div class="char-fx char-rain" aria-hidden="true">
      <span class="rain-cloud">${CLOUD_SVG}</span>
      <i class="drop d1"></i><i class="drop d2"></i><i class="drop d3"></i>
    </div>`;
  }
  return '';
}

const svgCache = new Map();

function buildRects(art, pose) {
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

export const CHARACTER_WIDTH = 28;
export const CHARACTER_HEIGHT = 36;

export function characterSvg(pose = 'standing', look = null, className = '') {
  const key = POSE_ARTS[pose] ? pose : 'standing';
  const safeLook = sanitizeLook(look || DEFAULT_LOOK);
  const cacheKey = `${key}|${safeLook.hair}|${safeLook.outfit}|${safeLook.hat || ''}|${safeLook.glasses || ''}|${safeLook.handheld || ''}|${safeLook.bag || ''}`;
  let content = svgCache.get(cacheKey);
  if (!content) {
    content = buildRects(composeArt(key, safeLook), key);
    svgCache.set(cacheKey, content);
  }
  return `<svg class="pixel-character ${className}" viewBox="0 0 ${CHARACTER_WIDTH} ${CHARACTER_HEIGHT}" width="${CHARACTER_WIDTH}" height="${CHARACTER_HEIGHT}" shape-rendering="crispEdges" role="img" aria-label="像素女孩" xmlns="http://www.w3.org/2000/svg">${content}</svg>`;
}

/** 带动作、表情和特效的完整角色组件 */
export function characterWidget(pose = 'standing', look = null, className = '') {
  const key = POSE_ARTS[pose] ? pose : 'standing';
  return `<div class="character-widget pose-${key} ${className}">${characterSvg(key, look)}${effectsFor(key)}</div>`;
}

// 开发自检：基础姿势与各层必须是 28 列
for (const [name, art] of Object.entries(POSE_ARTS)) {
  if (art.length !== 36 || art.some((row) => row.length !== ROW)) {
    console.warn(`[character] POSE_ARTS.${name} 像素尺寸不一致`);
  }
}
for (const [groupName, group] of [
  ['HAIR_LAYERS', HAIR_LAYERS],
  ['OUTFIT_LAYERS', OUTFIT_LAYERS],
  ['HAT_LAYERS', HAT_LAYERS],
  ['GLASSES_LAYER', { glasses: GLASSES_LAYER }],
]) {
  for (const [name, art] of Object.entries(group)) {
    for (const [y, line] of Object.entries(art)) {
      if (line.length !== ROW) console.warn(`[character] ${groupName}.${name}[${y}] 宽度 ${line.length}`);
    }
  }
}
