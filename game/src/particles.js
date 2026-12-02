// Particles: one pooled burst / popup-text system, allocated once. The
// world pushes events; main.js feeds them here; render draws them. No
// allocations per frame after startup, no rules live here.

export function createParticles() {
  const bursts = [];
  const popups = [];
  const MAX = 240;

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      if (bursts.length >= MAX) return;
      const a = Math.random() * Math.PI * 2;
      const s = (speed || 120) * (0.4 + Math.random() * 0.8);
      bursts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.4, age: 0, color, r: 2 + Math.random() * 3 });
    }
  }

  function popup(x, y, text, color) {
    popups.push({ x, y, text, color: color || '#f2f0ff', age: 0, life: 1.4 });
    if (popups.length > 12) popups.shift();
  }

  function feed(event) {
    const { type, x, y, text } = event;
    if (type === 'join') burst(x, y, '#ffe9a8', 3, 70);
    else if (type === 'bank') { burst(x, y, '#ffd23f', 18, 170); popup(x, y, text, '#ffd23f'); }
    else if (type === 'graze') popup(x, y, text, '#3fe0c5');
    else if (type === 'hit') { burst(x, y, '#ff5a3c', 22, 220); popup(x, y, text, '#ff5a3c'); }
    else if (type === 'potlost') { burst(x, y, '#ff5a3c', 14, 150); popup(x, y, text, '#ff5a3c'); }
    else if (type === 'sever') popup(x, y, text, '#ff9d9d');
    else if (type === 'fever') { burst(x, y, '#ffd23f', 30, 260); popup(x, y, text, '#ffd23f'); }
    else if (type === 'feverend') popup(x, y, text, '#9a97c4');
    else if (type === 'weakpoint') { burst(x, y, '#ffd23f', 24, 240); popup(x, y, text, '#ffd23f'); }
    else if (type === 'bosskill') popup(x, y, text, '#ffd23f');
    else if (type === 'nightclear') popup(x, y, text, '#3fe0c5');
    else if (type === 'alllit') popup(x, y, text, '#ffb347');
    else if (type === 'relit') popup(x, y, text, '#b388ff');
    else if (type === 'shield' || type === 'guard') popup(x, y, text, '#3fe0c5');
    else if (type === 'gust') popup(x, y, text, '#9a97c4');
    else if (type === 'gameover') burst(x, y, '#ff5a3c', 30, 260);
  }

  function update(dt) {
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age += dt;
      if (b.age >= b.life) { bursts.splice(i, 1); continue; }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vx *= 0.96;
      b.vy *= 0.96;
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.age += dt;
      p.y -= 34 * dt;
      if (p.age >= p.life) popups.splice(i, 1);
    }
  }

  function draw(ctx) {
    for (const b of bursts) {
      ctx.globalAlpha = Math.max(0, 1 - b.age / b.life);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px sans-serif';
    for (const p of popups) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  return { feed, update, draw };
}
