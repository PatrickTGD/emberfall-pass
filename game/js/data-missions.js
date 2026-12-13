// Emberfall Pass — unit classes, terrain rules, and the three missions.
// Everything here is original: names, numbers, maps, and art direction.

export const GRID_W = 11;
export const GRID_H = 8;

export const TERRAIN = {
  '.': { name: 'Ember Path', moveCost: 1, def: 0, note: 'Open ground.' },
  'F': { name: 'Pine Cover', moveCost: 2, def: 2, note: '+2 DEF, attackers -20% to hit.' },
  'H': { name: 'High Rocks', moveCost: 2, def: 1, note: '+1 DEF, +2 ATK from above.' },
  'W': { name: 'Cold River', moveCost: 99, def: 0, note: 'Impassable (wraiths drift over).' },
  'B': { name: 'Stone Bridge', moveCost: 1, def: 0, note: 'The only dry crossing.' },
  '#': { name: 'Crag Wall', moveCost: 99, def: 0, note: 'Blocks movement and shots.' },
  'L': { name: 'Lantern Shrine', moveCost: 1, def: 1, note: 'Heals 4 HP at turn start.' },
  'S': { name: 'Ashen Snow', moveCost: 2, def: 0, note: 'Slow going, no cover.' },
};

export const HERO_CLASSES = {
  knight: {
    name: 'Ser Branna', role: 'Lantern Knight', glyph: 'K', color: '#f2a541', cloak: '#b3541e',
    hp: 42, atk: 12, def: 6, move: 4, range: [1, 1], speed: 6,
    ability: { name: 'Aegis Wall', mode: 'self', cooldown: 3,
      desc: 'Branna and adjacent allies gain +3 DEF until her next turn.' },
    trait: 'Stalwart: takes -2 damage from counterattacks.',
  },
  archer: {
    name: 'Wren', role: 'Thorn Archer', glyph: 'A', color: '#7fc96b', cloak: '#2e6b34',
    hp: 29, atk: 11, def: 3, move: 5, range: [2, 3], speed: 9,
    ability: { name: 'Rain of Arrows', mode: 'tile', range: 3, cooldown: 3,
      desc: 'Volley a cross of tiles at range 3 for 70% ATK.' },
    trait: 'Longshot: +10% hit from high rocks.',
  },
  mage: {
    name: 'Cinder', role: 'Ember Mage', glyph: 'M', color: '#ff7a59', cloak: '#7a2d5e',
    hp: 27, atk: 14, def: 2, move: 4, range: [1, 2], speed: 7,
    ability: { name: 'Ember Nova', mode: 'tile', range: 2, cooldown: 3,
      desc: 'Blast a cross of tiles at range 2 for full ATK.' },
    trait: 'Splash: basic attacks singe neighbours for 3.',
  },
  cleric: {
    name: 'Mother Sable', role: 'Dawn Cleric', glyph: 'C', color: '#ffd97a', cloak: '#8a6d1f',
    hp: 32, atk: 9, def: 4, move: 4, range: [1, 2], speed: 8,
    ability: { name: 'Dawn Blessing', mode: 'self', cooldown: 3,
      desc: 'Heal every ally within 2 tiles for 11 and cure poison.' },
    trait: 'Mender: click an ally to heal 10 instead of attacking.',
  },
  lancer: {
    name: 'Pell', role: 'Pass Lancer', glyph: 'L', color: '#5ec8d8', cloak: '#1f5f7a',
    hp: 35, atk: 13, def: 4, move: 6, range: [1, 1], speed: 10,
    ability: { name: 'Piercing Charge', mode: 'line', range: 3, cooldown: 3,
      desc: 'Skewer every foe in a straight line of 3 tiles.' },
    trait: 'Momentum: the fastest feet on the pass (MOV 6).',
  },
};

