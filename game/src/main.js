// Main: boot, fixed 1/60 s loop, screen flow, event fan-out. One job —
// wire the modules together: input snapshot -> world step -> events to
// audio + particles -> render. Also owns ?shot= staging (shots.js) and the
// window.__sparkmoth handle the screenshot driver reads.

import { FIELD, STEP, START_LIVES } from './config.js';
import { createWorld, startRun, startNight, step, applyUpgrade } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createParticles } from './particles.js';
import { setupShot, runShotFrame } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = FIELD.w * dpr;
  canvas.height = FIELD.h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '20261202') || 20261202;

const state = createWorld(seed);
const input = createInput(canvas);
const audio = createAudio();
const particles = createParticles();

let frame = 0;
let shotReady = false;
let lastScreen = state.screen;

if (shot) setupShot(state, shot);

// Debug handle: the screenshot driver reads this and nothing else.
window.__sparkmoth = { state };
Object.defineProperty(window, '__shotReady', { get: () => shotReady });

function announce(text) {
  statusEl.textContent = text;
}

function handleEvents() {
  for (const ev of state.events) {
    particles.feed(ev);
    if (ev.type === 'join') audio.join(state.chain.length);
    else if (ev.type === 'bank') audio.bank(state.chain.length, state.fever.active);
    else if (ev.type === 'graze') audio.graze();
    else if (ev.type === 'hit') audio.hit();
    else if (ev.type === 'fever') audio.fever();
    else if (ev.type === 'weakpoint') audio.weakpoint();
    else if (ev.type === 'nightclear') audio.nightclear();
    else if (ev.type === 'gameover') audio.gameover();
    else if (ev.type === 'gust') audio.buzz();
  }
  state.events.length = 0;
}

function tick() {
  frame += 1;
  const snap = input.consume();
  if (snap.mute) {
    const muted = audio.toggleMute();
    announce(muted ? 'Sound off' : 'Sound on');
  }
  if (snap.confirm || snap.clicked) audio.unlock();

  // Screen flow, driven by the one-shot input flags.
  if (state.screen === 'title') {
    if (snap.confirm) {
      audio.unlock();
      startRun(state);
      announce('Night 1 — light 1 lantern');
    }
  } else if (state.screen === 'play') {
    if (snap.pause) {
      state.screen = 'pause';
    } else {
      step(state, { pointer: snap.pointer, keys: snap.keys }, STEP);
      handleEvents();
    }
  } else if (state.screen === 'pause') {
    if (snap.pause || snap.confirm) state.screen = 'play';
  } else if (state.screen === 'upgrade') {
    let pickIdx = -1;
    if (snap.digit !== null && snap.digit >= 1 && snap.digit <= state.upgradeChoices.length) pickIdx = snap.digit - 1;
    else if (snap.clicked) {
      // upgrade cards are laid out in render.js: 3 cards, 300 wide, 40 gap,
      // centred, rows y 240..460.
      const cards = state.upgradeChoices;
      const cw = 300;
      const gap = 40;
      const total = cards.length * cw + (cards.length - 1) * gap;
      let x = FIELD.w / 2 - total / 2;
      for (let i = 0; i < cards.length; i++) {
        if (snap.clicked.x >= x && snap.clicked.x <= x + cw && snap.clicked.y >= 240 && snap.clicked.y <= 460) {
          pickIdx = i;
          break;
        }
        x += cw + gap;
      }
    }
    if (pickIdx >= 0) {
      const chosen = state.upgradeChoices[pickIdx];
      applyUpgrade(state, pickIdx);
      announce(`Upgrade: ${chosen.name}`);
      startNight(state, state.night + 1);
    }
  } else if (state.screen === 'over' || state.screen === 'win') {
    if (snap.confirm) {
      audio.unlock();
      startRun(state);
      announce('Night 1 — light 1 lantern');
    }
  }

  // Shot mode: the autopilot plays the real rules; ready flags the driver.
  if (shot && !shotReady) {
    if (runShotFrame(state, input, shot, frame)) {
      shotReady = true;
    }
  }

  if (state.screen !== lastScreen) {
    lastScreen = state.screen;
    if (state.screen === 'over') announce(`Game over. Final score ${state.overStats ? state.overStats.score : state.score}.`);
    if (state.screen === 'win') announce('The dawn is lit. You win.');
  }

  particles.update(STEP);
  render(ctx, state, particles);
}

let acc = 0;
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let guard = 0;
  while (acc >= STEP && guard < 5) {
    tick();
    acc -= STEP;
    guard += 1;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
