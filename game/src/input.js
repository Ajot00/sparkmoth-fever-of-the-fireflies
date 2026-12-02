// Input: keyboard + pointer steering, one job — turn browser events into a
// snapshot the world reads each frame. Edge flags (confirm / pause / mute /
// digit) are consumed once by main.js and then cleared, so a held key never
// double-fires. The autopilot writes virtualPointer; real mouse wins when
// the user moves it.

import { FIELD } from './config.js';

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pointer: { x: FIELD.w / 2, y: FIELD.h / 2 + 80, active: false },
    virtualPointer: null, // autopilot steering target, {x, y} or null
    confirm: false,
    pause: false,
    mute: false,
    digit: null,
    clicked: null, // {x, y} of the last click, consumed by main.js
  };

  function scaleEvent(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * FIELD.w,
      y: ((e.clientY - rect.top) / rect.height) * FIELD.h,
    };
  }

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    input.keys.add(k);
    if (k === ' ' || k === 'enter') input.confirm = true;
    if (k === 'p' || k === 'escape') input.pause = true;
    if (k === 'm') input.mute = true;
    if (k >= '1' && k <= '3') input.digit = Number(k);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.toLowerCase());
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.pointer.active = false;
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = scaleEvent(e);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    input.pointer.active = true;
    input.virtualPointer = null; // a real hand takes over from the autopilot
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = scaleEvent(e);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    input.pointer.active = true;
    input.virtualPointer = null;
    input.clicked = p;
    input.confirm = true;
  });

  // The steering target for this frame: real pointer, else the autopilot's.
  input.steerTarget = function steerTarget() {
    if (input.virtualPointer) return input.virtualPointer;
    if (input.pointer.active) return input.pointer;
    return null;
  };

  // Snapshot for one world step; clears the one-shot flags.
  input.consume = function consume() {
    const snap = {
      pointer: input.steerTarget(),
      keys: input.keys,
      confirm: input.confirm,
      pause: input.pause,
      mute: input.mute,
      digit: input.digit,
      clicked: input.clicked,
    };
    input.confirm = false;
    input.pause = false;
    input.mute = false;
    input.digit = null;
    input.clicked = null;
    return snap;
  };

  return input;
}
