export const GAME_W = 800;
export const GAME_H = 540;
export const ROOM_PREFIX = 'otsukai-panic-3d-v1-';

export const DEFAULT_RANKING_GAS_URL = 'https://script.google.com/macros/s/AKfycbzwt81nKDqpzwE8l_E6N0aok0w0Ah40n1zC57Gen1RQT8Cn9DPNniL_N3O4y8bq3SZt/exec';
export const RANKING_SECRET_KEY = 'otsukai_mofu_2026_secret';
export const RANKING_STORAGE_KEY = 'otsukai_panic_stage_rankings_v1';

export const PEER_CONFIG = {
  debug: 1,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' }
    ]
  }
};

export const ITEM_DEFS = {
  milk:       { name: 'ぎゅうにゅう', emoji: '🥛', color: '#38bdf8', speedMult: 0.84 },
  onion:      { name: 'たまねぎ',     emoji: '🧅', color: '#fbbf24', speedMult: 0.84 },
  snack:      { name: 'おかし',       emoji: '🍪', color: '#f472b6', speedMult: 0.86 },
  apple:      { name: 'りんご',       emoji: '🍎', color: '#ef4444', speedMult: 0.84 },
  bread:      { name: 'しょくぱん',   emoji: '🍞', color: '#d97706', speedMult: 0.86 },
  fish:       { name: 'おさかな',     emoji: '🐟', color: '#0ea5e9', speedMult: 0.82 },
  cake:       { name: 'ケーキ',       emoji: '🍰', color: '#ec4899', speedMult: 0.80 },
  watermelon: { name: 'スイカ',       emoji: '🍉', color: '#16a34a', heavy: true, speedMult: 0.44, throwMult: 0.52 },
  pumpkin:    { name: 'かぼちゃ',     emoji: '🎃', color: '#ea580c', heavy: true, speedMult: 0.48, throwMult: 0.55 },
  bigjuice:   { name: '特大ジュース', emoji: '🍾', color: '#0284c7', heavy: true, speedMult: 0.52, throwMult: 0.60 },
  strawberry: { name: 'いちご',       emoji: '🍓', color: '#e11d48', speedMult: 0.86 },
  bag:        { name: 'お買い物袋',   emoji: '🛍️', color: '#10b981', speedMult: 0.74 }
};

export const CHAR_CONFIGS = [
  {
    id: 0,
    type: 'chokon',
    name: 'ちょこん',
    role: 'おさいふ名人',
    desc: '納品で+30点＆+6秒のタイム獲得！',
    speed: 195,
    throwPower: 260,
    bagSpeed: 1.0,
    maxCarry: 1,
    canUseChibiGap: false,
    radius: 15,
    drawScale: 0.88,
    startX: 335,
    startY: 145
  },
  {
    id: 1,
    type: 'torakun',
    name: 'とらくん',
    role: 'ガオーッ！威嚇＆怪力',
    desc: 'Qキーで店員をびっくり足止め(CT10秒)＋重たい品も軽々！',
    speed: 235,
    throwPower: 280,
    bagSpeed: 1.0,
    maxCarry: 1,
    heavyResist: true,
    canUseChibiGap: false,
    radius: 15,
    drawScale: 0.88,
    startX: 385,
    startY: 145
  },
  {
    id: 2,
    type: 'chip',
    name: 'ちっぷ',
    role: 'おトク鼻＆すり抜け',
    desc: 'メモの品が光って見える＋レジ+10点＆加速！',
    speed: 205,
    throwPower: 240,
    bagSpeed: 1.15,
    maxCarry: 1,
    canUseChibiGap: true,
    radius: 13.5,
    drawScale: 0.81,
    startX: 435,
    startY: 145
  },
  {
    id: 3,
    type: 'okoge',
    name: 'おこげ',
    role: 'ステルス忍者',
    desc: '店員にバレにくい＆棚くぐり高速',
    speed: 210,
    throwPower: 250,
    bagSpeed: 1.05,
    maxCarry: 1,
    alertMult: 0.45,
    tunnelSlowMult: 1.0,
    canUseChibiGap: true,
    radius: 13.5,
    drawScale: 0.83,
    startX: 335,
    startY: 185
  },
  {
    id: 4,
    type: 'koro',
    name: 'ころん',
    role: '俊足レスキュー',
    desc: '最速ダッシュ＆仲間救出で+30点＆+3秒！',
    speed: 288,
    throwPower: 245,
    bagSpeed: 1.05,
    maxCarry: 1,
    canUseChibiGap: true,
    radius: 13.5,
    drawScale: 0.81,
    startX: 385,
    startY: 185
  },
  {
    id: 5,
    type: 'miton',
    name: 'みとん',
    role: '2個持ちパワー',
    desc: '商品を2個同時持ち＆爆速袋詰め！',
    speed: 185,
    throwPower: 315,
    bagSpeed: 1.7,
    maxCarry: 2,
    canUseChibiGap: false,
    radius: 15,
    drawScale: 1.08,
    startX: 440,
    startY: 185
  }
];

