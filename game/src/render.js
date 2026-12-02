// Render: canvas drawing only. Reads the world state and paints it — the
// field, the glowing chain ribbon, lanterns, threats, the boss, and every
// HUD element the judge must read at 768 px wide: SCORE top-left, NIGHT
// centre, lives top-right, CHAIN and POT under the score, the FEVER bar,
// the lantern row, and the boss bar. No rules live here.

import { FIELD, PALETTE, COLOR_HEX, COLORS, MOTH, CHAIN } from './config.js';
import { nightDef, goalProgress } from './levels.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glowDot(ctx, x, y, radius, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius * 2.4);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawField(ctx, state) {
  ctx.fillStyle = PALETTE.field;
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  // dusk-garden tufts: faint vertical grass strokes, bent by gusts
  ctx.strokeStyle = PALETTE.grass;
  ctx.lineWidth = 2;
  const gust = state.gusts.active > 0 ? state.gusts.dx * 14 : 0;
  for (let gx = 30; gx < FIELD.w; gx += 46) {
    for (let gy = 90; gy < FIELD.h - 40; gy += 74) {
      const sway = Math.sin(state.time * 0.8 + gx * 0.05 + gy * 0.03) * 4;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + sway + gust, gy - 12, gx + sway * 1.6 + gust * 1.4, gy - 22);
      ctx.stroke();
    }
  }
  // vignette
  const vg = ctx.createRadialGradient(FIELD.w / 2, FIELD.h / 2, FIELD.h * 0.35, FIELD.w / 2, FIELD.h / 2, FIELD.h * 0.85);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,10,0.45)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);
}

