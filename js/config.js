'use strict';

// ============================================================
// GAME CONFIGURATION
// ============================================================

const CONFIG = {
  CANVAS: { W: 800, H: 600 },

  MINER: {
    X: 400,
    Y: 58,
    HOOK_ORIGIN_X: 400,
    HOOK_ORIGIN_Y: 82,
  },

  HOOK: {
    SWING_SPEED: 1.25,       // biraz daha hızlı → daha zor nişan
    SWING_RANGE: 1.28,
    EXTEND_SPEED: 380,
    RETRACT_BASE_SPEED: 235, // daha yavaş çekim → ağır eserler daha zorlu
    MIN_RETRACT_SPEED: 32,
    MAX_LENGTH: 510,
  },

  GAME: {
    AREA_TOP: 148,
    AREA_BOTTOM: 575,
    AREA_LEFT: 55,
    AREA_RIGHT: 745,
  },

  TNT: {
    EXPLOSION_RADIUS: 88,
    FUSE_TIME: 2.0,
  },
};

// ── Noir renk paleti ──────────────────────────────────────────
const NOIR = {
  BLACK:   '#080808',
  DARK:    '#141414',
  MID:     '#2A2A2A',
  GRAY:    '#555555',
  WHITE:   '#F0F0EC',
  GOLD:    '#D4A017',
  GOLD_LT: '#F0C840',
  RED:     '#CC1100',
  AMBER:   '#FF8C00',
};

// ============================================================
// ITEM DEFINITIONS  — Müze Soygunu teması
// ============================================================

const ITEMS = {
  GOLD_SMALL: {
    type: 'GOLD_SMALL',
    label: 'Küçük Tablo',
    value: 100,
    weight: 2,
    radius: 22,
    shape: 'painting_sm',
  },
  GOLD_MEDIUM: {
    type: 'GOLD_MEDIUM',
    label: 'Orta Tablo',
    value: 300,
    weight: 5,
    radius: 36,
    shape: 'painting_md',
  },
  GOLD_LARGE: {
    type: 'GOLD_LARGE',
    label: 'Başyapıt',
    value: 800,
    weight: 12,
    radius: 55,
    shape: 'painting_lg',
  },
  DIAMOND: {
    type: 'DIAMOND',
    label: 'Taç Mücevheri',
    value: 600,
    weight: 1,
    radius: 27,
    shape: 'jewel',
  },
  ROCK_SMALL: {
    type: 'ROCK_SMALL',
    label: 'Güvenlik Kamerası',
    value: 5,
    weight: 6,
    radius: 28,
    shape: 'camera',
  },
  ROCK_LARGE: {
    type: 'ROCK_LARGE',
    label: 'Taş Büst',
    value: 10,
    weight: 15,
    radius: 47,
    shape: 'bust',
  },
  MYSTERY_BAG: {
    type: 'MYSTERY_BAG',
    label: 'Evrak Çantası',
    value: null,
    weight: 1,
    radius: 26,
    shape: 'briefcase',
  },
  RABBIT: {
    type: 'RABBIT',
    label: 'Kaçak Fare',
    value: 250,
    weight: 1,
    radius: 26,
    shape: 'rat',
    moving: true,
    moveSpeed: 65,
  },
  TNT: {
    type: 'TNT',
    label: 'Duman Bombası',
    value: 0,
    weight: 2,
    radius: 22,
    shape: 'smoke',
    usable: true,
  },
};

// ============================================================
// LEVEL CONFIGURATIONS
// ============================================================

