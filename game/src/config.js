// Tuning, palette, night table and upgrade definitions for
// SPARKMOTH: Fever of the Fireflies. One job: every number the world and
// the renderer agree on lives here, so a balance change is a one-line edit.

export const FIELD = { w: 1280, h: 720 };
export const STEP = 1 / 60;

export const PALETTE = {
  field: '#14152e',
  fieldEdge: '#1d1f42',
  grass: '#232652',
  amber: '#ffb347',
  teal: '#3fe0c5',
  violet: '#b388ff',
  moth: '#f5f0dc',
  mothGlow: '#ffe9a8',
  wasp: '#ff5a3c',
  wisp: '#0a0a18',
  fever: '#ffd23f',
  feverHot: '#ff9d00',
  danger: '#ff3b30',
  text: '#f2f0ff',
  dim: '#9a97c4',
  panel: 'rgba(10, 10, 28, 0.88)',
  panelEdge: '#4a4d85',
};

export const COLORS = ['amber', 'teal', 'violet'];
export const COLOR_HEX = { amber: '#ffb347', teal: '#3fe0c5', violet: '#b388ff' };

export const MOTH = {
  radius: 16,
  speed: 345, // px per second at base, upgrades raise it
  lightRadius: 150, // fireflies inside this glow join the chain
  accel: 2600,
  maxChain: 12,
};

export const CHAIN = {
  followGap: 26, // px between chained fireflies on the ribbon
  bankBase: 10, // bank of N scores N * N * bankBase, times the fever multiplier
  grazeBonus: 25, // flat graze points, times fever multiplier
  feverPerBank: 14, // fever meter gained per banked firefly
  feverNeed: 100, // meter needed to ignite FEVER MODE
  feverSeconds: 12, // fever duration; banking during fever adds time
  feverBankTimeBonus: 2, // extra fever seconds per bank while fever is live
  feverMult: 3, // score multiplier during FEVER MODE
};

export const WASPS = {
  speed: 165,
  lungeSpeed: 430,
  windUp: 0.6, // seconds of flashing telegraph before a lunge
  lungeTime: 0.45,
  recoverTime: 1.1,
  touchRadius: 22,
  chainSeverRadius: 20,
};

export const WISPS = {
  speed: 95,
  severRadius: 18,
};

// One-line night table: goal text, wasp count, wisp count, firefly count,
// gust strength and the boss id (null on normal nights). The full spawn
// tables live in levels.js; this is the summary the title screen lists.
export const NIGHTS = [
  { n: 1, goal: 'Light 1 lantern', wasps: 1, wisps: 0, flies: 14, gust: 0, boss: null },
  { n: 2, goal: 'Bank a chain of 5', wasps: 2, wisps: 0, flies: 16, gust: 0, boss: null },
  { n: 3, goal: 'Bank a chain of 8', wasps: 2, wisps: 1, flies: 18, gust: 1, boss: null },
  { n: 4, goal: 'BOSS: drive off the GLOOM HERON', wasps: 2, wisps: 1, flies: 18, gust: 1, boss: 'heron' },
  { n: 5, goal: 'Light all 3 lanterns', wasps: 3, wisps: 1, flies: 20, gust: 1, boss: null },
  { n: 6, goal: 'Graze 5 wasps', wasps: 3, wisps: 2, flies: 20, gust: 2, boss: null },
  { n: 7, goal: 'Bank 600 in one night', wasps: 4, wisps: 2, flies: 22, gust: 2, boss: null },
  { n: 8, goal: 'BOSS: break the HOLLOW MOTH', wasps: 3, wisps: 2, flies: 22, gust: 2, boss: 'hollow' },
  { n: 9, goal: 'Light all 3 lanterns twice', wasps: 4, wisps: 3, flies: 24, gust: 2, boss: null },
  { n: 10, goal: 'Bank a chain of 10', wasps: 5, wisps: 3, flies: 24, gust: 3, boss: null },
  { n: 11, goal: 'Graze 8 wasps', wasps: 5, wisps: 3, flies: 26, gust: 3, boss: null },
  { n: 12, goal: 'BOSS: light the STORM LANTERN', wasps: 5, wisps: 4, flies: 26, gust: 3, boss: 'storm' },
];

export const BOSSES = {
  heron: { name: 'GLOOM HERON', hp: 90, speed: 120, radius: 46, weakEvery: 5.0, weakFor: 2.2 },
  hollow: { name: 'THE HOLLOW MOTH', hp: 150, speed: 150, radius: 40, weakEvery: 4.5, weakFor: 2.0 },
  storm: { name: 'STORM LANTERN', hp: 240, speed: 90, radius: 54, weakEvery: 4.0, weakFor: 2.4 },
};

// Between-night upgrade cards: pick 1 of 3. id, name, one-line effect, apply().
export const UPGRADES = [
  { id: 'wide', name: 'Wider Light', desc: '+40% firefly join radius', apply: (u) => { u.lightRadius *= 1.4; } },
  { id: 'swift', name: 'Swift Wings', desc: '+15% moth speed', apply: (u) => { u.speed *= 1.15; } },
  { id: 'shield', name: 'Shield Bloom', desc: 'One free wasp hit each night', apply: (u) => { u.shieldPerNight += 1; } },
  { id: 'tail', name: 'Long Tail', desc: '+4 max chain length', apply: (u) => { u.maxChain += 4; } },
  { id: 'bright', name: 'Bright Bank', desc: '+25% banked score', apply: (u) => { u.bankMult *= 1.25; } },
  { id: 'chance', name: 'Second Chance', desc: '+1 life (max 5)', apply: (u) => { u.lives = Math.min(5, u.lives + 1); } },
  { id: 'kindle', name: 'Kindled Start', desc: 'Each night starts with 30 fever', apply: (u) => { u.feverStart += 30; } },
  { id: 'guard', name: 'Chain Guard', desc: 'Chain survives one wasp hit per night', apply: (u) => { u.chainGuard += 1; } },
];

export const START_LIVES = 3;
export const NIGHT_CLEAR_BONUS = 250;
export const BOSS_CLEAR_BONUS = 600;
