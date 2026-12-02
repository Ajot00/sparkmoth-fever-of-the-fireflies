// The 12 Nights: full per-night definitions for SPARKMOTH: Fever of the
// Fireflies. Each night names its goal, its lantern colours and positions,
// its spawn tables and its boss (if any). The world reads these; the title
// screen lists them; the night banner prints the goal.

import { NIGHTS, BOSSES } from './config.js';

// Lantern posts: three fixed posts per night, one of each colour, spread so
// the moth must cross the field to bank. Positions vary slightly per night
// so no two nights play the same route.
function lanternPosts(night) {
  const shift = ((night * 37) % 90) - 45;
  return [
    { color: 'amber', x: 170 + shift, y: 150 },
    { color: 'teal', x: 1110 - shift, y: 150 },
    { color: 'violet', x: 640, y: 600 },
  ];
}

// Spawn table: how many of each thing, and how fast they arrive, per night.
// Wasp spawn interval shrinks as nights rise; fireflies refill the field.
function spawnTable(night) {
  const base = NIGHTS[night - 1];
  return {
    waspInterval: Math.max(4.5, 11 - night * 0.55),
    wispInterval: Math.max(6, 13 - night * 0.6),
    flyInterval: 2.2,
    maxWasps: base.wasps,
    maxWisps: base.wisps,
    maxFlies: base.flies,
  };
}

// Boss pattern table: what the boss does while it is on the field. The
// weak-point ring cycles on a timer (weakEvery seconds, lit for weakFor);
// banking a chain while the ring is lit is the only way to hurt the boss.
function bossPattern(bossId) {
  const b = BOSSES[bossId];
  if (!b) return null;
  if (bossId === 'heron') {
    return {
      id: 'heron', name: b.name, hp: b.hp, speed: b.speed, radius: b.radius,
      weakEvery: b.weakEvery, weakFor: b.weakFor,
      move: 'sweep', // crosses the field in wide arcs, shadow telegraphs the path
      spawns: 'wasp', // calls one ember-wasp each sweep
    };
  }
  if (bossId === 'hollow') {
    return {
      id: 'hollow', name: b.name, hp: b.hp, speed: b.speed, radius: b.radius,
      weakEvery: b.weakEvery, weakFor: b.weakFor,
      move: 'mirror', // mirrors the moth across the field centre
      spawns: 'wisp', // sheds a dark wisp each mirror turn
    };
  }
  return {
    id: 'storm', name: b.name, hp: b.hp, speed: b.speed, radius: b.radius,
    weakEvery: b.weakEvery, weakFor: b.weakFor,
    move: 'orbit', // slow orbit around the centre lantern, ring of wisps
    spawns: 'ring', // rotating wisp ring plus wasp swarms
  };
}

// Full night definition: goal, lanterns, spawns, boss.
export function nightDef(night) {
  const base = NIGHTS[night - 1];
  return {
    n: night,
    goal: base.goal,
    lanterns: lanternPosts(night),
    spawns: spawnTable(night),
    gust: base.gust,
    boss: bossPattern(base.boss),
  };
}

// How much of the night goal is done, as a 0..1 fraction, for the progress
// pips under the night banner. Boss nights track boss HP instead.
export function goalProgress(state) {
  const night = state.night;
  const def = nightDef(night);
  if (def.boss && state.boss) {
    return 1 - state.boss.hp / state.boss.maxHp;
  }
  if (night === 1) return state.lanterns.filter((l) => l.lit).length >= 1 ? 1 : 0;
  if (night === 2) return Math.min(1, state.bestChainThisNight / 5);
  if (night === 3) return Math.min(1, state.bestChainThisNight / 8);
  if (night === 5 || night === 9) return state.lanterns.filter((l) => l.lit).length / 3;
  if (night === 6) return Math.min(1, state.grazesThisNight / 5);
  if (night === 7) return Math.min(1, state.bankedThisNight / 600);
  if (night === 10) return Math.min(1, state.bestChainThisNight / 10);
  if (night === 11) return Math.min(1, state.grazesThisNight / 8);
  return 0;
}

// True when the night's goal is met and the Night Gate may open.
export function goalMet(state) {
  const night = state.night;
  const def = nightDef(night);
  if (def.boss) return !state.boss || state.boss.hp <= 0;
  if (night === 1) return state.lanterns.some((l) => l.lit);
  if (night === 2) return state.bestChainThisNight >= 5;
  if (night === 3) return state.bestChainThisNight >= 8;
  if (night === 5) return state.lanterns.every((l) => l.lit);
  if (night === 6) return state.grazesThisNight >= 5;
  if (night === 7) return state.bankedThisNight >= 600;
  if (night === 9) return state.lanternsLitTwice >= 2;
  if (night === 10) return state.bestChainThisNight >= 10;
  if (night === 11) return state.grazesThisNight >= 8;
  return false;
}
