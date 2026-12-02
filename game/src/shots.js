// Shots: ?shot= staging plus the autopilot that plays the REAL rules.
// The autopilot steers the moth with the same input the player uses — it
// herds fireflies, banks chains and dodges wasps; nothing is faked. Each
// shot reports ready when its frame is worth capturing, and main.js raises
// window.__shotReady for the screenshot driver.

import { FIELD, COLOR_HEX } from './config.js';
import { startRun, startNight } from './world.js';

// One-time setup per shot, run at boot before the first frame.
export function setupShot(state, shot) {
  if (shot === 'start') {
    state.screen = 'title';
    return;
  }
  startRun(state);
  if (shot === 'play') {
    startNight(state, 5);
    state.fever.meter = 55; // one good bank ignites FEVER for the cover
  } else if (shot === 'boss') {
    startNight(state, 8);
  } else if (shot === 'end') {
    // A real run's end, not an instant death: night 5, one life, one
    // shield bloom so the first hit is absorbed and a real bank lands
    // before the run ends — so the panel shows a real score.
    startNight(state, 5);
    state.lives = 1;
    state.upgrades.shieldPerNight = 1;
    state.shieldLeft = 1;
  }
}

// Steer the moth for one frame. Returns the pointer target {x, y} or null.
// Priority: bank a ready chain first, then keep a 230 px bubble from every
// wasp (a windup only starts under 200 px, so the bubble means no windup
// ever starts), then chase the nearest joinable firefly — preferring ones
// clear of wasps, so the moth never walks into a lunge to collect.
function autopilotTarget(state) {
  const m = state.moth;
  const chain = state.chain;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const d2 = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const bossLit = state.boss && state.boss.ringLit;
  // Bank when the chain is long — or right now if the boss ring is lit.
  if ((chain.length >= 7 || (bossLit && chain.length >= 3)) && state.chainColor) {
    const lantern = state.lanterns.find((l) => l.color === state.chainColor);
    if (lantern) {
      const d = d2(m.x, m.y, lantern.x, lantern.y);
      const waspClose = state.wasps.some((w) => d2(w.x, w.y, m.x, m.y) < 150);
      if (d < 300 || !waspClose) return { x: lantern.x, y: lantern.y };
    }
  }
  // Keep-away bubble: flee from the centroid of every wasp inside 230 px,
  // and from the boss inside 170 px.
  const near = state.wasps.filter((w) => d2(w.x, w.y, m.x, m.y) < 230);
  const bossNear = state.boss && state.boss.hp > 0 && d2(state.boss.x, state.boss.y, m.x, m.y) < 170;
  if (near.length > 0 || bossNear) {
    let fx = 0;
    let fy = 0;
    for (const w of near) {
      const d = d2(w.x, w.y, m.x, m.y) || 1;
      fx += (m.x - w.x) / d;
      fy += (m.y - w.y) / d;
    }
    if (bossNear) {
      const d = d2(state.boss.x, state.boss.y, m.x, m.y) || 1;
      fx += ((m.x - state.boss.x) / d) * 1.5;
      fy += ((m.y - state.boss.y) / d) * 1.5;
    }
    const fl = Math.hypot(fx, fy) || 1;
    return {
      x: clamp(m.x + (fx / fl) * 280, 40, 1240),
      y: clamp(m.y + (fy / fl) * 280, 100, 680),
    };
  }
  // Chase the nearest joinable firefly, preferring ones clear of wasps.
  let best = null;
  let bestD = Infinity;
  for (const f of state.fireflies) {
    if (chain.length > 0 && f.color !== state.chainColor) continue;
    const clear = !state.wasps.some((w) => d2(f.x, f.y, w.x, w.y) < 130);
    const d = d2(f.x, f.y, m.x, m.y) + (clear ? 0 : 400);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  if (best) return { x: best.x, y: best.y };
  return { x: FIELD.w / 2, y: FIELD.h / 2 };
}

// One frame of shot mode. Returns true when the frame is ready to capture.
export function runShotFrame(state, input, shot, frame) {
  if (shot === 'end') {
    // Play for ~25 s, then stand still until the wasps end the run.
    if (state.screen === 'over') return true;
    if (state.screen === 'play') {
      if (frame < 1500) {
        const target = autopilotTarget(state);
        if (target) input.virtualPointer = target;
      } else {
        input.virtualPointer = null;
      }
    } else if (state.screen === 'upgrade') {
      if (frame % 40 === 0) input.digit = 1;
    }
    return false;
  }
  if (state.screen === 'title') {
    // The start shot IS the title screen: never confirm it, just wait for
    // the frame to settle, or the game starts and plays to game over.
    if (shot === 'start') return frame > 70;
    if (frame > 30) input.confirm = true;
    return false;
  }
  if (state.screen === 'upgrade') {
    if (frame % 40 === 0) input.digit = 1;
    return false;
  }
  if (state.screen === 'over' || state.screen === 'win') return false;
  if (state.screen === 'play') {
    const target = autopilotTarget(state);
    if (target) input.virtualPointer = target;
    if (shot === 'play') {
      return state.chain.length >= 6 && state.fever.active;
    }
    if (shot === 'boss') {
      return !!state.boss && state.boss.hp < state.boss.maxHp && state.chain.length >= 2;
    }
  }
  return false;
}
