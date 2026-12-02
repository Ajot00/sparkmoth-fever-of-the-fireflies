// World: all rules, no drawing, no browser. createWorld builds the state,
// step advances it one fixed 1/60 s tick. Events (bank, graze, hit, fever,
// weak-point, night clear) are pushed to state.events for main.js to turn
// into sound and particles. Pure logic: the same step runs in the browser,
// in the autopilot and in the playtest.

import { FIELD, STEP, COLORS, COLOR_HEX, MOTH, CHAIN, WASPS, WISPS, START_LIVES, NIGHT_CLEAR_BONUS, BOSS_CLEAR_BONUS, UPGRADES } from './config.js';
import { nightDef, goalMet } from './levels.js';
import { mulberry32, rollInt, pick } from './random.js';

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(seed) {
  const rng = mulberry32(seed || 20261202);
  return {
    rng,
    seed: seed || 20261202,
    screen: 'title',
    time: 0,
    night: 1,
    score: 0,
    best: 0,
    lives: START_LIVES,
    moth: { x: FIELD.w / 2, y: FIELD.h / 2 + 80, vx: 0, vy: 0, invuln: 0, face: 0 },
    chain: [], // chained fireflies, head first: {x, y, color, phase}
    chainColor: null,
    pot: 0, // unbanked chain value, live — the stake a wasp can burn
    fever: { meter: 0, active: false, timeLeft: 0 },
    lanterns: [],
    fireflies: [],
    wasps: [],
    wisps: [],
    boss: null,
    gusts: { t: 0, active: 0, dx: 0, dy: 0, strength: 0 },
    upgrades: { speed: MOTH.speed, lightRadius: MOTH.lightRadius, maxChain: MOTH.maxChain, bankMult: 1, shieldPerNight: 0, feverStart: 0, chainGuard: 0 },
    ownedUpgrades: [],
    upgradeChoices: [],
    shieldLeft: 0,
    chainGuardLeft: 0,
    grazes: 0,
    grazesThisNight: 0,
    bankedThisNight: 0,
    bestChainThisNight: 0,
    longestChain: 0,
    banks: 0,
    nightsCleared: 0,
    lanternsLitTwice: 0,
    allLitOnce: false,
    nightTime: 0,
    banner: null,
    events: [],
    spawnTimers: { wasp: 3, wisp: 5, fly: 0 },
    bossTimer: 0,
    overStats: null,
    nightClearShown: false,
  };
}

function pushEvent(state, type, x, y, text, value) {
  state.events.push({ type, x, y, text: text || '', value: value || 0 });
}

function showBanner(state, text, sub) {
  state.banner = { text, sub: sub || '', t: 0 };
}

// --- night setup -----------------------------------------------------------

export function startNight(state, n) {
  const def = nightDef(n);
  state.night = n;
  state.screen = 'play';
  state.nightTime = 0;
  state.nightClearShown = false;
  state.lanterns = def.lanterns.map((l) => ({ ...l, lit: false }));
  state.fireflies = [];
  state.wasps = [];
  state.wisps = [];
  state.chain = [];
  state.chainColor = null;
  state.pot = 0;
  state.fever.meter = state.upgrades.feverStart;
  state.fever.active = false;
  state.fever.timeLeft = 0;
  state.grazesThisNight = 0;
  state.bankedThisNight = 0;
  state.bestChainThisNight = 0;
  state.lanternsLitTwice = 0;
  state.allLitOnce = false;
  state.shieldLeft = state.upgrades.shieldPerNight;
  state.chainGuardLeft = state.upgrades.chainGuard;
  state.moth.x = FIELD.w / 2;
  state.moth.y = FIELD.h / 2 + 80;
  state.moth.vx = 0;
  state.moth.vy = 0;
  state.moth.invuln = 2;
  state.spawnTimers = { wasp: 4, wisp: 6, fly: 0 };
  state.bossTimer = 0;
  state.boss = def.boss
    ? { ...def.boss, maxHp: def.boss.hp, x: FIELD.w / 2, y: 180, vx: 0, vy: 0, weakTimer: 0, ringLit: false, flash: 0, sweepDir: 1, spawnTimer: 5 }
    : null;
  for (let i = 0; i < def.spawns.maxFlies; i++) spawnFirefly(state, true);
  showBanner(state, `NIGHT ${n}/12`, def.goal);
}