export const ENEMY_CLASSES = {
  husk: {
    name: 'Hollow Husk', role: 'Horde footman', glyph: 'h', color: '#9b8bd4', cloak: '#3a2d5e',
    hp: 20, atk: 8, def: 2, move: 4, range: [1, 1], speed: 5,
    trait: 'Shambles toward the nearest lantern.',
  },
  spitter: {
    name: 'Gloam Spitter', role: 'Poison spitter', glyph: 's', color: '#8fd45e', cloak: '#33511f',
    hp: 16, atk: 7, def: 2, move: 4, range: [2, 3], speed: 7,
    trait: 'Spit poisons: 2 damage a round for 2 rounds.',
  },
  brute: {
    name: 'Crag Brute', role: 'Siege brute', glyph: 'B', color: '#c46a8a', cloak: '#5e2438',
    hp: 36, atk: 11, def: 4, move: 3, range: [1, 1], speed: 4,
    trait: 'Slam splashes neighbours for 4. Loves the bell.',
  },
  wraith: {
    name: 'Pale Wraith', role: 'River wraith', glyph: 'w', color: '#bfe9ff', cloak: '#4a6b8a',
    hp: 18, atk: 10, def: 2, move: 6, range: [1, 1], speed: 11,
    trait: 'Drifts over rivers; drains 4 HP on a hit.',
  },
  king: {
    name: 'The Hollow King', role: 'Boss of the Horde', glyph: '♛', color: '#e8d8ff', cloak: '#241538',
    hp: 58, atk: 12, def: 5, move: 4, range: [1, 2], speed: 8,
    trait: 'At half health, unleashes a Hollow Nova.',
  },
  bell: {
    name: 'Dawn Bell', role: 'Protect it!', glyph: '♪', color: '#ffe9a8', cloak: '#8a6d1f',
    hp: 52, atk: 0, def: 4, move: 0, range: [0, 0], speed: 0,
    trait: 'If the bell falls, the ford is lost.',
  },
};

export const MISSIONS = [
  {
    id: 1,
    title: 'Mission 1 — Emberfall Pass',
    objective: 'Defeat the Hollow Horde',
    intro: 'Dusk. Five lantern knights hold the pass road. The Horde comes down from the crags.',
    palette: { sky: '#1b2a4a', groundA: '#2e4a3f', groundB: '#274237', path: '#8a6b45', accent: '#ffb347' },
    map: [
      'FF..H...#..',
      'F....F..#F.',
      '..L......F.',
      '....HH.....',
      '..F....F...',
      '.....L...#.',
      '.F....H..#.',
      'FF...F.....',
    ],
    heroes: [
      ['knight', 2, 3], ['archer', 1, 2], ['mage', 1, 5], ['cleric', 0, 4], ['lancer', 2, 6],
    ],
    enemies: [
      ['husk', 8, 2], ['husk', 9, 4], ['spitter', 10, 1], ['spitter', 9, 6],
      ['brute', 8, 5], ['wraith', 7, 0], ['husk', 10, 7],
    ],
  },
  {
    id: 2,
    title: 'Mission 2 — The Sunken Bell Ford',
    objective: 'Defeat the Horde — save the Dawn Bell!',
    intro: 'The river is up and the bell must ring at dawn. Brutes are coming for its ropes.',
    palette: { sky: '#173a4d', groundA: '#2c5240', groundB: '#254636', path: '#7d6a4a', accent: '#7fe0d4' },
    map: [
      '..F.WW..F..',
      '.H..WW....F',
      '....WW.F...',
      '..L.BB.....',
      '....BB..H..',
      '.F..WW.....',
      '....WW..F..',
      '..F.WW....F',
    ],
    heroes: [
      ['knight', 3, 3], ['archer', 1, 1], ['mage', 2, 5], ['cleric', 1, 4], ['lancer', 3, 6],
    ],
    bell: [2, 3],
    enemies: [
      ['brute', 8, 3], ['husk', 9, 2], ['husk', 9, 5], ['spitter', 10, 0],
      ['spitter', 10, 7], ['wraith', 7, 6], ['brute', 10, 4], ['husk', 8, 1],
    ],
  },
  {
    id: 3,
    title: 'Mission 3 — Throne of the Hollow King',
    objective: 'Defeat the Hollow King',
    intro: 'Ashen snow, dead lanterns, and a crown with nobody inside it. End this.',
    palette: { sky: '#241538', groundA: '#3a3350', groundB: '#322b45', path: '#5e5470', accent: '#c9a8ff' },
    map: [
      'SS.#....#SS',
      'S..F.HH.F.S',
      '..S......S.',
      '.F..LL...F.',
      '....H.H....',
      '.F.......F.',
      'S..F...F..S',
      'SS...#...SS',
    ],
    heroes: [
      ['knight', 2, 3], ['archer', 1, 2], ['mage', 1, 5], ['cleric', 0, 4], ['lancer', 2, 6],
    ],
    enemies: [
      ['king', 9, 3], ['brute', 8, 5], ['wraith', 8, 1], ['spitter', 10, 0],
      ['spitter', 10, 7], ['husk', 7, 3], ['husk', 7, 6], ['wraith', 9, 6],
    ],
  },
];