const LEVELS = [
  {
    number: 1,
    goal: 750,
    timeLimit: 55,
    name: 'Giriş Katı',
    items: [
      { type: 'GOLD_SMALL',  count: 4 },
      { type: 'GOLD_MEDIUM', count: 2 },
      { type: 'ROCK_SMALL',  count: 4 },
      { type: 'MYSTERY_BAG', count: 1 },
    ],
  },
  {
    number: 2,
    goal: 1500,
    timeLimit: 55,
    name: 'Tablo Galerisi',
    items: [
      { type: 'GOLD_SMALL',  count: 3 },
      { type: 'GOLD_MEDIUM', count: 2 },
      { type: 'GOLD_LARGE',  count: 1 },
      { type: 'DIAMOND',     count: 1 },
      { type: 'ROCK_SMALL',  count: 4 },
      { type: 'ROCK_LARGE',  count: 2 },
      { type: 'MYSTERY_BAG', count: 1 },
    ],
  },
  {
    number: 3,
    goal: 2800,
    timeLimit: 52,
    name: 'Mücevher Odası',
    items: [
      { type: 'GOLD_SMALL',  count: 3 },
      { type: 'GOLD_MEDIUM', count: 3 },
      { type: 'GOLD_LARGE',  count: 1 },
      { type: 'DIAMOND',     count: 1 },
      { type: 'ROCK_SMALL',  count: 5 },
      { type: 'ROCK_LARGE',  count: 2 },
      { type: 'MYSTERY_BAG', count: 2 },
      { type: 'RABBIT',      count: 1 },
    ],
  },
  {
    number: 4,
    goal: 4500,
    timeLimit: 50,
    name: 'Heykel Salonu',
    items: [
      { type: 'GOLD_SMALL',  count: 2 },
      { type: 'GOLD_MEDIUM', count: 3 },
      { type: 'GOLD_LARGE',  count: 2 },
      { type: 'DIAMOND',     count: 2 },
      { type: 'ROCK_SMALL',  count: 5 },
      { type: 'ROCK_LARGE',  count: 3 },
      { type: 'MYSTERY_BAG', count: 2 },
      { type: 'RABBIT',      count: 2 },
      { type: 'TNT',         count: 1 },
    ],
  },
  {
    number: 5,
    goal: 7000,
    timeLimit: 48,
    name: 'Antika Deposu',
    items: [
      { type: 'GOLD_SMALL',  count: 2 },
      { type: 'GOLD_MEDIUM', count: 3 },
      { type: 'GOLD_LARGE',  count: 2 },
      { type: 'DIAMOND',     count: 2 },
      { type: 'ROCK_SMALL',  count: 6 },
      { type: 'ROCK_LARGE',  count: 3 },
      { type: 'MYSTERY_BAG', count: 3 },
      { type: 'RABBIT',      count: 2 },
      { type: 'TNT',         count: 2 },
    ],
  },
  {
    number: 6,
    goal: 10500,
    timeLimit: 45,
    name: 'Özel Koleksiyon',
    items: [
      { type: 'GOLD_SMALL',  count: 1 },
      { type: 'GOLD_MEDIUM', count: 2 },
      { type: 'GOLD_LARGE',  count: 3 },
      { type: 'DIAMOND',     count: 3 },
      { type: 'ROCK_SMALL',  count: 6 },
      { type: 'ROCK_LARGE',  count: 4 },
      { type: 'MYSTERY_BAG', count: 3 },
      { type: 'RABBIT',      count: 3 },
      { type: 'TNT',         count: 2 },
    ],
  },
  {
    number: 7,
    goal: 15000,
    timeLimit: 44,
    name: 'Son Büyük Soygun',
    items: [
      { type: 'GOLD_SMALL',  count: 1 },
      { type: 'GOLD_MEDIUM', count: 2 },
      { type: 'GOLD_LARGE',  count: 4 },
      { type: 'DIAMOND',     count: 4 },
      { type: 'ROCK_SMALL',  count: 6 },
      { type: 'ROCK_LARGE',  count: 5 },
      { type: 'MYSTERY_BAG', count: 4 },
      { type: 'RABBIT',      count: 3 },
      { type: 'TNT',         count: 3 },
    ],
  },
];

// ============================================================
// SHOP ITEMS  — "Kulis" teması
// ============================================================

const SHOP_ITEMS = [
  {
    id: 'strength',
    label: 'Halat Motoru',
    desc: 'Çekiş hızı 2× artar',
    price: 200,
    emoji: '⚙️',
    effect(game) { game.retractionMult *= 2; },
  },
  {
    id: 'tnt',
    label: 'Duman Bombası',
    desc: 'Yakın kameraları devre dışı bırakır',
    price: 150,
    emoji: '💨',
    effect(game) { game.inv.tnt++; },
  },
  {
    id: 'clover',
    label: 'İç Bilgi',
    desc: 'Çanta değeri 2× artar',
    price: 300,
    emoji: '🕵️',
    effect(game) { game.bagMult *= 2; },
  },
  {
    id: 'time',
    label: 'Güvenlik Açığı',
    desc: '+15 saniye',
    price: 250,
    emoji: '🔓',
    // Stored in inv.timeBonus so it survives _startLevel reset
    effect(game) { game.inv.timeBonus = (game.inv.timeBonus || 0) + 15; },
  },
  {
    id: 'laser',
    label: 'Lazer Atlatıcı',
    desc: 'Lazerleri 8s kapatır',
    price: 280,
    emoji: '🔦',
    effect(game) { game.inv.laserShield = true; },
  },
];