export function startRun(state) {
  state.score = 0;
  state.lives = START_LIVES;
  state.grazes = 0;
  state.longestChain = 0;
  state.banks = 0;
  state.nightsCleared = 0;
  state.ownedUpgrades = [];
  state.upgrades = { speed: MOTH.speed, lightRadius: MOTH.lightRadius, maxChain: MOTH.maxChain, bankMult: 1, shieldPerNight: 0, feverStart: 0, chainGuard: 0 };
  state.overStats = null;
  startNight(state, 1);
}

// --- spawning --------------------------------------------------------------

function spawnFirefly(state, anywhere) {
  const rng = state.rng;
  const margin = 60;
  const x = anywhere ? margin + rng() * (FIELD.w - margin * 2) : (rng() < 0.5 ? margin : FIELD.w - margin);
  const y = anywhere ? margin + rng() * (FIELD.h - margin * 2) : margin + rng() * (FIELD.h - margin * 2);
  state.fireflies.push({
    x, y,
    vx: (rng() - 0.5) * 24,
    vy: (rng() - 0.5) * 24,
    color: pick(rng, COLORS),
    phase: rng() * TAU,
  });
}

function spawnWasp(state) {
  const rng = state.rng;
  const edge = rollInt(rng, 0, 3);
  let x, y;
  if (edge === 0) { x = rng() * FIELD.w; y = 40; }
  else if (edge === 1) { x = rng() * FIELD.w; y = FIELD.h - 40; }
  else if (edge === 2) { x = 40; y = rng() * FIELD.h; }
  else { x = FIELD.w - 40; y = rng() * FIELD.h; }
  state.wasps.push({ x, y, vx: 0, vy: 0, mode: 'chase', modeT: 0, grazed: false, flash: 0 });
}

function spawnWisp(state, x, y) {
  const rng = state.rng;
  state.wisps.push({
    x: x !== undefined ? x : rng() * FIELD.w,
    y: y !== undefined ? y : rng() * FIELD.h,
    vx: (rng() - 0.5) * WISPS.speed * 2,
    vy: (rng() - 0.5) * WISPS.speed * 2,
    phase: rng() * TAU,
  });
}

// --- chain -----------------------------------------------------------------

function chainValue(state, n) {
  const mult = state.fever.active ? CHAIN.feverMult : 1;
  return Math.round(n * n * CHAIN.bankBase * state.upgrades.bankMult * mult);
}

function updatePot(state) {
  state.pot = chainValue(state, state.chain.length);
}

function joinFirefly(state, fly) {
  const chain = state.chain;
  if (chain.length >= state.upgrades.maxChain) return;
  if (chain.length > 0 && fly.color !== state.chainColor) return; // one colour per chain
  if (chain.length === 0) state.chainColor = fly.color;
  chain.push({ x: fly.x, y: fly.y, color: fly.color, phase: fly.phase });
  state.bestChainThisNight = Math.max(state.bestChainThisNight, chain.length);
  state.longestChain = Math.max(state.longestChain, chain.length);
  updatePot(state);
  pushEvent(state, 'join', fly.x, fly.y, '', 0);
}