export const STAGE_CONFIGS = [
  {
    stage: 1,
    title: 'はじめてのおつかい',
    quota: 2,
    timeLimit: 90,
    items: ['milk', 'onion', 'snack'],
    minOrderItems: 2,
    maxOrderItems: 3,
    clerkCount: 2,
    clerkSpeedMult: 1.0,
    newItemLabels: []
  },
  {
    stage: 2,
    title: 'ごちそうパーティー！',
    quota: 3,
    timeLimit: 100,
    items: ['milk', 'onion', 'snack', 'apple', 'bread'],
    minOrderItems: 3,
    maxOrderItems: 4,
    clerkCount: 2,
    clerkSpeedMult: 1.18,
    newItemLabels: ['🍎りんご', '🍞しょくぱん']
  },
  {
    stage: 3,
    title: '大忙し特売セール！',
    quota: 4,
    timeLimit: 110,
    items: ['milk', 'onion', 'snack', 'apple', 'bread', 'fish', 'cake'],
    minOrderItems: 3,
    maxOrderItems: 5,
    clerkCount: 3,
    clerkSpeedMult: 1.26,
    newItemLabels: ['🐟おさかな', '🍰ケーキ']
  },
  {
    stage: 4,
    title: 'ぴかぴか床の大掃除！',
    quota: 5,
    timeLimit: 120,
    items: ['watermelon', 'pumpkin', 'bigjuice', 'strawberry', 'milk', 'bread', 'cake'],
    minOrderItems: 3,
    maxOrderItems: 5,
    clerkCount: 2,
    clerkSpeedMult: 1.22,
    slipperyFloor: true,
    newItemLabels: ['🍉スイカ(重)', '🎃かぼちゃ(重)', '🍾特大ジュース(重)', '🍓いちご']
  },
  {
    stage: 5,
    title: '暴走カート＆大混雑セール！',
    quota: 5,
    timeLimit: 125,
    items: ['milk', 'onion', 'snack', 'apple', 'bread', 'fish', 'cake', 'strawberry'],
    minOrderItems: 3,
    maxOrderItems: 5,
    clerkCount: 3,
    clerkSpeedMult: 1.24,
    runawayCarts: true,
    newItemLabels: ['🛒暴走ショッピングカート(注意！)']
  },
  {
    stage: 6,
    title: '閉店まぎわの停電ナイト！',
    quota: 6,
    timeLimit: 135,
    items: ['milk', 'onion', 'snack', 'apple', 'bread', 'fish', 'cake', 'watermelon', 'strawberry'],
    minOrderItems: 4,
    maxOrderItems: 5,
    clerkCount: 3,
    clerkSpeedMult: 1.25,
    nightBlackout: true,
    newItemLabels: ['🌙停電ナイト＆懐中電灯ビーム！']
  }
];

