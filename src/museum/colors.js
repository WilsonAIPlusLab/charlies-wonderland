import * as THREE from 'three';
import { box, card, glass, matte, mesh, metal, rock, table, touchBox, wood } from './things.js';

// Paint mixing the way paint does it: red + yellow = orange, not the way screens mix light.
const TOP = 0.8, R = 0.5, H = 0.92, POUR = 0.13, FULL = 6;
const POTS = [
  { name: 'red', color: '#e5262f', x: -1.05, z: 0.35, dir: [1, 0] },
  { name: 'yellow', color: '#ffd21c', x: 0, z: 0.85, dir: [0, 1] },
  { name: 'blue', color: '#1f5fd6', x: 1.05, z: 0.35, dir: [-1, 0] },
];
// corners of the paint cube, indexed by red + 2 * yellow + 4 * blue
const CUBE = ['#ffffff', '#e5262f', '#ffd21c', '#ff8416', '#1f5fd6', '#7a35b5', '#2fa344', '#6b4426'].map((h) => new THREE.Color(h).convertLinearToSRGB());
export function mixPaint(parts, out) {
  const top = Math.max(...parts, 1e-6), k = parts.map((v) => v / top);
  out.setRGB(0, 0, 0);
  CUBE.forEach((c, i) => {
    const w = k.reduce((m, v, j) => m * (i & (1 << j) ? v : 1 - v), 1);
    out.r += c.r * w; out.g += c.g * w; out.b += c.b * w;
  });
  return out.convertSRGBToLinear();
}
const RESULT = { 3: ['orange', 'Red and yellow make orange!', '#ff8416'], 5: ['purple', 'Red and blue make purple!', '#7a35b5'], 6: ['green', 'Yellow and blue make green!', '#2fa344'] };

const telling = () => document.body.classList.contains('telling');
const Cap = (s) => s[0].toUpperCase() + s.slice(1);
/* a paper label that goes right round a tin */
function wrap(r, h, text, color) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 1024, 160); g.fillStyle = color; g.fillRect(0, 0, 1024, 30); g.fillRect(0, 130, 1024, 30);
  g.fillStyle = '#2b2440'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 82px Fredoka, sans-serif'; for (const x of [0, 512, 1024]) g.fillText(text, x, 83);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true, Math.PI), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
}
/* a cave wall with a horse, dots and hands, in the red, yellow and black that the first painters had */
function cave(g, W, H) {
  const bg = g.createRadialGradient(W * 0.45, H * 0.4, H * 0.1, W * 0.5, H * 0.5, W * 0.65); bg.addColorStop(0, '#efd9ae'); bg.addColorStop(0.6, '#d3b07c'); bg.addColorStop(1, '#8d6a47'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1500; i++) { g.fillStyle = i % 2 ? '#6b4a2c12' : '#fff3d416'; g.beginPath(); g.ellipse(Math.random() * W, Math.random() * H, 4 + Math.random() * 34, 2 + Math.random() * 9, Math.random() * 3, 0, 7); g.fill(); }
  g.save(); g.translate(W * 0.1, H * 0.12); g.scale(H / 560, H / 560); g.lineJoin = g.lineCap = 'round';
  const horse = new Path2D('M92 130 C120 96 150 84 176 60 C182 48 190 44 194 62 C232 92 252 128 286 142 C350 160 430 138 492 150 C530 158 548 186 550 226 C552 262 540 282 536 306 L546 344 L538 398 L516 398 L516 350 L498 304 C480 296 474 288 462 284 C410 306 340 306 292 290 L290 344 L296 398 L272 398 L264 346 L252 292 C226 268 212 226 192 184 C170 186 146 186 126 182 C106 186 78 170 92 130 Z');
  const back = new Path2D('M470 286 L464 340 L474 396 L454 396 L446 342 L440 290 Z M318 294 L322 344 L336 392 L316 394 L304 346 L298 292 Z');
  g.fillStyle = '#8d4a25'; g.fill(back); g.fillStyle = '#b5532a'; g.fill(horse); g.save(); g.clip(horse); const belly = g.createLinearGradient(0, 200, 0, 400); belly.addColorStop(0, '#dca04a00'); belly.addColorStop(0.45, '#e3b04fdd'); belly.addColorStop(1, '#4a2a1cee'); g.fillStyle = belly; g.fillRect(60, 180, 520, 230); g.restore();
  g.strokeStyle = '#2a1c16'; g.lineWidth = 6; g.stroke(horse); g.stroke(back);
  g.lineWidth = 17; g.stroke(new Path2D('M194 66 C228 92 250 124 284 140')); g.lineWidth = 12; g.stroke(new Path2D('M546 200 C582 220 584 280 572 330')); g.fillStyle = '#2a1c16'; g.beginPath(); g.arc(142, 126, 7, 0, 7); g.fill(); g.restore();
  const hand = (x, y, s, color, turn) => { // paint blown round a real hand leaves its shape behind
    g.save(); g.translate(x, y); g.rotate(turn); g.scale(s, s); for (let i = 0; i < 420; i++) { const a = Math.random() * 7, d = Math.sqrt(Math.random()) * 92; g.globalAlpha = 0.35 * (1 - d / 100); g.fillStyle = color; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d - 8, 9, 0, 7); g.fill(); } g.globalAlpha = 1;
    g.fillStyle = g.strokeStyle = '#ecd6ab'; g.lineCap = 'round'; g.beginPath(); g.ellipse(0, 18, 25, 29, 0, 0, 7); g.fill(); g.lineWidth = 13; for (const [a, b, c, d] of [[-17, 4, -27, -36], [-6, 0, -9, -52], [6, 0, 9, -50], [17, 6, 26, -34], [18, 24, 45, 2]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); } g.restore();
  };
  hand(W * 0.76, H * 0.3, H / 430, '#a63a1c', -0.12); hand(W * 0.9, H * 0.42, H / 500, '#c98a22', 0.16);
}

