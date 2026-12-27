// Every sound is synthesised, so there are no audio files to load.
let ctx, out;
let muted = false;

export function unlock() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } // no sound here: the zoo still works
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 0.5;
    out.connect(ctx.destination);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {}); // iPads also pause it when the screen locks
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
  // A plains zebra's yelping "kwa-ha-ha"
  bark(p = 1) {
    if (!ctx) return;
    let t = ctx.currentTime + 0.02;
    for (let i = 0; i < 3; i++) {
      tone(t, 0.17, 520 * p, 980 * p, 'sawtooth', 0.5, 1300 * p);
      noise(t, 0.12, 1800, 0.12);
      tone(t + 0.19, 0.13, 760 * p, 420 * p, 'sawtooth', 0.35, 900 * p);
      t += 0.4;
    }
  },
  roar(p = 1) {
    if (p > 1) return this.mew();
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    for (const [f, band, v] of [[95, 260, 0.9], [128, 520, 0.7], [62, 180, 0.8]]) {
      const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.8, t); o.frequency.linearRampToValueAtTime(f * 1.25, t + 0.35); o.frequency.linearRampToValueAtTime(f * 0.6, t + 1.5);
      l.frequency.value = 27; lg.gain.value = f * 0.16; l.connect(lg).connect(o.frequency);
      b.type = 'bandpass'; b.frequency.value = band; b.Q.value = 0.8;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.25); g.gain.linearRampToValueAtTime(0.0001, t + 1.55);
      o.connect(b).connect(g).connect(out); o.start(t); l.start(t); o.stop(t + 1.6); l.stop(t + 1.6);
    }
    noise(t + 0.1, 1.2, 420, 0.35, 0.7);
  },
  // a cub's tiny roar
  mew() {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    tone(t, 0.45, 520, 300, 'sawtooth', 0.45, 900);
    tone(t, 0.45, 780, 450, 'triangle', 0.3, 1200);
  },
  trumpet(p = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    for (const [k0, v] of [[1, 0.4], [1.5, 0.2], [2.01, 0.16]]) {
      const k = k0 * p;
      const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(330 * k, t); o.frequency.exponentialRampToValueAtTime(620 * k, t + 0.18); o.frequency.linearRampToValueAtTime(680 * k, t + 0.6); o.frequency.exponentialRampToValueAtTime(430 * k, t + 1.0);
      l.frequency.value = 32; lg.gain.value = 26; l.connect(lg).connect(o.frequency);
      b.type = 'bandpass'; b.frequency.value = 1100 * p; b.Q.value = 0.7;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.06); g.gain.setValueAtTime(v, t + 0.7); g.gain.linearRampToValueAtTime(0.0001, t + 1.02);
      o.connect(b).connect(g).connect(out); o.start(t); l.start(t); o.stop(t + 1.05); l.stop(t + 1.05);
    }
  },
  splash() { if (ctx) { const t = ctx.currentTime; noise(t, 1.1, 3200, 0.3, 0.6); noise(t + 0.3, 1.0, 1700, 0.22, 0.6); } },
  // A hippo's deep, wheezy laugh
  grunt(p = 1) {
    if (!ctx) return;
    let t = ctx.currentTime + 0.02;
    tone(t, 0.55, 95 * p, 150 * p, 'sawtooth', 0.9, 260 * p); noise(t, 0.4, 500 * p, 0.2);
    t += 0.6;
    for (let i = 0; i < 4; i++) {
      tone(t, 0.16, 130 * p, 78 * p, 'sawtooth', 0.9 - i * 0.12, 230 * p); noise(t, 0.1, 380 * p, 0.2);
      t += 0.24;
    }
  },
  // Rhinos huff and snort; a calf squeaks
  snort(p = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    if (p > 1) { tone(t, 0.3, 700, 1150, 'triangle', 0.5, 1000); tone(t + 0.36, 0.35, 1150, 620, 'triangle', 0.5, 950); return; }
    for (const [at, dur, v] of [[0, 0.3, 0.7], [0.42, 0.24, 0.6], [0.85, 0.6, 0.9]]) {
      noise(t + at, dur, 620, v, 0.8); noise(t + at, dur * 0.7, 1700, v * 0.35, 0.8);
      tone(t + at, dur, 88, 58, 'sawtooth', v * 0.8, 170);
    }
  },
  // A gazelle's small, nasal "meh"
  bleat(p = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    for (let i = 0; i < 6; i++) tone(t + i * 0.065, 0.075, 430 * p, (i < 5 ? 400 : 300) * p, 'sawtooth', 0.5 - i * 0.05, 1050 * p);
  },
  // Flamingos honk rather like geese; chicks cheep
  honk(p = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    if (p > 1) { for (let i = 0; i < 3; i++) tone(t + i * 0.17, 0.11, 1900, 2700, 'triangle', 0.4, 2300); return; }
    for (const [at, f] of [[0, 330], [0.2, 400], [0.42, 350], [0.6, 420]]) { tone(t + at, 0.16, f, f * 0.78, 'sawtooth', 0.6, 900); tone(t + at, 0.14, f * 1.5, f * 1.2, 'square', 0.16, 1500); }
  },
  // Father ostriches boom with their beaks shut: "boo, boo, boooo"; chicks chirrup
  boom(p = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    if (p > 1) { for (let i = 0; i < 5; i++) tone(t + i * 0.1, 0.09, 1500 + (i % 2) * 300, 2200, 'triangle', 0.35, 1900); return; }
    for (const [at, dur, f] of [[0, 0.32, 135], [0.45, 0.32, 140], [0.9, 1.3, 150]]) {
      tone(t + at, dur, f, f * 0.82, 'sine', 1, f); tone(t + at, dur, f * 2, f * 1.64, 'triangle', 0.5, f * 2); tone(t + at, dur, f * 3, f * 2.46, 'sine', 0.15, f * 3);
    }
  },
  // Warthogs grunt softly to each other; piglets squeal
  oink(p = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    if (p > 1) { for (const [at, d] of [[0, 0.16], [0.2, 0.14], [0.4, 0.3]]) tone(t + at, d, 620, 1050, 'sawtooth', 0.35, 1500); return; }
    for (const [at, d, v] of [[0, 0.13, 0.8], [0.2, 0.11, 0.7], [0.38, 0.12, 0.8], [0.62, 0.3, 1]]) { tone(t + at, d, 125, 92, 'sawtooth', v, 420); noise(t + at, d, 760, v * 0.45, 1.5); }
  },
  // Meerkats chirp and peep, then bark when they are on guard
  chirp(p = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02, k = p > 1 ? 1.35 : 1;
    for (let i = 0; i < 4; i++) tone(t + i * 0.13, 0.08, 1150 * k, 1650 * k, 'triangle', 0.4, 1500 * k);
    for (const at of [0.62, 0.84]) { tone(t + at, 0.1, 760 * k, 480 * k, 'sawtooth', 0.45, 1100 * k); noise(t + at, 0.06, 1400 * k, 0.25, 1); }
  },
  // Crocodiles rumble so low that you feel it; hatchlings chirp "umph, umph"
  rumble(p = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    if (p > 1) { for (let i = 0; i < 4; i++) tone(t + i * 0.2, 0.12, 520, 330, 'triangle', 0.5, 600); return; }
    tone(t, 1.5, 62, 48, 'sawtooth', 1, 150); tone(t, 1.5, 93, 74, 'triangle', 0.5, 180); noise(t + 0.1, 1.3, 240, 0.35, 0.8);
    noise(t + 1.5, 0.7, 2600, 0.2, 0.6);
  },
  // Dolphins whistle up and down, then click so fast that it buzzes
  dolphin(p = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    for (const [at, d, a, b] of [[0, 0.22, 4200, 7600], [0.22, 0.24, 7600, 4800], [0.5, 0.3, 4600, 8600]]) tone(t + at, d, a * p * 0.62, b * p * 0.62, 'sine', 0.3, 3800 * p);
    for (let i = 0; i < 26; i++) noise(t + 0.95 + i * (0.034 - i * 0.0008), 0.014, 3600 + i * 60, 0.45, 2.5);
  },
  // An orca's call: a creaking wail that jumps up at the end
  orca(p = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    for (const [k, v, type] of [[1, 0.4, 'sawtooth'], [2.02, 0.22, 'triangle']]) { tone(t, 0.62, 620 * p * k, 760 * p * k, type, v, 1500 * p); tone(t + 0.55, 0.42, 760 * p * k, 1500 * p * k, type, v, 2100 * p); }
    for (let i = 0; i < 9; i++) noise(t + 1.15 + i * 0.07, 0.02, 1900, 0.4, 2);
  },
  // White whales chirp, trill and squeak: sea canaries
  beluga(p = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    for (let i = 0; i < 5; i++) tone(t + i * 0.09, 0.08, (1500 + (i % 2) * 500) * p, (2100 + (i % 2) * 400) * p, 'triangle', 0.35, 1900 * p);
    tone(t + 0.55, 0.4, 1200 * p, 2700 * p, 'sine', 0.35, 1900 * p); tone(t + 0.98, 0.35, 2500 * p, 1300 * p, 'sine', 0.35, 1800 * p);
    for (let i = 0; i < 8; i++) tone(t + 1.4 + i * 0.05, 0.045, 1900 * p, 1700 * p, 'square', 0.12, 2000 * p);
  },
  // Sea lions bark, over and over
  sealion(p = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    for (const at of [0, 0.34, 0.68, 1.02]) { tone(t + at, 0.2, 430 * p, 300 * p, 'sawtooth', 0.6, 850 * p); tone(t + at, 0.18, 217 * p, 152 * p, 'square', 0.3, 600 * p); noise(t + at, 0.14, 1100 * p, 0.22, 1.2); }
  },
  swish() { if (ctx) { const t = ctx.currentTime; noise(t, 0.5, 420, 0.5, 0.7); noise(t + 0.35, 0.5, 340, 0.45, 0.7); } },
  blow(big = 3) { if (ctx) { const t = ctx.currentTime, k = Math.min(1, big / 6); noise(t, 0.35 + k * 0.5, 1500 - k * 700, 0.22 + k * 0.25, 0.5); } },
  slurp() { if (ctx) { const t = ctx.currentTime; noise(t, 0.2, 900, 0.5, 2); tone(t + 0.05, 0.22, 240, 780, 'sine', 0.5, 480); } },
  // toys: a kicked ball, a bouncing ball, cardboard, shiny discs
  thump() { if (ctx) { const t = ctx.currentTime; tone(t, 0.22, 150, 70, 'sine', 1, 120); noise(t, 0.07, 700, 0.5, 1); } },
  bounce(k = 1) { if (ctx) tone(ctx.currentTime, 0.18, 210, 120, 'sine', 0.2 + 0.6 * k, 180); },
  rustle() { if (ctx) { const t = ctx.currentTime; for (let i = 0; i < 4; i++) noise(t + i * 0.06 + Math.random() * 0.03, 0.07, 1500 + Math.random() * 1800, 0.35, 0.8); } },
  ting(i = 0) { if (ctx) { const t = ctx.currentTime, f = [1568, 1760, 2093, 2349][i]; tone(t, 0.7, f, f * 0.998, 'sine', 0.35, f); tone(t, 0.35, f * 2.4, f * 2.39, 'sine', 0.14, f * 2.4); } },
  scrub() { if (ctx) noise(ctx.currentTime, 0.12, 2200 + Math.random() * 1400, 0.22, 1.5); },
  pop() { if (ctx) tone(ctx.currentTime, 0.1, 420, 900, 'sine', 0.35, 700); },
  nope() { if (ctx) { const t = ctx.currentTime; tone(t, 0.16, 330, 300, 'triangle', 0.4, 320); tone(t + 0.2, 0.24, 262, 230, 'triangle', 0.4, 260); } },
  shutter() { if (ctx) { const t = ctx.currentTime; noise(t, 0.04, 3200, 0.7, 1); noise(t + 0.09, 0.06, 1800, 0.6, 1); } },
  peck() { if (ctx) { const t = ctx.currentTime; noise(t, 0.035, 2900, 0.6, 3); noise(t + 0.01, 0.05, 700, 0.5, 2); } },
  gulp() { if (ctx) { const t = ctx.currentTime; tone(t, 0.16, 210, 420, 'sine', 0.5, 350); } },
  sip() { if (ctx) { const t = ctx.currentTime; for (let i = 0; i < 3; i++) noise(t + i * 0.09, 0.06, 1300 + i * 350, 0.2, 2.5); } },
  // Giraffes are quiet; they hum softly.
  hum(p = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    [[150, 0.55], [300, 0.22], [450, 0.1]].forEach(([f0, v]) => {
      const f = f0 * p;
      const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f * 0.92, t); o.frequency.linearRampToValueAtTime(f * 1.12, t + 0.6); o.frequency.linearRampToValueAtTime(f * 0.88, t + 1.4);
      l.frequency.value = 5.5; lg.gain.value = f * 0.02; l.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.25); g.gain.linearRampToValueAtTime(0.0001, t + 1.45);
      o.connect(g).connect(out); o.start(t); l.start(t); o.stop(t + 1.5); l.stop(t + 1.5);
    });
  },
  munch() { if (ctx) { const t = ctx.currentTime; noise(t, 0.09, 2400, 0.7); noise(t + 0.11, 0.07, 1500, 0.5); } },
  crunch() { if (ctx) { const t = ctx.currentTime; noise(t, 0.12, 900, 0.9, 0.7); noise(t + 0.05, 0.2, 2400, 0.4, 0.7); noise(t + 0.16, 0.14, 1200, 0.5, 0.8); } },
  wade() { if (ctx) { const t = ctx.currentTime; noise(t, 0.22, 850, 0.22, 0.8); noise(t + 0.06, 0.2, 1900, 0.1, 0.8); } },
  clop(run) { if (ctx) noise(ctx.currentTime, 0.05, run ? 420 : 320, run ? 0.6 : 0.22, 3); },
  sparkle() { if (ctx) [784, 988, 1175, 1568].forEach((f, i) => tone(ctx.currentTime + i * 0.08, 0.35, f, f * 1.01, 'sine', 0.35, f)); },
};
