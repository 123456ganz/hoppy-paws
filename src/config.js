// ============================================================================
// config.js — animals, themes and stage recipes for HOPPY PAWS: Coin Adventure
// ============================================================================
export const ANIMALS = [
  { id: 'mochi', name: 'Mochi', species: 'cat', price: 0, perk: 'speed',
    colors: { body: 0xffb35c, belly: 0xfff3df, accent: 0xe8862c, inner: 0xff9fb0, nose: 0xff7f96, feet: 0xfff3df },
    stats: { speed: 1.10 } },
  { id: 'bubu', name: 'Bubu', species: 'bunny', price: 0, perk: 'jump',
    colors: { body: 0xf7f3ff, belly: 0xffffff, accent: 0xe6dcff, inner: 0xffb3c9, nose: 0xff8fae, feet: 0xffffff },
    stats: { jump: 1.15 } },
  { id: 'kuma', name: 'Kuma', species: 'bear', price: 300, perk: 'heart',
    colors: { body: 0xb67b4e, belly: 0xf6d6a2, accent: 0x8d5a35, inner: 0xf6d6a2, nose: 0x3a2622, feet: 0x9a6640 },
    stats: { hearts: 1 } },
  { id: 'kero', name: 'Kero', species: 'frog', price: 500, perk: 'pad',
    colors: { body: 0x7fd957, belly: 0xf7f7b5, accent: 0x5cb83d, inner: 0xff9fb0, nose: 0x3a5a2a, feet: 0x6cc84a },
    stats: { pad: 1.25 } },
  { id: 'koko', name: 'Koko', species: 'puppy', price: 700, perk: 'magnet',
    colors: { body: 0xfbe6c4, belly: 0xffffff, accent: 0x9a6640, inner: 0x7a4c2e, nose: 0x3a2622, feet: 0xffffff },
    stats: { magnet: 2.0 } },
  { id: 'pao', name: 'Pao', species: 'panda', price: 900, perk: 'coins',
    colors: { body: 0xffffff, belly: 0xffffff, accent: 0x2f2d3a, inner: 0x4a4656, nose: 0x2f2d3a, feet: 0x2f2d3a },
    stats: { coins: 1.2 } },
  { id: 'foxy', name: 'Foxy', species: 'fox', price: 1200, perk: 'dash',
    colors: { body: 0xff8a3d, belly: 0xffffff, accent: 0x5a3a2c, inner: 0xffe0d0, nose: 0x2f2226, feet: 0x5a3a2c },
    stats: { dash: 0.5 } },
];

export const THEMES = {
  meadow: {
    skyTop: 0x4fb8ff, skyBot: 0xdff6ff, fog: 0xcdeeff, sun: 0xfff3b0,
    top: 0x7ed957, rim: 0x5cb83d, dirt: 0xc58b55, dirt2: 0x9c6a3e,
    block: 0xe0a35e, mover: 0xffffff, crumble: 0xe5a95c, chip: 0x6b3f22,
    pad: 'mushroom', padCap: 0xff4f5e, padSpots: 0xffffff, critter: 'hedgehog',
    decor: ['tree', 'tree', 'flower', 'flower', 'flower', 'bush', 'windmill'], water: null,
    music: { root: 60, tempo: 112 },
  },
  sky: {
    skyTop: 0xa98bff, skyBot: 0xffd9f1, fog: 0xffe3f4, sun: 0xfff6d6,
    top: 0xfff0f8, rim: 0xffc3e1, dirt: 0xbff2e2, dirt2: 0x9fe3d1,
    block: 0xf6c27a, mover: 0xffd6ec, crumble: 0xf2c078, chip: 0xd88a3c,
    pad: 'jelly', padCap: 0x7ee0ff, padSpots: 0xffffff, critter: 'slime',
    decor: ['lollipop', 'lollipop', 'candy', 'cloudpuff', 'lollipop'], water: null,
    music: { root: 65, tempo: 118 },
  },
  beach: {
    skyTop: 0x2fb2ff, skyBot: 0xc7f3ff, fog: 0xbdefff, sun: 0xfff0a0,
    top: 0xffe2a0, rim: 0xf3cd7f, dirt: 0xe9bd76, dirt2: 0xcf9d55,
    block: 0xd99a5b, mover: 0xff6b6b, crumble: 0xf0cf8c, chip: 0xc79b55,
    pad: 'ball', padCap: 0xff5a5a, padSpots: 0xffffff, critter: 'crab',
    decor: ['palm', 'palm', 'umbrella', 'shell', 'palm', 'tiki'], water: 0x2fd6d0,
    music: { root: 62, tempo: 116 },
  },
  snow: {
    skyTop: 0x6f7dff, skyBot: 0xe4ecff, fog: 0xdfe8ff, sun: 0xfff8e0,
    top: 0xffffff, rim: 0xdfeaff, dirt: 0xa9d8ff, dirt2: 0x86bff0,
    block: 0xc6e6ff, mover: 0xe8f6ff, crumble: 0xbfe6ff, chip: 0x8cc8f0,
    pad: 'snowshroom', padCap: 0x6aa8ff, padSpots: 0xffffff, critter: 'snowball',
    decor: ['pine', 'pine', 'cane', 'snowman', 'pine'], water: null, aurora: true,
    music: { root: 57, tempo: 108 },
  },
};

// Each stage is a list of chunks. Chunks are built by world.js into islands, coins, critters...
// "star" marks the chunk that hides one of the 3 giant rainbow stars.
export const STAGES = [
  { id: 'meadow', theme: 'meadow', seed: 11, par: 95,
    chunks: ['start', 'hops3', 'coinpark', 'mushroom*', 'checkpoint', 'critters2', 'movers2', 'secret*', 'hops3', 'checkpoint', 'boost', 'crumble3', 'stairs*', 'goal'] },
  { id: 'sky', theme: 'sky', seed: 23, par: 110,
    chunks: ['start', 'movers2', 'hops3', 'spinner', 'checkpoint', 'mushroom*', 'crumble4', 'critters2', 'checkpoint', 'movers3', 'spinner*', 'hops3', 'secret*', 'goal'] },
  { id: 'beach', theme: 'beach', seed: 37, par: 115,
    chunks: ['start', 'hops3', 'critters3', 'mushroom*', 'checkpoint', 'movers3', 'boost', 'secret*', 'checkpoint', 'crumble4', 'spinner', 'critters2', 'stairs*', 'goal'] },
  { id: 'snow', theme: 'snow', seed: 41, par: 125,
    chunks: ['start', 'hops4', 'spinner', 'mushroom*', 'checkpoint', 'crumble4', 'critters3', 'movers3', 'checkpoint', 'secret*', 'boost', 'spinner', 'hops3', 'stairs*', 'goal'] },
];
export const REMIX_POOL = ['hops3', 'hops4', 'movers2', 'movers3', 'spinner', 'crumble3', 'crumble4', 'critters2', 'critters3', 'boost', 'coinpark'];

export const PRICES = ANIMALS.map((a) => a.price);
export const AD_IDS = { coins: 'bonus_coins_150', doubleCoins: 'double_stage_coins', revive: 'checkpoint_revive' };