const blob = (g, x, y, r, color) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = color; g.fill(); };

export function createColors({ sound, say }) {
  const root = new THREE.Group();
  root.add(table(3, 2, TOP, 0.25));

  const jar = mesh(new THREE.CylinderGeometry(R, R, H, 56, 1, true), glass('#eaf7ff', 0.07), 0, TOP + H / 2 + 0.02, 0); jar.castShadow = false; jar.renderOrder = 3;
  const lip = mesh(new THREE.TorusGeometry(R, 0.022, 12, 56).rotateX(Math.PI / 2), matte('#eefaff', 0.15), 0, TOP + H + 0.02, 0);
  const base = mesh(new THREE.CylinderGeometry(R + 0.04, R + 0.06, 0.05, 56), matte('#eefaff', 0.2), 0, TOP + 0.025, 0);
  const paintMat = matte('#ffffff', 0.62), paint = mesh(new THREE.CylinderGeometry(R - 0.025, R - 0.025, 1, 56).translate(0, 0.5, 0), paintMat, 0, TOP + 0.05, 0);
  root.add(jar, lip, base, paint);
  const stick = new THREE.Group(), oak = wood('#c98d4e'); stick.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.2, 20).translate(0, 0.6, 0), oak), mesh(new THREE.SphereGeometry(0.06, 24, 16).scale(1, 1.5, 0.35), oak, 0, 0.05, 0)); root.add(stick); let stir = 0, turn = 0;

  /* a board that keeps a note of what was mixed: this and this make that */
  const board = new THREE.Group(); root.add(board);
  board.add(box(2.5, 0.86, 0.06, '#ffffff', 0, TOP + 1.42, -0.66, 0.03), box(0.09, 1.2, 0.05, oak, -1, TOP + 0.6, -0.68, 0.02), box(0.09, 1.2, 0.05, oak, 1, TOP + 0.6, -0.68, 0.02));
  const cards = [3, 6, 5].map((key, i) => {
    const pair = POTS.filter((_, j) => key & (1 << j)), draw = (on) => (g, w, h) => {
      pair.forEach((c, j) => blob(g, w / 2 + (j ? 46 : -46), h * 0.2, 36, c.color));
      if (on) return blob(g, w / 2, h * 0.68, 66, RESULT[key][2]);
      g.beginPath(); g.arc(w / 2, h * 0.68, 62, 0, 7); g.lineWidth = 7; g.setLineDash([15, 14]); g.strokeStyle = '#b9bccb'; g.stroke();
    };
    const off = card(0.72, 0.72, draw(false)), on = card(0.72, 0.72, draw(true));
    for (const m of [off, on]) { m.position.set((i - 1) * 0.78, TOP + 1.42, -0.62); board.add(m); }
    on.visible = false; return { key, on, off, pop: 1 };
  });

  /* the story's picture: a painted cave wall, and the rocks the paint came from */
  const wall = new THREE.Group(); wall.add(box(2.5, 1.5, 0.08, wood('#8a5a34'), 0, 0, -0.05, 0.04)); const painting = card(2.36, 1.36, cave, 720); wall.add(painting);
  const bits = [['#a83a22', -0.72, 0.15, 3], ['#d89a2b', -0.24, 0.14, 8], ['#26211f', 0.22, 0.11, 5], ['#2447b8', 0.72, 0.17, 12]].map(([c, x, s, seed]) => { const m = rock(s, c, seed); m.position.set(x, -0.6, 0.16); wall.add(m); return m; });
  const flecks = new THREE.Group(), gold = metal('#e8bf4a', 0.3); for (let i = 0; i < 16; i++) { const a = i * 2.4, b = 0.25 + (i % 5) * 0.2; flecks.add(mesh(new THREE.SphereGeometry(0.008, 8, 6), gold, Math.cos(a) * Math.sin(b) * 0.165, Math.sin(a) * Math.sin(b) * 0.15, Math.cos(b) * 0.165)); } bits[3].add(flecks);
  wall.position.set(0, TOP + 0.95, 1.05); wall.rotation.x = -0.18; wall.visible = false; root.add(wall); let wallGoal = 0, wallNow = 0, blue = 0, blueNow = 0;

  const steel = metal('#cdd3da', 0.28), pots = POTS.map((c) => {
    const body = new THREE.Group(), m = matte(c.color, 0.35), wet = matte(c.color, 0.62);
    body.add(mesh(new THREE.LatheGeometry([[0, 0.012], [0.18, 0.012], [0.2, 0], [0.206, 0.012], [0.198, 0.03], [0.198, 0.33], [0.208, 0.345], [0.206, 0.362], [0.188, 0.362], [0.184, 0.34], [0.184, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)), 64), steel), wrap(0.2005, 0.25, c.name.toUpperCase(), c.color).translateY(0.18),
      mesh(new THREE.CylinderGeometry(0.186, 0.186, 0.01, 48), wet, 0, 0.342, 0), mesh(new THREE.TorusGeometry(0.2, 0.007, 10, 40, Math.PI).rotateX(1.95), steel, 0, 0.3, 0));
    for (const [a, l] of [[0.5, 0.1], [0.72, 0.05], [0.3, 0.035]]) { const d = mesh(new THREE.CapsuleGeometry(0.014, l, 6, 14), m, Math.sin(a) * 0.206, 0.355 - l / 2, Math.cos(a) * 0.206); body.add(d); } // drips over the rim
    const hit = touchBox(0.62, 0.6, 0.62, 0, 0.2, 0); body.add(hit);
    body.position.set(c.x, TOP, c.z); root.add(body);
    const stream = mesh(new THREE.CylinderGeometry(0.035, 0.028, 1, 14).translate(0, -0.5, 0), m); stream.visible = false; root.add(stream);
    // hold the pot beside the jar and tip it over the rim
    const [dx, dz] = c.dir;
    return { ...c, body, hit, stream, t: -1, home: body.position.clone(), over: new THREE.Vector3(-dx * 0.4, TOP + H + 0.5, -dz * 0.4), axis: new THREE.Vector3(dz, 0, -dx) };
  });

  const parts = [0, 0, 0], want = new THREE.Color('#ffffff'), p = new THREE.Vector3();
  let level = 0, shown = 0, coming = 0, draining = false;
  function pour(i) {
    const c = pots[i];
    if (c.t >= 0 || draining) return;
    if (coming >= FULL) { say('The jar is full! Press Start over.'); sound.thud(); return; }
    coming++; c.t = 0; sound.pop();
  }
  function empty(now) { if (now === true) { parts.fill(0); level = shown = coming = 0; draining = false; pots.forEach((c) => { c.t = -1; c.body.position.copy(c.home); c.body.quaternion.identity(); }); return; } if (coming && pots.every((c) => c.t < 0)) { draining = true; level = 0; sound.drain(); } }
  function result() {
    if (pots.some((c) => c.t >= 0 && c.t < 2)) return; // another color is still on its way
    const key = parts.reduce((k, v, i) => k + (v ? 1 << i : 0), 0), r = RESULT[key];
    if (key === 7) return say('All three together make brown, like mud!');
    if (!r) { const n = POTS[key === 4 ? 2 : key - 1].name; return say(n[0].toUpperCase() + n.slice(1) + ' paint! Now add another color.'); }
    const s = cards.find((o) => o.key === key), fresh = !s.on.visible;
    if (fresh) { s.on.visible = true; s.off.visible = false; s.pop = 0; sound.chime(); }
    say(r[1]);
  }

  return {
    root, name: 'Mixing colors', color: '#d9dbe8', hello: 'Three cans of paint! Press Red paint. Then add another color!',
    ask: ['What color do you think it will be?', 'What will one more pour do?', 'Can you make the color of a leaf?'],
    home: 'Put a blob of red and a blob of yellow washable paint in a zip bag. Close it tight, and squish.',
    science: 'Paint gets its color from pigment: tiny colored grains mixed into water, oil or glue. Each pigment soaks up some of the colors in white light and sends back the rest, so every paint you add takes more light away, and the mix gets darker. That is why all three together look brown, while mixing colored light on a screen does the opposite and gets brighter. Red, yellow and blue are good starting paints, but they cannot make every color; printers use cyan, magenta, yellow and black. Cave painters used ochre (clay and rock colored by iron), charcoal and a black mineral called manganese oxide. Ultramarine, the best blue, was ground from lapis lazuli, mostly from Afghanistan, until a factory-made version appeared in the 1820s.',
    names: [...POTS.map((c) => [Cap(c.name) + ' paint', () => (wallGoal || pots.some((o) => o.t >= 0) ? null : p.set(c.x, TOP, c.z + 0.3))]), ['Blue stone: lapis lazuli', () => (wallGoal && blue ? p.set(0.62, TOP + 0.02, 1.4) : null)], ['Mixing jar', () => (wallGoal || level ? null : p.set(0.0, TOP + 0.62, R))]],
    next() {
      if (draining || pots.some((c) => c.t >= 0)) return null;
      const key = parts.reduce((k, v, i) => k + (v ? 1 << i : 0), 0); if (RESULT[key] || key === 7 || coming >= FULL) return 'empty';
      if (!key) return cards[1].on.visible || !cards[0].on.visible ? 'red' : 'yellow';
      const goal = cards.find((c) => !c.on.visible && c.key & key) ?? cards.find((c) => c.key & key); return POTS[[0, 1, 2].find((i) => goal.key & (1 << i) && !(key & (1 << i)))].name;
    },
    story: [
      { say: 'This is the story of some very, very old paints.', do() { empty(true); wallGoal = 1; blue = 0; }, hold: 1.5, see: { at: [0, 1.62, 0.8], w: 2.9, h: 2, pitch: 0.2 } },
      { say: 'Long, long ago, people painted animals on the walls of caves. We can still see them today!', hold: 1.5 },
      { say: 'Their paint came from the ground! They crushed soft red and yellow rocks, called ochre.', hold: 1.5, see: { at: [-0.25, 1.42, 1], w: 2.1, h: 1.5, pitch: 0.2 } },
      { say: 'Black came from burnt wood. But blue paint? That was very hard to find.', hold: 1.5 },
      { say: 'Much later, people dug a bright blue stone out of the mountains. They ground it into blue paint.', do() { blue = 1; sound.chime(); }, hold: 2, see: { at: [0.25, 1.42, 1], w: 2.1, h: 1.5, pitch: 0.2 } },
      { say: 'It came from far away, and it cost a lot of money! So painters used it with care.', hold: 1 },
      { say: 'But painters had a clever trick. Mix two paints, and you get a new color!', do() { wallGoal = 0; pour(0); pour(1); }, hold: 2.5, see: null },
      { say: 'Red and yellow turned into orange! Shall we add some blue?', do() { pour(2); }, hold: 2.5 },
      { say: 'Now it is brown! Each paint soaks up some light. So more paints together look darker.', hold: 2 },
    ],
    leave() { wallGoal = 0; },
    show: () => [pots[level ? 2 : 0].home.clone().setY(TOP + 0.25)],
    view: { at: [0, 1.5, 0.2], w: 2.9, h: 2.3, pitch: 0.3 },
    icon: '<circle cx="14" cy="15" r="10" fill="#e5262f"/><circle cx="26" cy="15" r="10" fill="#ffd21c"/><circle cx="20" cy="26" r="10" fill="#1f5fd6"/>',
    facts: ['Paint is full of tiny colored grains. When you mix two paints, the grains mix up, and you see a new color.', 'Red, yellow and blue paint can make lots of other colors.', 'More yellow or more blue? You can make many different greens!', 'If you mix all three colors together, you get brown, like mud or chocolate.'],
    actions: [
      ...POTS.map((c, i) => ({ id: c.name, label: Cap(c.name) + ' paint', icon: `<path d="M20 4c7 9 11 14 11 20a11 11 0 0 1-22 0C9 18 13 13 20 4z" fill="${c.color}"/>`, run: () => pour(i) })),
      { id: 'empty', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run: () => empty() },
    ],
    tap(ray) { const h = ray.intersectObjects(pots.map((c) => c.hit))[0]; if (h) pour(pots.findIndex((c) => c.hit === h.object)); },
    parts,
    update(dt, t, active) {
      if (!telling()) wallGoal = 0;
      wallNow += (wallGoal - wallNow) * (1 - Math.exp(-5 * dt)); wall.visible = wallNow > 0.01; wall.scale.setScalar(Math.max(0.001, wallNow)); blueNow += (blue - blueNow) * (1 - Math.exp(-5 * dt)); bits[3].visible = blueNow > 0.01; bits[3].scale.setScalar(Math.max(0.001, blueNow));
      stir += ((parts.filter((v) => v > 0).length > 1 && pots.some((c) => c.t > 0.9) ? 1 : 0) - stir) * (1 - Math.exp(-4 * dt)); turn += stir * 7 * dt; stick.position.set(Math.cos(turn) * 0.2, TOP + 0.07, Math.sin(turn) * 0.2 - 0.04); stick.rotation.set(-0.12 - 0.1 * Math.sin(turn), 0, -0.18 * Math.cos(turn) - 0.05); stick.visible = active;
      board.visible = active; // in the hall it would hide whatever stands behind
      pots.forEach((c, i) => {
        c.stream.visible = false;
        if (c.t < 0) return;
        const was = c.t; c.t += dt;
        const S = THREE.MathUtils.smoothstep, go = S(c.t, 0, 0.6) - S(c.t, 2, 2.6), tip = S(c.t, 0.5, 0.95) - S(c.t, 1.75, 2.1);
        c.body.position.lerpVectors(c.home, c.over, go); c.body.position.y = THREE.MathUtils.lerp(c.home.y, c.over.y, 1 - (1 - go) ** 2.4);
        c.body.quaternion.setFromAxisAngle(c.axis, tip * 1.9);
        if (was < 0.85 && c.t >= 0.85) sound.pour();
        if (c.t > 0.85 && c.t < 1.8) {
          const add = Math.min(dt, 1.8 - was) / 0.95; parts[i] += add; level += add;
          c.body.updateMatrix(); p.set(c.dir[0] * 0.2, 0.36, c.dir[1] * 0.2).applyMatrix4(c.body.matrix);
          c.stream.visible = true; c.stream.position.copy(p); c.stream.scale.set(1, p.y - (TOP + 0.05 + shown), 1);
        }
        if (was < 2 && c.t >= 2) result();
        if (c.t > 2.6) { c.t = -1; c.body.position.copy(c.home); c.body.quaternion.identity(); }
      });
      const goal = level * POUR;
      shown += (goal - shown) * (1 - Math.exp(-(draining ? 5 : 9) * dt));
      if (draining && shown < 0.01) { draining = false; coming = 0; shown = 0; parts.fill(0); }
      paint.visible = shown > 0.004; paint.scale.y = Math.max(0.004, shown);
      if (!draining && level) { mixPaint(parts, want); paintMat.color.lerp(want, level < 0.4 ? 1 : 1 - Math.exp(-4 * dt)); }
      for (const s of cards) if (s.pop < 1) { s.pop = Math.min(1, s.pop + dt * 1.6); s.on.scale.setScalar(1 + Math.sin(s.pop * Math.PI) * 0.35); }
    },
  };
}