function bankChain(state, lantern) {
  const n = state.chain.length;
  if (n === 0) return;
  const value = chainValue(state, n);
  state.score += value;
  state.bankedThisNight += value;
  state.banks += 1;
  const wasFever = state.fever.active;
  if (wasFever) {
    state.fever.timeLeft = Math.min(CHAIN.feverSeconds, state.fever.timeLeft + CHAIN.feverBankTimeBonus);
  } else {
    state.fever.meter += n * CHAIN.feverPerBank;
    if (state.fever.meter >= CHAIN.feverNeed) {
      state.fever.meter = 0;
      state.fever.active = true;
      state.fever.timeLeft = CHAIN.feverSeconds;
      pushEvent(state, 'fever', state.moth.x, state.moth.y - 40, 'FEVER ×3!', 0);
    }
  }
  // Weak-point hit: banking while the boss ring is lit hurts the boss.
  if (state.boss && state.boss.ringLit) {
    const dmg = n * 15;
    state.boss.hp -= dmg;
    state.boss.flash = 0.35;
    pushEvent(state, 'weakpoint', state.boss.x, state.boss.y - 50, `WEAK POINT −${dmg}`, dmg);
    if (state.boss.hp <= 0) {
      state.boss.hp = 0;
      state.score += BOSS_CLEAR_BONUS;
      pushEvent(state, 'bosskill', state.boss.x, state.boss.y, `${state.boss.name} DRIVEN OFF  +${BOSS_CLEAR_BONUS}`, BOSS_CLEAR_BONUS);
    }
  }
  lantern.lit = true;
  pushEvent(state, 'bank', lantern.x, lantern.y - 30, `BANK +${value}`, value);
  if (state.lanterns.every((l) => l.lit)) {
    state.allLitOnce = true;
    if (state.night === 9) {
      state.lanternsLitTwice += 1;
      state.lanterns.forEach((l) => { l.lit = false; });
      pushEvent(state, 'relit', FIELD.w / 2, 200, 'LANTERNS RELIT — DO IT AGAIN!', 0);
    } else {
      state.score += 150;
      pushEvent(state, 'alllit', FIELD.w / 2, 200, 'ALL LANTERNS LIT  +150', 150);
    }
  }
  state.chain = [];
  state.chainColor = null;
  updatePot(state);
}

function severChain(state, atIndex, cause) {
  if (atIndex <= 0) return;
  const lost = state.chain.length - atIndex;
  if (lost <= 0) return;
  const tail = state.chain.splice(atIndex);
  for (const seg of tail) {
    state.fireflies.push({ x: seg.x, y: seg.y, vx: (state.rng() - 0.5) * 80, vy: (state.rng() - 0.5) * 80, color: seg.color, phase: seg.phase });
  }
  updatePot(state);
  pushEvent(state, 'sever', state.moth.x, state.moth.y - 30, cause === 'wasp' ? `CHAIN SEVERED −${lost}` : `WISP CUT −${lost}`, 0);
}

function breakChain(state, cause) {
  const lostValue = state.pot;
  const n = state.chain.length;
  if (n === 0) return;
  for (const seg of state.chain) {
    state.fireflies.push({ x: seg.x, y: seg.y, vx: (state.rng() - 0.5) * 90, vy: (state.rng() - 0.5) * 90, color: seg.color, phase: seg.phase });
  }
  state.chain = [];
  state.chainColor = null;
  updatePot(state);
  pushEvent(state, 'potlost', state.moth.x, state.moth.y - 40, `POT LOST −${lostValue}`, lostValue);
}

// --- damage ----------------------------------------------------------------

function hurtMoth(state, fromX, fromY) {
  if (state.moth.invuln > 0) return;
  if (state.shieldLeft > 0) {
    state.shieldLeft -= 1;
    state.moth.invuln = 1.5;
    pushEvent(state, 'shield', state.moth.x, state.moth.y - 40, 'SHIELD BLOOM!', 0);
    return;
  }
  if (state.chainGuardLeft > 0 && state.chain.length > 0) {
    state.chainGuardLeft -= 1;
    state.moth.invuln = 1.2;
    pushEvent(state, 'guard', state.moth.x, state.moth.y - 40, 'CHAIN GUARD HELD!', 0);
    return;
  }
  state.lives -= 1;
  state.moth.invuln = 2;
  breakChain(state, 'hit');
  const dx = state.moth.x - fromX;
  const dy = state.moth.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  state.moth.vx = (dx / d) * 420;
  state.moth.vy = (dy / d) * 420;
  pushEvent(state, 'hit', state.moth.x, state.moth.y - 40, 'HIT!', 0);
  if (state.lives <= 0) {
    state.lives = 0;
    state.screen = 'over';
    state.overStats = {
      score: state.score, nights: state.nightsCleared, longestChain: state.longestChain,
      grazes: state.grazes, banks: state.banks,
    };
    pushEvent(state, 'gameover', FIELD.w / 2, FIELD.h / 2, '', 0);
  }
}

// --- upgrades --------------------------------------------------------------

export function rollUpgradeChoices(state) {
  const pool = UPGRADES.filter((u) => !state.ownedUpgrades.includes(u.id) || u.id === 'chance');
  const choices = [];
  const bag = [...pool];
  while (choices.length < 3 && bag.length > 0) {
    const i = Math.floor(state.rng() * bag.length);
    choices.push(bag.splice(i, 1)[0]);
  }
  state.upgradeChoices = choices;
}