export const STATIONS = [
  { id: 'mama_goal',   kind: 'mama_goal',   x: 345, y: 74,  w: 110, h: 42, solid: false, minStage: 1 },
  { id: 'shelf_milk',  kind: 'dispenser',   itemType: 'milk',  label: 'ぎゅうにゅう棚', maxStock: 3, x: 46,  y: 112, w: 102, h: 48, solid: true, minStage: 1 },
  { id: 'shelf_onion', kind: 'dispenser',   itemType: 'onion', label: 'たまねぎワゴン', maxStock: 3, x: 652, y: 112, w: 102, h: 48, solid: true, minStage: 1, maxStage: 3 },
  { id: 'shelf_onion_late', kind: 'dispenser', itemType: 'onion', label: 'たまねぎワゴン', maxStock: 3, x: 652, y: 112, w: 102, h: 48, solid: true, minStage: 5 },
  { id: 'shelf_snack', kind: 'dispenser',   itemType: 'snack', label: 'おかし棚',       maxStock: 3, x: 46,  y: 268, w: 102, h: 48, solid: true, minStage: 1, maxStage: 3 },
  { id: 'shelf_snack_late', kind: 'dispenser', itemType: 'snack', label: 'おかし棚',       maxStock: 3, x: 46,  y: 268, w: 102, h: 48, solid: true, minStage: 5 },

  { id: 'shelf_apple', kind: 'dispenser',   itemType: 'apple', label: 'りんごワゴン',   maxStock: 3, x: 196, y: 112, w: 102, h: 48, solid: true, minStage: 2, maxStage: 3 },
  { id: 'shelf_apple_late', kind: 'dispenser', itemType: 'apple', label: 'りんごワゴン',   maxStock: 3, x: 196, y: 112, w: 102, h: 48, solid: true, minStage: 5 },
  { id: 'shelf_bread', kind: 'dispenser',   itemType: 'bread', label: 'ベーカリー棚',   maxStock: 3, x: 502, y: 112, w: 102, h: 48, solid: true, minStage: 2 },

  { id: 'shelf_fish',  kind: 'dispenser',   itemType: 'fish',  label: 'おさかな冷蔵',   maxStock: 3, x: 46,  y: 346, w: 102, h: 48, solid: true, minStage: 3, maxStage: 3 },
  { id: 'shelf_fish_s5', kind: 'dispenser', itemType: 'fish',  label: 'おさかな冷蔵',   maxStock: 3, x: 46,  y: 346, w: 102, h: 48, solid: true, minStage: 5, maxStage: 5 },
  { id: 'shelf_cake',  kind: 'dispenser',   itemType: 'cake',  label: 'ケーキショーケース', maxStock: 3, x: 230, y: 446, w: 112, h: 52, solid: true, minStage: 3 },

  { id: 'shelf_watermelon', kind: 'dispenser', itemType: 'watermelon', label: '🍉スイカ山盛り', maxStock: 3, x: 652, y: 112, w: 102, h: 48, solid: true, minStage: 4, maxStage: 4 },
  { id: 'shelf_pumpkin',    kind: 'dispenser', itemType: 'pumpkin',    label: '🎃かぼちゃ畑',   maxStock: 3, x: 196, y: 112, w: 102, h: 48, solid: true, minStage: 4, maxStage: 4 },
  { id: 'shelf_bigjuice',   kind: 'dispenser', itemType: 'bigjuice',   label: '🍾特大ボトル棚', maxStock: 3, x: 46,  y: 268, w: 102, h: 48, solid: true, minStage: 4, maxStage: 4 },
  { id: 'shelf_strawberry', kind: 'dispenser', itemType: 'strawberry', label: '🍓いちごパック', maxStock: 3, x: 46,  y: 346, w: 102, h: 48, solid: true, minStage: 4, maxStage: 4 },

  { id: 'shelf_strawberry_late', kind: 'dispenser', itemType: 'strawberry', label: '🍓いちごワゴン', maxStock: 3, x: 356, y: 446, w: 102, h: 52, solid: true, minStage: 5 },

  { id: 'shelf_watermelon_s6', kind: 'dispenser', itemType: 'watermelon', label: '🍉特売スイカ', maxStock: 3, x: 230, y: 346, w: 102, h: 48, solid: true, minStage: 6 },
  { id: 'shelf_fish_s6',       kind: 'dispenser', itemType: 'fish',       label: '🐟おさかな冷蔵', maxStock: 3, x: 46,  y: 346, w: 102, h: 48, solid: true, minStage: 6 },

  { id: 'cnt_left',    kind: 'counter',     capacity: 1, x: 185, y: 274, w: 66,  h: 38, solid: true, minStage: 1 },
  { id: 'cnt_mid',     kind: 'counter',     capacity: 2, x: 345, y: 274, w: 110, h: 38, solid: true, minStage: 1 },
  { id: 'cnt_right',   kind: 'counter',     capacity: 3, x: 513, y: 274, w: 158, h: 38, solid: true, minStage: 1 },

  { id: 'lost_center', kind: 'lost_center', x: 46,  y: 416, w: 118, h: 86, solid: true, minStage: 1 },

  { id: 'register',    kind: 'register',    x: 472, y: 444, w: 132, h: 56, solid: true, minStage: 1 },
  { id: 'bagging',     kind: 'bagging',     x: 620, y: 444, w: 132, h: 56, solid: true, minStage: 1 }
];

export const TUNNELS = [
  { id: 'tunnel_top_left',  kind: 'tasting_tent', x: 148, y: 112, w: 48, h: 48 },
  { id: 'tunnel_top_right', kind: 'gift_booth',   x: 604, y: 112, w: 48, h: 48 },
  { id: 'tunnel_left',      kind: 'rack',         x: 251, y: 274, w: 94, h: 38 },
  { id: 'tunnel_right',     kind: 'rack',         x: 671, y: 274, w: 99, h: 38 }
];

export const CHIBI_GAP = { x: 455, y: 276, w: 58, h: 36 };

export const CLERKS_CONFIG = [
  {
    id: 0,
    apronColor: '#38bdf8',
    hairColor: '#4a3525',
    speed: 78,
    viewDist: 155,
    viewAngle: Math.PI / 4,
    waypoints: [
      { x: 75, y: 185 },
      { x: 725, y: 185 },
      { x: 725, y: 232 },
      { x: 75, y: 232 }
    ]
  },
  {
    id: 1,
    apronColor: '#fb923c',
    hairColor: '#2d2420',
    speed: 74,
    viewDist: 155,
    viewAngle: Math.PI / 4,
    waypoints: [
      { x: 600, y: 342 },
      { x: 365, y: 342 },
      { x: 365, y: 416 },
      { x: 600, y: 416 }
    ]
  },
  {
    id: 2,
    apronColor: '#a855f7',
    hairColor: '#5c3a24',
    speed: 82,
    viewDist: 148,
    viewAngle: Math.PI / 4,
    waypoints: [
      { x: 166.5, y: 205 },
      { x: 560, y: 205 },
      { x: 560, y: 236 },
      { x: 166.5, y: 236 },
      { x: 166.5, y: 342 },
      { x: 188, y: 342 },
      { x: 188, y: 416 },
      { x: 545, y: 416 },
      { x: 545, y: 342 },
      { x: 365, y: 342 },
      { x: 365, y: 416 },
      { x: 188, y: 416 },
      { x: 188, y: 342 },
      { x: 166.5, y: 342 }
    ]
  }
];