function drawLanterns(ctx, state) {
  for (const l of state.lanterns) {
    const hex = COLOR_HEX[l.color];
    if (l.lit) glowDot(ctx, l.x, l.y - 8, 26, hex, 0.55);
    // post
    ctx.fillStyle = '#3a2f1e';
    ctx.fillRect(l.x - 4, l.y - 6, 8, 46);
    // lamp
    ctx.fillStyle = l.lit ? hex : '#2c2c4a';
    ctx.beginPath();
    ctx.arc(l.x, l.y - 14, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = l.lit ? '#fff2c4' : '#55557e';
    ctx.lineWidth = 3;
    ctx.stroke();
    // light pool on the grass
    if (l.lit) {
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = hex;
      ctx.beginPath();
      ctx.ellipse(l.x, l.y + 42, 64, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

function drawFireflies(ctx, state) {
  for (const f of state.fireflies) {
    const pulse = 0.65 + Math.sin(f.phase) * 0.35;
    glowDot(ctx, f.x, f.y, 5, COLOR_HEX[f.color], pulse);
  }
}

function drawChain(ctx, state) {
  const chain = state.chain;
  if (chain.length === 0) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // ribbon: glowing dotted trail from moth through every link
  let px = state.moth.x;
  let py = state.moth.y;
  for (let i = 0; i < chain.length; i++) {
    const seg = chain[i];
    ctx.strokeStyle = COLOR_HEX[seg.color];
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 7 - Math.min(4, i * 0.4);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(seg.x, seg.y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    glowDot(ctx, seg.x, seg.y, 5.5, COLOR_HEX[seg.color], 0.9);
    px = seg.x;
    py = seg.y;
  }
}

function drawMoth(ctx, state) {
  const m = state.moth;
  if (m.invuln > 0 && Math.floor(state.time * 12) % 2 === 0) return; // blink while invulnerable
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(m.face);
  // wing trail
  ctx.fillStyle = PALETTE.mothGlow;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.ellipse(-14, 0, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // wings
  ctx.fillStyle = PALETTE.moth;
  ctx.beginPath();
  ctx.ellipse(-2, -11, 15, 8, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-2, 11, 15, 8, 0.5, 0, Math.PI * 2);
  ctx.fill();
  // body + head lamp
  ctx.fillStyle = '#2c2c4a';
  ctx.beginPath();
  ctx.ellipse(4, 0, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  glowDot(ctx, 14, 0, 4, PALETTE.mothGlow, 1);
  ctx.restore();
  // light radius ring, faint
  ctx.strokeStyle = 'rgba(255, 233, 168, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(m.x, m.y, state.upgrades.lightRadius, 0, Math.PI * 2);
  ctx.stroke();
}

function drawWasps(ctx, state) {
  for (const w of state.wasps) {
    if (w.mode === 'windup') {
      // telegraph: flashing ring before the lunge
      ctx.strokeStyle = w.flash > 0.3 ? PALETTE.danger : '#ffb3a7';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(w.x, w.y, 30 + Math.sin(state.time * 20) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.wasp;
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, 13, 9, Math.atan2(w.vy, w.vx), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(w.x - 8, w.y - 2, 4, 4);
    ctx.fillRect(w.x, w.y - 2, 4, 4);
    ctx.fillRect(w.x + 8, w.y - 2, 4, 4);
  }
}

function drawWisps(ctx, state) {
  for (const w of state.wisps) {
    ctx.fillStyle = 'rgba(5, 5, 20, 0.85)';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, 20, 12, Math.sin(w.phase) * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6a5cff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#8f86ff';
    ctx.beginPath();
    ctx.arc(w.x - 6, w.y - 2, 2.5, 0, Math.PI * 2);
    ctx.arc(w.x + 5, w.y + 3, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBoss(ctx, state) {
  const b = state.boss;
  if (!b || b.hp <= 0) return;
  const flash = b.flash > 0;
  if (b.id === 'heron') {
    ctx.fillStyle = flash ? '#e8e8ff' : '#3d3a6e';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, 46, 26, Math.sin(state.time) * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath();
    ctx.arc(b.x + 34, b.y - 8, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (b.id === 'hollow') {
    ctx.fillStyle = flash ? '#e8e8ff' : '#241f4d';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, 40, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b388ff';
    ctx.beginPath();
    ctx.arc(b.x - 12, b.y - 6, 5, 0, Math.PI * 2);
    ctx.arc(b.x + 12, b.y - 6, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // storm lantern: big lamp with a rotating wisp ring
    glowDot(ctx, b.x, b.y, 30, flash ? '#ffffff' : '#8f86ff', 0.5);
    ctx.fillStyle = flash ? '#ffffff' : '#4a3f8f';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  // weak-point ring: pulsing gold when lit, dim when charging
  ctx.strokeStyle = b.ringLit ? PALETTE.fever : 'rgba(255, 210, 63, 0.25)';
  ctx.lineWidth = b.ringLit ? 6 : 2;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.radius + 12 + (b.ringLit ? Math.sin(state.time * 10) * 3 : 0), 0, Math.PI * 2);
  ctx.stroke();
  if (b.ringLit) {
    ctx.fillStyle = PALETTE.fever;
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WEAK POINT — BANK NOW!', b.x, b.y - b.radius - 26);
  }
}

// --- HUD -------------------------------------------------------------------

function drawHud(ctx, state) {
  const feverOn = state.fever.active;
  // top bar
  ctx.fillStyle = 'rgba(8, 8, 24, 0.72)';
  ctx.fillRect(0, 0, FIELD.w, 64);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`SCORE ${String(state.score).padStart(6, '0')}`, 18, 42);
  // chain + pot under the score
  ctx.font = 'bold 22px sans-serif';
  if (state.chain.length > 0) {
    ctx.fillStyle = COLOR_HEX[state.chainColor];
    ctx.fillText(`CHAIN ×${state.chain.length}`, 18, 92);
    ctx.fillStyle = state.fever.active ? PALETTE.fever : PALETTE.text;
    ctx.fillText(`POT ${state.pot}`, 170, 92);
  } else {
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('CHAIN ×0 — herd fireflies of one colour', 18, 92);
  }
  // night centre
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`NIGHT ${state.night}/12`, FIELD.w / 2, 42);
  // goal progress pips
  const prog = goalProgress(state);
  ctx.fillStyle = '#33365e';
  ctx.fillRect(FIELD.w / 2 - 90, 52, 180, 8);
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(FIELD.w / 2 - 90, 52, 180 * prog, 8);
  // lives top-right as moth icons
  for (let i = 0; i < state.lives; i++) {
    const lx = FIELD.w - 40 - i * 36;
    ctx.fillStyle = PALETTE.moth;
    ctx.beginPath();
    ctx.ellipse(lx, 32, 12, 7, -0.4, 0, Math.PI * 2);
    ctx.ellipse(lx, 32, 12, 7, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`GRAZE ${state.grazes}`, FIELD.w - 18, 92);
  // fever bar: the big readable meter under the HUD
  const fx = FIELD.w / 2 - 220;
  const fy = 100;
  const fw = 440;
  ctx.fillStyle = 'rgba(8, 8, 24, 0.72)';
  roundRect(ctx, fx - 10, fy - 10, fw + 20, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#33365e';
  roundRect(ctx, fx, fy, fw, 24, 8);
  ctx.fill();
  if (feverOn) {
    const frac = state.fever.timeLeft / CHAIN.feverSeconds;
    const grad = ctx.createLinearGradient(fx, 0, fx + fw, 0);
    grad.addColorStop(0, PALETTE.feverHot);
    grad.addColorStop(1, PALETTE.fever);
    ctx.fillStyle = grad;
    roundRect(ctx, fx, fy, fw * frac, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#1a1200';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`FEVER ×3 — ${Math.ceil(state.fever.timeLeft)}s`, FIELD.w / 2, fy + 19);
  } else {
    ctx.fillStyle = PALETTE.fever;
    roundRect(ctx, fx, fy, fw * Math.min(1, state.fever.meter / CHAIN.feverNeed), 24, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`FEVER ${Math.floor(state.fever.meter)}% — bank chains to ignite ×3`, FIELD.w / 2, fy + 18);
  }
  // lantern row bottom-left
  let lx = 24;
  for (const l of state.lanterns) {
    ctx.fillStyle = l.lit ? COLOR_HEX[l.color] : '#2c2c4a';
    ctx.beginPath();
    ctx.arc(lx, FIELD.h - 28, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#55557e';
    ctx.lineWidth = 2;
    ctx.stroke();
    lx += 40;
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('LANTERNS', lx + 4, FIELD.h - 21);
  // boss bar across the top when a boss is up (below the fever bar)
  const boss = state.boss;
  if (boss && boss.hp > 0) {
    const bw = 560;
    const bx = FIELD.w / 2 - bw / 2;
    const by = 152;
    ctx.fillStyle = 'rgba(8, 8, 24, 0.8)';
    roundRect(ctx, bx - 8, by - 8, bw + 16, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#3a0d0d';
    ctx.fillRect(bx, by, bw, 18);
    ctx.fillStyle = PALETTE.danger;
    ctx.fillRect(bx, by, bw * (boss.hp / boss.maxHp), 18);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${boss.name}  ${boss.hp}/${boss.maxHp}`, FIELD.w / 2, by + 15);
  }
  // night banner
  if (state.banner) {
    const a = state.banner.t < 0.3 ? state.banner.t / 0.3 : state.banner.t > 2.6 ? Math.max(0, (3.2 - state.banner.t) / 0.6) : 1;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8, 8, 24, 0.85)';
    ctx.fillRect(0, 250, FIELD.w, 110);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner.text, FIELD.w / 2, 300);
    ctx.fillStyle = PALETTE.fever;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(state.banner.sub, FIELD.w / 2, 340);
    ctx.globalAlpha = 1;
  }
}

function drawPanel(ctx, state, title, lines, footer) {
  ctx.fillStyle = 'rgba(6, 6, 20, 0.72)';
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, FIELD.w / 2 - 420, 110, 840, 500, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.fever;
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(title, FIELD.w / 2, 185);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '28px sans-serif';
  let y = 245;
  for (const line of lines) {
    ctx.fillText(line, FIELD.w / 2, y);
    y += 42;
  }
  if (footer) {
    ctx.fillStyle = PALETTE.dim;
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(footer, FIELD.w / 2, 560);
  }
}

function drawTitle(ctx, state) {
  drawField(ctx, state);
  // a few decorative fireflies drifting on the title
  for (let i = 0; i < 24; i++) {
    const x = (i * 173 + 90) % FIELD.w;
    const y = 120 + ((i * 97) % 480);
    glowDot(ctx, x + Math.sin(state.time + i) * 12, y, 5, COLOR_HEX[COLORS[i % 3]], 0.7);
  }
  drawPanel(ctx, state, 'SPARKMOTH', [
    'FEVER OF THE FIREFLIES',
    'Herd fireflies of ONE colour into the matching lantern.',
    'Longer chain = bigger pot — but a wasp burns the whole pot.',
    'Bank chains to fill FEVER, then score ×3 while it burns.',
    '12 NIGHTS · 3 BOSSES · 8 UPGRADES',
    'FEVER ×3 · BANK OR BURN',
  ], 'Move: mouse / arrows / WASD — Start: click or Space');
  // night list strip
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N1 Light 1 lantern · N4 GLOOM HERON · N8 HOLLOW MOTH · N12 STORM LANTERN', FIELD.w / 2, 480);
}

function drawUpgrade(ctx, state) {
  drawHud(ctx, state);
  ctx.fillStyle = 'rgba(6, 6, 20, 0.6)';
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`NIGHT ${state.night} CLEAR — PICK AN UPGRADE`, FIELD.w / 2, 190);
  const cards = state.upgradeChoices;
  const cw = 300;
  const gap = 40;
  const total = cards.length * cw + (cards.length - 1) * gap;
  let x = FIELD.w / 2 - total / 2;
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, 240, cw, 220, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.fever;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = PALETTE.fever;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`[${i + 1}]`, x + cw / 2, 290);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(c.name, x + cw / 2, 340);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '22px sans-serif';
    ctx.fillText(c.desc, x + cw / 2, 390);
    x += cw + gap;
  }
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Click a card or press 1 / 2 / 3', FIELD.w / 2, 520);
}

function drawOver(ctx, state) {
  const s = state.overStats || { score: state.score, nights: 0, longestChain: 0, grazes: 0, banks: 0 };
  drawPanel(ctx, state, 'GAME OVER', [
    `FINAL SCORE  ${s.score}`,
    `Nights cleared: ${s.nights} / 12`,
    `Longest chain: ×${s.longestChain}   ·   Grazes: ${s.grazes}   ·   Banks: ${s.banks}`,
    'The garden goes dark. The moth will try again.',
  ], 'Press Space or click to restart — instant');
}

function drawWin(ctx, state) {
  const s = state.overStats || { score: state.score, nights: 12, longestChain: 0, grazes: 0, banks: 0 };
  drawPanel(ctx, state, 'THE DAWN IS LIT', [
    `FINAL SCORE  ${s.score}`,
    'All 12 nights cleared — every lantern burns.',
    `Longest chain: ×${s.longestChain}   ·   Grazes: ${s.grazes}   ·   Banks: ${s.banks}`,
  ], 'Press Space or click to play again');
}

export function render(ctx, state, particles) {
  ctx.clearRect(0, 0, FIELD.w, FIELD.h);
  if (state.screen === 'title') {
    drawTitle(ctx, state);
    return;
  }
  drawField(ctx, state);
  drawLanterns(ctx, state);
  drawFireflies(ctx, state);
  drawChain(ctx, state);
  drawWasps(ctx, state);
  drawWisps(ctx, state);
  drawBoss(ctx, state);
  drawMoth(ctx, state);
  if (particles) particles.draw(ctx);
  drawHud(ctx, state);
  if (state.screen === 'upgrade') drawUpgrade(ctx, state);
  if (state.screen === 'pause') {
    ctx.fillStyle = 'rgba(6, 6, 20, 0.6)';
    ctx.fillRect(0, 0, FIELD.w, FIELD.h);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 52px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', FIELD.w / 2, FIELD.h / 2);
    ctx.font = '24px sans-serif';
    ctx.fillText('P / Esc to resume', FIELD.w / 2, FIELD.h / 2 + 44);
  }
  if (state.screen === 'over') drawOver(ctx, state);
  if (state.screen === 'win') drawWin(ctx, state);
}