export function applyUpgrade(state, index) {
  const choice = state.upgradeChoices[index];
  if (!choice) return false;
  choice.apply(state.upgrades);
  state.ownedUpgrades.push(choice.id);
  if (choice.id === 'chance') state.lives = Math.min(5, state.lives + 1);
  return true;
}

// --- main step -------------------------------------------------------------

export function step(state, input, dt) {
  state.time += dt;
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t > 3.2) state.banner = null;
  }
  if (state.screen !== 'play') return;
  state.nightTime += dt;
  const def = nightDef(state.night);
  const m = state.moth;

  // -- steering: pointer target wins, keyboard adds thrust. The snapshot's
  // pointer is already resolved (real mouse or autopilot target) — a plain
  // {x, y} means steer there; null means no pointer steering.
  let tx = null;
  let ty = null;
  if (input.pointer) {
    tx = input.pointer.x;
    ty = input.pointer.y;
  }
  let ax = 0;
  let ay = 0;
  if (input.keys.has('arrowleft') || input.keys.has('a')) ax -= 1;
  if (input.keys.has('arrowright') || input.keys.has('d')) ax += 1;
  if (input.keys.has('arrowup') || input.keys.has('w')) ay -= 1;
  if (input.keys.has('arrowdown') || input.keys.has('s')) ay += 1;
  if (tx !== null) {
    const dx = tx - m.x;
    const dy = ty - m.y;
    const d = Math.hypot(dx, dy);
    if (d > 6) {
      const sp = Math.min(state.upgrades.speed, d * 6);
      m.vx += ((dx / d) * sp - m.vx) * Math.min(1, dt * 10);
      m.vy += ((dy / d) * sp - m.vy) * Math.min(1, dt * 10);
    } else {
      m.vx *= Math.max(0, 1 - dt * 8);
      m.vy *= Math.max(0, 1 - dt * 8);
    }
  } else if (ax !== 0 || ay !== 0) {
    const len = Math.hypot(ax, ay);
    m.vx += (ax / len) * MOTH.accel * dt;
    m.vy += (ay / len) * MOTH.accel * dt;
    const sp = Math.hypot(m.vx, m.vy);
    if (sp > state.upgrades.speed) {
      m.vx = (m.vx / sp) * state.upgrades.speed;
      m.vy = (m.vy / sp) * state.upgrades.speed;
    }
  } else {
    m.vx *= Math.max(0, 1 - dt * 6);
    m.vy *= Math.max(0, 1 - dt * 6);
  }

  // -- gusts push everything sideways, telegraphed first
  const g = state.gusts;
  g.t += dt;
  if (g.active > 0) {
    g.active -= dt;
    m.vx += g.dx * g.strength * dt * 60;
    m.vy += g.dy * g.strength * dt * 60;
  } else if (def.gust > 0 && g.t > 9) {
    g.t = 0;
    g.active = 2;
    const ang = state.rng() * TAU;
    g.dx = Math.cos(ang);
    g.dy = Math.sin(ang);
    g.strength = 1.6 + def.gust * 0.5;
    pushEvent(state, 'gust', m.x, m.y - 60, 'GUST!', 0);
  }

  m.x += m.vx * dt;
  m.y += m.vy * dt;
  m.x = Math.max(24, Math.min(FIELD.w - 24, m.x));
  m.y = Math.max(24, Math.min(FIELD.h - 24, m.y));
  if (m.vx !== 0 || m.vy !== 0) m.face = Math.atan2(m.vy, m.vx);
  if (m.invuln > 0) m.invuln -= dt;

  // -- fever clock
  if (state.fever.active) {
    state.fever.timeLeft -= dt;
    if (state.fever.timeLeft <= 0) {
      state.fever.active = false;
      state.fever.timeLeft = 0;
      updatePot(state);
      pushEvent(state, 'feverend', m.x, m.y - 40, 'FEVER OVER', 0);
    }
  }

  // -- fireflies drift and join
  for (let i = state.fireflies.length - 1; i >= 0; i--) {
    const f = state.fireflies[i];
    f.phase += dt * 2;
    f.x += (f.vx + Math.sin(f.phase) * 14) * dt + (g.active > 0 ? g.dx * g.strength * dt * 30 : 0);
    f.y += (f.vy + Math.cos(f.phase * 0.8) * 14) * dt + (g.active > 0 ? g.dy * g.strength * dt * 30 : 0);
    if (f.x < 20) f.x = 20;
    if (f.x > FIELD.w - 20) f.x = FIELD.w - 20;
    if (f.y < 20) f.y = 20;
    if (f.y > FIELD.h - 20) f.y = FIELD.h - 20;
    if (dist(f.x, f.y, m.x, m.y) < state.upgrades.lightRadius) {
      joinFirefly(state, f);
      state.fireflies.splice(i, 1);
    }
  }

  // -- chain ribbon follows the moth
  let px = m.x;
  let py = m.y;
  for (const seg of state.chain) {
    const dx = px - seg.x;
    const dy = py - seg.y;
    const d = Math.hypot(dx, dy);
    if (d > CHAIN.followGap) {
      seg.x = px - (dx / d) * CHAIN.followGap;
      seg.y = py - (dy / d) * CHAIN.followGap;
    } else {
      seg.x += dx * Math.min(1, dt * 14);
      seg.y += dy * Math.min(1, dt * 14);
    }
    px = seg.x;
    py = seg.y;
  }

  // -- banking at a matching lantern
  for (const lantern of state.lanterns) {
    if (state.chain.length > 0 && lantern.color === state.chainColor && dist(m.x, m.y, lantern.x, lantern.y) < 78) {
      bankChain(state, lantern);
      break;
    }
  }

  // -- wasps: chase, wind up, lunge, recover
  for (const w of state.wasps) {
    w.modeT += dt;
    w.flash = Math.max(0, w.flash - dt);
    const dx = m.x - w.x;
    const dy = m.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    if (w.mode === 'chase') {
      w.vx = (dx / d) * WASPS.speed;
      w.vy = (dy / d) * WASPS.speed;
      if (d < 170 && w.modeT > 1.2) {
        w.mode = 'windup';
        w.modeT = 0;
        w.flash = WASPS.windUp;
      }
    } else if (w.mode === 'windup') {
      w.vx *= 0.9;
      w.vy *= 0.9;
      if (w.modeT >= WASPS.windUp) {
        w.mode = 'lunge';
        w.modeT = 0;
        w.vx = (dx / d) * WASPS.lungeSpeed;
        w.vy = (dy / d) * WASPS.lungeSpeed;
      }
    } else if (w.mode === 'lunge') {
      if (w.modeT >= WASPS.lungeTime) {
        w.mode = 'recover';
        w.modeT = 0;
      }
    } else {
      w.vx *= 0.92;
      w.vy *= 0.92;
      if (w.modeT >= WASPS.recoverTime) {
        w.mode = 'chase';
        w.modeT = 0;
      }
    }
    w.x += w.vx * dt;
    w.y += w.vy * dt;
    w.x = Math.max(20, Math.min(FIELD.w - 20, w.x));
    w.y = Math.max(20, Math.min(FIELD.h - 20, w.y));

    // graze: close pass without a hit pays
    if (!w.grazed && d < 78 && d > WASPS.touchRadius + 4 && m.invuln <= 0) {
      w.grazed = true;
      const bonus = Math.round(CHAIN.grazeBonus * (state.fever.active ? CHAIN.feverMult : 1));
      state.score += bonus;
      state.grazes += 1;
      state.grazesThisNight += 1;
      pushEvent(state, 'graze', w.x, w.y - 24, `GRAZE +${bonus}`, bonus);
    }
    if (w.grazed && d > 140) w.grazed = false;

    // moth hit
    if (d < WASPS.touchRadius + MOTH.radius - 6 && m.invuln <= 0) {
      hurtMoth(state, w.x, w.y);
      w.mode = 'recover';
      w.modeT = 0;
      if (state.screen !== 'play') return;
    }
    // chain sever: wasp crosses the ribbon
    for (let i = 1; i < state.chain.length; i++) {
      const seg = state.chain[i];
      if (dist(w.x, w.y, seg.x, seg.y) < WASPS.chainSeverRadius) {
        severChain(state, i, 'wasp');
        w.mode = 'recover';
        w.modeT = 0;
        break;
      }
    }
  }

  // -- wisps drift and cut the chain where they cross it
  for (const wisp of state.wisps) {
    wisp.phase += dt;
    wisp.x += wisp.vx * dt;
    wisp.y += wisp.vy * dt;
    if (wisp.x < 10 || wisp.x > FIELD.w - 10) wisp.vx *= -1;
    if (wisp.y < 10 || wisp.y > FIELD.h - 10) wisp.vy *= -1;
    for (let i = 1; i < state.chain.length; i++) {
      const seg = state.chain[i];
      if (dist(wisp.x, wisp.y, seg.x, seg.y) < WISPS.severRadius) {
        severChain(state, i, 'wisp');
        break;
      }
    }
  }

  // -- boss: move, weak ring cycle, contact damage, spawns
  const boss = state.boss;
  if (boss && boss.hp > 0) {
    boss.flash = Math.max(0, boss.flash - dt);
    boss.weakTimer += dt;
    boss.ringLit = (boss.weakTimer % boss.weakEvery) < boss.weakFor;
    boss.spawnTimer -= dt;
    if (boss.id === 'heron') {
      boss.x += Math.cos(state.time * 0.7) * boss.speed * boss.sweepDir * dt;
      boss.y = 180 + Math.sin(state.time * 0.9) * 90;
      if (boss.x < 120 || boss.x > FIELD.w - 120) boss.sweepDir *= -1;
      if (boss.spawnTimer <= 0 && state.wasps.length < def.spawns.maxWasps + 1) {
        boss.spawnTimer = 6;
        spawnWasp(state);
      }
    } else if (boss.id === 'hollow') {
      const tx2 = FIELD.w - m.x;
      const ty2 = FIELD.h - m.y;
      boss.x += ((tx2 - boss.x) * Math.min(1, dt * 0.8));
      boss.y += ((ty2 - boss.y) * Math.min(1, dt * 0.8));
      if (boss.spawnTimer <= 0 && state.wisps.length < def.spawns.maxWisps + 2) {
        boss.spawnTimer = 5;
        spawnWisp(state, boss.x, boss.y);
      }
    } else {
      const cx = FIELD.w / 2;
      const cy = FIELD.h / 2;
      const ang = state.time * 0.5;
      boss.x = cx + Math.cos(ang) * 260;
      boss.y = cy + Math.sin(ang) * 170;
      if (boss.spawnTimer <= 0) {
        boss.spawnTimer = 6;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU;
          spawnWisp(state, boss.x + Math.cos(a) * 90, boss.y + Math.sin(a) * 90);
        }
      }
    }
    if (dist(m.x, m.y, boss.x, boss.y) < boss.radius + MOTH.radius - 4 && m.invuln <= 0) {
      hurtMoth(state, boss.x, boss.y);
      if (state.screen !== 'play') return;
    }
  }

  // -- spawns keep the field populated
  const st = state.spawnTimers;
  st.wasp -= dt;
  st.wisp -= dt;
  st.fly -= dt;
  if (st.wasp <= 0 && state.wasps.length < def.spawns.maxWasps) {
    st.wasp = def.spawns.waspInterval;
    spawnWasp(state);
  }
  if (st.wisp <= 0 && state.wisps.length < def.spawns.maxWisps) {
    st.wisp = def.spawns.wispInterval;
    spawnWisp(state);
  }
  if (st.fly <= 0 && state.fireflies.length < def.spawns.maxFlies) {
    st.fly = def.spawns.flyInterval;
    spawnFirefly(state, false);
  }

  // -- night goal met: clear, bonus, upgrade screen (or win on night 12)
  if (!state.nightClearShown && goalMet(state)) {
    state.nightClearShown = true;
    state.nightsCleared += 1;
    const bonus = NIGHT_CLEAR_BONUS + (def.boss ? BOSS_CLEAR_BONUS : 0);
    state.score += bonus;
    pushEvent(state, 'nightclear', FIELD.w / 2, 240, `NIGHT ${state.night} CLEAR  +${bonus}`, bonus);
    if (state.night >= 12) {
      state.screen = 'win';
      state.overStats = {
        score: state.score, nights: state.nightsCleared, longestChain: state.longestChain,
        grazes: state.grazes, banks: state.banks,
      };
    } else {
      rollUpgradeChoices(state);
      state.screen = 'upgrade';
    }
  }
}

export { CHAIN, COLOR_HEX };
