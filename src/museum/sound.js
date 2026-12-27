// Every sound is synthesised, so there are no audio files to load.
let ctx, out;
const ringing = [];
let muted = false;

export function unlock() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 0.5;
    out.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export function setMuted(m) {
  muted = m;
  if (out) out.gain.value = m ? 0 : 0.5;
}

function tone(t, dur, f0, f1, type, vol, band) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  f.type = 'bandpass'; f.frequency.value = band; f.Q.value = 1.2;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.2);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f).connect(g).connect(out);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(t, dur, freq, vol, q = 1) {
  const n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  s.connect(f).connect(g).connect(out);
  s.start(t);
}

export const sound = {
  plop(p = 1) { if (ctx) { const t = ctx.currentTime; tone(t, 0.16, 260 * p, 720 * p, 'sine', 0.8, 500 * p); noise(t, 0.4, 2200, 0.25, 0.6); } },
  clink(p = 1) { if (ctx) { const t = ctx.currentTime; tone(t, 0.18, 2100 * p, 2050 * p, 'triangle', 0.4, 2100 * p); tone(t, 0.1, 3300 * p, 3250 * p, 'sine', 0.25, 3300 * p); noise(t, 0.03, 3000, 0.4); } },
  thud() { if (ctx) { const t = ctx.currentTime; tone(t, 0.14, 150, 70, 'sine', 0.9, 120); noise(t, 0.06, 400, 0.4); } },
  pop(p = 1) { if (ctx) tone(ctx.currentTime, 0.09, 380 * p, 900 * p, 'sine', 0.6, 650 * p); },
  pour() { if (ctx) { const t = ctx.currentTime; for (let i = 0; i < 9; i++) { noise(t + i * 0.1, 0.16, 700 + i * 90, 0.2, 1.5); tone(t + i * 0.1, 0.08, 300 + i * 45, 420 + i * 55, 'sine', 0.22, 400 + i * 50); } } },
  drain() { if (ctx) { const t = ctx.currentTime; for (let i = 0; i < 8; i++) tone(t + i * 0.09, 0.09, 520 - i * 45, 330 - i * 28, 'sine', 0.5, 420 - i * 35); } },
  roll() { if (ctx) noise(ctx.currentTime, 0.09, 260, 0.3, 1.5); },
  chime() { if (ctx) [523, 659, 784].forEach((f, i) => tone(ctx.currentTime + i * 0.1, 0.4, f, f * 1.005, 'sine', 0.4, f)); },
  // a struck metal bar: its own note plus the higher note such bars have
  ring(f) {
    if (!ctx) return;
    const t = ctx.currentTime, g = ctx.createGain(); g.connect(out); g.gain.setValueAtTime(1, t);
    for (const [k, v, d] of [[1, 0.42, 2.4], [2.76, 0.12, 0.7]]) {
      const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = f * k;
      a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(v, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(a).connect(g); o.start(t); o.stop(t + d + 0.05);
    }
    ringing.push(g); if (ringing.length > 12) ringing.shift();
  },
  hush() { if (ctx) for (const g of ringing.splice(0)) g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); },
  whoosh(v = 1) { if (ctx) { noise(ctx.currentTime, 0.5, 420 + 320 * v, 0.16 * v + 0.05, 0.6); } },
  fizz() { if (ctx) noise(ctx.currentTime, 0.3, 4200, 0.16, 0.5); },
  boing(p = 1) { if (ctx) tone(ctx.currentTime, 0.13, 210 * p, 330 * p, 'triangle', 0.7, 280 * p); },
  buzz() { if (ctx) { const t = ctx.currentTime; for (const f of [205, 213]) tone(t, 0.32, f, f * 1.06, 'sawtooth', 0.16, 420); } },
  brush() { if (ctx) noise(ctx.currentTime, 0.16, 2600, 0.3, 0.7); },
  patter() { if (ctx) for (let i = 0; i < 3; i++) noise(ctx.currentTime + Math.random() * 0.12, 0.05, 1500 + Math.random() * 2500, 0.16, 1.5); },
  lub(p = 1) { if (ctx) { const t = ctx.currentTime; tone(t, 0.13, 92 * p, 58 * p, 'sine', 1, 90 * p); tone(t, 0.08, 190 * p, 120 * p, 'triangle', 0.3, 170 * p); } }, // the second tone is for tablets, whose speakers have no bass
  click() { if (ctx) noise(ctx.currentTime, 0.04, 1800, 0.7, 2); },
};
