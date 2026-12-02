// Audio: WebAudio synthesis only, no audio files. One job — a small synth
// for every game event (join pluck, bank chime that rises with the chain,
// graze tick, wasp buzz, hit thud, fever fanfare) plus a slow music-box
// loop. Lazy-init on the first user gesture; M toggles mute.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function tone(freq, dur, type, gain, when, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + (when || 0);
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain || 0.12, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // Music-box loop: a slow 8-note phrase in C major pentatonic, very quiet.
  const PHRASE = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0];
  function startMusic() {
    if (musicTimer || muted) return;
    ensure();
    musicTimer = setInterval(() => {
      if (muted) return;
      const f = PHRASE[musicStep % PHRASE.length];
      tone(f, 0.9, 'sine', 0.035);
      tone(f * 2, 0.5, 'sine', 0.012);
      musicStep += 1;
    }, 420);
  }

  return {
    unlock() {
      ensure();
      startMusic();
    },
    toggleMute() {
      muted = !muted;
      if (!muted) startMusic();
      return muted;
    },
    get muted() {
      return muted;
    },
    join(chainLen) {
      tone(520 + Math.min(chainLen, 12) * 32, 0.12, 'sine', 0.07);
    },
    bank(chainLen, fever) {
      const base = 660;
      for (let i = 0; i < 3; i++) tone(base * (1 + i * 0.25) * (fever ? 1.5 : 1), 0.22, 'triangle', 0.1, i * 0.06);
      if (chainLen >= 8) tone(1320, 0.4, 'sine', 0.08, 0.18);
    },
    graze() {
      tone(980, 0.08, 'square', 0.05);
    },
    buzz() {
      tone(140, 0.5, 'sawtooth', 0.06, 0, 90);
    },
    hit() {
      tone(180, 0.3, 'sawtooth', 0.16, 0, 60);
      tone(70, 0.35, 'sine', 0.18, 0, 40);
    },
    fever() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, i * 0.09));
    },
    weakpoint() {
      tone(1180, 0.18, 'square', 0.09);
      tone(1568, 0.25, 'square', 0.07, 0.08);
    },
    nightclear() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, i * 0.1));
    },
    gameover() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, i * 0.16));
    },
  };
}
