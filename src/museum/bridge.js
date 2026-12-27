import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cutout, glass, matte, mesh, narrator, rock, table, things, touchBox, water } from './things.js';

// One sheet of paper, three shapes. How much it bends is load divided by stiffness, and stiffness comes from how tall
// the shape stands, so the flat sheet sags under a single block while the same sheet folded in zigzags carries ten.
const TOP = 0.55, POST = 0.75, GAP = 1.7, LONG = 2.5, NX = 40, NZ = 32, DECK = TOP + POST, S = THREE.MathUtils.smoothstep, SIZE = 0.2, G = 6;
const SHAPES = [{ id: 'flat', wide: 0.86, holds: 1, bend: 0.16, tall: 0.012 }, { id: 'arch', wide: 0.86, holds: 4, bend: 0.03, tall: 0.02 }, { id: 'folds', wide: 0.6, holds: 10, bend: 0.0045, tall: 0.14 }];
const WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

export function createBridge({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.5, 1.7, TOP, 0.05));
  const river = mesh(new THREE.BoxGeometry(1.5, 0.02, 1.5), water('#3f9fe0', 0.85), 0, TOP + 0.005, 0.05); river.castShadow = false; root.add(river);
  [[-0.7, 0.72, 0.05], [0.72, 0.66, 0.045], [-0.72, -0.62, 0.06], [0.68, -0.6, 0.05], [0.74, 0.5, 0.03], [-0.66, 0.57, 0.03]].forEach(([x, z, r], i) => { const m = rock(r, '#96918b', i + 1); m.position.set(x, TOP + r * 0.4, z); root.add(m); });
  /* two stacks of books hold the paper up */
  const leaves = matte('#f6ecd6', 0.9, 'cloth'), solid = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), COVERS = ['#c8453b', '#2f7fb8', '#e0a02f', '#3f8f6a', '#7a5bb0'].map((k) => matte(k, 0.55, 'cloth')), BOOK = POST / 5;
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const g = new THREE.Group(), w = 0.5 - 0.03 * ((i * 7 + s + 1) % 3) * (i < 4 ? 1 : 0), d = 0.95 - 0.04 * ((i * 5 + s + 1) % 3) * (i < 4 ? 1 : 0), h = BOOK;
    g.add(mesh(mergeGeometries([solid(w, 0.014, d, 0, h / 2 - 0.007, 0), solid(w, 0.014, d, 0, -h / 2 + 0.007, 0), new THREE.CylinderGeometry(h / 2, h / 2, w, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.22).translate(0, 0, -d / 2 + 0.002)]), COVERS[(i + (s > 0 ? 2 : 0)) % 5]), mesh(new THREE.BoxGeometry(w - 0.03, h - 0.028, d - 0.03), leaves));
    g.position.set(s * (GAP / 2 + w / 2 + (i < 4 ? 0.004 * i : 0)), TOP + h * (i + 0.5), 0); root.add(g);
  }
  const geo = new THREE.PlaneGeometry(1, 1, NX, NZ).rotateX(-Math.PI / 2), gp = geo.attributes.position, uv = geo.attributes.uv, shade = new THREE.Float32BufferAttribute(new Float32Array(gp.count * 3).fill(1), 3); geo.setAttribute('color', shade); const paper = mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, flatShading: true })); paper.frustumCulled = false; root.add(paper);
  const arch = mesh(geo.clone(), paper.material); arch.visible = false; arch.frustumCulled = false; root.add(arch); // the second strip, curved under the first
  const blocks = Array.from({ length: 11 }, (_, i) => { const b = new THREE.Group().add(things.block()); b.children[0].scale.setScalar(SIZE / 0.17); b.visible = false; root.add(b); return { b, i, state: 'off', p: new THREE.Vector3(), v: new THREE.Vector3(), t: 0, slot: new THREE.Vector3() }; });
  const pile = new THREE.Group(); [[-0.12, 0], [0.12, 0.02], [0, 0.23]].forEach(([x, y], i) => { const b = things.block(); b.scale.setScalar(SIZE / 0.17); b.position.set(x, TOP + SIZE / 2 + (i === 2 ? SIZE : 0), 0); b.rotation.y = 0.2 * i; pile.add(b); }); pile.position.set(1.4, 0, 0.72); root.add(pile);
  /* things from the story: a tall hat with a wavy paper lining, a wrapped bottle, and a piece of cardboard */
  const kraft = matte('#c99a64', 0.9), kraft2 = matte('#dcb27c', 0.9), felt = matte('#2b2a33', 0.7, 'cloth'), props = new THREE.Group(); kraft.side = kraft2.side = felt.side = THREE.DoubleSide; props.position.set(-0.98, TOP + 0.02, 0.72); root.add(props);
  const wavy = (r, h, n, a, m) => { const g = new THREE.CylinderGeometry(r, r, h, n * 8, 1, true), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const t = Math.atan2(q.getZ(i), q.getX(i)), k = (r + a * Math.sin(t * n)) / r; q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } g.computeVertexNormals(); return mesh(g, m); };
  const hat = new THREE.Group(); { const turned = new THREE.Group(), l = (p, m) => mesh(new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 56), m), lining = wavy(0.158, 0.2, 26, 0.009, kraft2); lining.position.y = 0.1; const band = mesh(new THREE.CylinderGeometry(0.182, 0.182, 0.05, 48, 1, true), matte('#a8323c', 0.5), 0, 0.045, 0); turned.add(l([[0.001, 0.4], [0.165, 0.4], [0.185, 0.385], [0.17, 0.2], [0.178, 0.02], [0.21, 0], [0.3, 0.018], [0.305, 0.028], [0.21, 0.012]], felt), lining, band); turned.rotation.set(0, -0.72, 1.32, 'YXZ'); turned.position.set(0.14, 0.31, 0.08); hat.add(turned); }
  const bottle = new THREE.Group(); { const b = mesh(new THREE.LatheGeometry([[0.001, 0], [0.09, 0], [0.095, 0.02], [0.095, 0.27], [0.075, 0.33], [0.035, 0.38], [0.032, 0.47], [0.04, 0.475], [0.04, 0.5], [0.028, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 48), glass('#4fae7a', 0.6)), w = wavy(0.118, 0.24, 28, 0.011, kraft2); w.position.y = 0.13; bottle.add(b, w, mesh(new THREE.CylinderGeometry(0.027, 0.024, 0.05, 20), matte('#c79a68', 0.9), 0, 0.51, 0)); }
  const board = new THREE.Group(); { const n = 7, top = [], bottom = []; for (let i = 0; i <= n * 12; i++) { const x = -0.3 + (0.6 * i) / (n * 12), y = 0.06 * Math.cos((i / 12) * Math.PI * 2); top.push([x, y + 0.008]); bottom.unshift([x, y - 0.008]); } const wave = cutout([...top, ...bottom], 0.34, kraft2, false); board.add(wave, box(0.62, 0.014, 0.36, kraft, 0, 0.076, 0, 0.004), box(0.62, 0.014, 0.36, kraft, 0, -0.076, 0, 0.004)); const c = new THREE.Box3().setFromObject(wave).getCenter(new THREE.Vector3()); wave.position.z -= c.z; board.position.y = 0.16; board.rotation.x = 0.3; }
  const shows = [hat, bottle, board]; let prop = -1; shows.forEach((o) => { o.visible = false; o.scale.setScalar(0.01); props.add(o); });
  const hits = [touchBox(0.7, 0.8, 0.5, 1.4, TOP + 0.3, 0.75), touchBox(2.4, 0.75, 1, 0, DECK + 0.12, 0)]; root.add(...hits);
  let now = 0, morph = 1, was = 0, sag = 0, sv = 0, broken = 0, tried = {}, wait = 0, queue = 0, gap = 0;
  const on = () => blocks.filter((b) => b.state !== 'off' && b.state !== 'lost').length;
  // blocks go to the middle first, in two rows, then a second layer
  const place = (i) => { const col = [0, -1, 1, -2, 2][Math.floor(i / 2) % 5]; return [col * 0.235, (i % 2 ? 1 : -1) * 0.13]; };
  function clear(quiet) { blocks.forEach((b) => { b.state = 'off'; b.b.visible = false; }); broken = 0; if (!quiet) sound.pop(0.8); }
  function add() {
    if (broken) { clear(true); sag = 0; } if (now !== 0 && morph < 1) return; const n = on(); if (n >= 10) { talk.hurry(); talk.speak('Ten blocks! The bridge is full.'); return; }
    const k = blocks.find((b) => b.state === 'off'); const [x, z] = place(n); k.slot.set(x, 0, z); k.p.set(1.4, TOP + 0.5, 0.72); k.from = k.p.clone(); k.t = 0; k.state = 'fly'; k.n = n + 1; k.b.visible = true; k.b.rotation.set(0, 0, 0); sound.pop(1 + n * 0.05);
  }
  function make(k) { clear(true); was = now; now = k; morph = 0; sag = sv = 0; wait = 0; queue = 0; sound.brush(); talk.reset(); }
  function fold() { make((now + 1) % 3); talk.speak(['Flat paper again. How many blocks can it hold?', 'A curved sheet goes under it, like an arch! Is it stronger now?', 'Fold, fold, fold! Zigzag paper. How many blocks now?'][now]); }
  function reset() { prop = -1; tried = {}; if (now) make(0); else { clear(true); sag = sv = wait = queue = 0; talk.reset(); draw(); } }
  const tall = (k, i) => (i === 2 ? k : 0);
  function draw() {
    const e = S(morph, 0, 1), a = SHAPES[was], b = SHAPES[now], z01 = tall(1 - e, was) + tall(e, now), wide = a.wide + (b.wide - a.wide) * e, tent = broken * (POST - 0.03);
    for (let i = 0; i < gp.count; i++) {
      const u = uv.getX(i) - 0.5, v = uv.getY(i) - 0.5, x = u * (LONG - broken * 0.35), k = Math.max(0, 1 - (Math.abs(x) / (GAP / 2)) ** 2), kk = Math.max(0, 1 - Math.abs(x) / (GAP / 2)), row = Math.round((v + 0.5) * NZ) % 4, zig = [0, 0.5, 1, 0.5][row] * 0.14 * z01;
      const low = 1 - (1 - [0, 0.5, 1, 0.5][row]) * z01; shade.setXYZ(i, 0.42 + 0.58 * low, 0.68 + 0.32 * low, 0.92 + 0.08 * low); // valleys are tinted so the folds can be seen
      gp.setXYZ(i, x, DECK + 0.008 + zig * (1 - broken * 0.7) - (sag * k * (1 - broken) + tent * kk), v * wide);
    }
    gp.needsUpdate = shade.needsUpdate = true; geo.computeVertexNormals();
    const up = (now === 1 ? e : 0) + (was === 1 ? 1 - e : 0); arch.visible = up > 0.02; if (!arch.visible) return; const ap = arch.geometry.attributes.position;
    for (let i = 0; i < ap.count; i++) { const u = uv.getX(i) - 0.5, v = uv.getY(i) - 0.5, x = u * GAP, q = 1 - (2 * u) ** 2; ap.setXYZ(i, x, TOP + 0.02 + (POST - 0.03) * up * q ** 0.75 * (1 - broken) - sag * q * 0.9 + 0.02 * broken * Math.sin(u * 30), v * wide * 0.96); } ap.needsUpdate = true; arch.geometry.computeVertexNormals();
  }
  draw();
  return {
    root, name: 'Paper bridge', color: '#8ad1c2', hello: 'One sheet of paper makes a bridge. Can it hold up blocks? Press Add a block!',
    ask: ['How many blocks do you think it will hold?', 'What changed when we folded it?', 'Where have you seen a big bridge?'],
    home: 'Lay a sheet of paper across two stacks of books and add coins. Then fold the same sheet like a fan and try again.',
    science: 'A flat sheet is very thin, so it bends under a small load. How much something resists bending depends strongly on how tall it is in the direction of the push, so the same sheet folded into zigzags is many times stiffer. An arch works in another way: the load squeezes the curve and pushes outward on the books at each end, and as long as the ends cannot slide apart, paper resists that well. Corrugated cardboard hides a wavy sheet between two flat ones; it was patented in England in 1856 as a lining for tall hats, and used to pack bottles from 1871.',
    names: [['Paper', [-1.1, DECK + 0.14, 0.4]], ['Books', [-1.1, TOP + 0.42, 0.52]], ['Arch', () => (now === 1 && morph === 1 && !broken ? new THREE.Vector3(0, TOP + 0.36, 0.45) : null)], ['Folds', () => (now === 2 && morph === 1 ? new THREE.Vector3(0, DECK - 0.12, 0.42) : null)], ['Blocks', () => (prop < 0 ? new THREE.Vector3(1.4, TOP + 0.52, 0.72) : null)]],
    next: () => (morph < 1 || queue || blocks.some((b) => b.state === 'fly') || (broken && wait < 1) ? null : broken ? (now < 2 ? 'fold' : 'clear') : on() >= 10 ? 'clear' : 'add'),
    show: () => [new THREE.Vector3(1.4, TOP + 0.35, 0.8)],
    view: { at: [0, 1.2, 0.1], w: 3.5, h: 2, pitch: 0.4 },
    facts: ['It is the same kind of paper. Only the shape changed!', 'Folds stand up tall, and tall things are hard to bend. That makes the paper strong.', 'An arch is a curve. It passes the push along to both ends, down into the books.', 'Look at the edge of a cardboard box. You will find wavy paper hiding there!'],
    story: [
      { say: 'Here is one thin sheet of paper. Could it be a bridge? Let us try!', do: reset, hold: 1, see: null },
      { say: 'One block. Two blocks. Whoops! Flat paper bends too easily.', do() { queue = 2; gap = 0.8; }, hold: 4.5 },
      { say: 'Now fold the paper up and down, up and down, like a fan.', do: () => make(2), hold: 2, see: { at: [0, DECK - 0.1, 0.2], w: 2.3, h: 1.3, pitch: 0.3 } },
      { say: 'The little folds stand up tall, and that makes them hard to bend. Look how many blocks!', do() { queue = 8; gap = 0.2; }, hold: 6, see: null },
      { say: 'Long ago, in 1856, two inventors in England made wavy paper. Guess what it was for. Tall hats!', do() { prop = 0; }, hold: 2, see: { at: [-0.98, TOP + 0.3, 0.72], w: 1.3, h: 0.95, pitch: 0.3 } },
      { say: 'It went inside the hat, as a soft and springy lining.', hold: 1.5 },
      { say: 'Then Albert Jones, in New York, wrapped wavy paper around glass bottles, so they would not break.', do() { prop = 1; }, hold: 2 },
      { say: 'Today it hides inside cardboard boxes: one wavy sheet between two flat ones. Light, and very strong!', do() { prop = 2; }, hold: 2.5 },
      { say: 'Find a box at home and look at its edge. Can you see the wavy paper?', do() { prop = -1; }, hold: 1.5, see: null },
    ],
    actions: [
      { id: 'add', label: 'Add a block', icon: '<rect x="4" y="15" width="21" height="21" rx="3" fill="#e2574c"/><rect x="10" y="21" width="9" height="9" fill="#ffd98a"/><path d="M31 4v12M25 10h12" stroke-width="4"/>', run: add },
      { id: 'fold', label: 'Fold it', icon: '<path d="M3 27l6-14 6 14 6-14 6 14 6-14 4 9" stroke-width="4"/>', run: fold },
      { id: 'clear', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 11" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { reset(); sound.pop(0.8); talk.speak('Flat paper again. How many blocks can it hold?'); } },
    ],
    get state() { return { shape: SHAPES[now].id, on: on(), broken: +broken.toFixed(2), sag: +sag.toFixed(3), tried }; },
    leave() { prop = -1; queue = 0; },
    tap(ray) { const h = ray.intersectObjects(hits)[0]; if (h) add(); },
    update(dt, t, active) {
      talk.tick(dt); if (queue && morph === 1 && (gap -= dt) < 0) { gap = 0.6; queue--; if (!broken) add(); }
      shows.forEach((o, i) => { const s = o.scale.x + ((prop === i ? 1.15 : 0.01) - o.scale.x) * (1 - Math.exp(-7 * dt)); o.scale.setScalar(s); o.visible = s > 0.03; o.rotation.y = Math.sin(t * 0.8) * 0.18; });
      const shape = SHAPES[now]; let moving = morph < 1; morph = Math.min(1, morph + dt / 0.9);
      const load = blocks.filter((b) => b.state === 'rest').length, goal = load * shape.bend;
      if (!broken) { sv += ((goal - sag) * 160 - sv * 9) * dt; sag += sv * dt; if (load > shape.holds) { broken = 0.001; tried[shape.id] = load - 1; if (active) { sound.brush(); sound.thud(); } blocks.forEach((b) => { if (b.state === 'rest' || b.state === 'fly') { b.state = 'fall'; b.v.set(b.p.x * 0.3 + (Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.3) * 0.9); b.spin = (Math.random() - 0.5) * 8; } }); wait = 0; } }
      if (broken && broken < 1) { broken = Math.min(1, broken + dt * 3.4); moving = true; } if (Math.abs(sv) > 0.0005 || Math.abs(goal - sag) > 0.0005) moving = true; if (moving) draw();
      for (const k of blocks) {
        if (k.state === 'off') continue; const deck = DECK + SHAPES[now].tall + SIZE / 2, dip = sag * Math.max(0, 1 - (k.slot.x / (GAP / 2)) ** 2);
        if (k.state === 'fly') { k.t += dt / 0.65; const e = S(k.t, 0, 1); k.p.set(k.from.x + (k.slot.x - k.from.x) * e, 0, k.from.z + (k.slot.z - k.from.z) * e); k.p.y = k.from.y + (deck - dip - k.from.y) * e + Math.sin(Math.min(1, k.t) * Math.PI) * 0.45; if (k.t >= 1) { k.state = 'rest'; sv += 0.12 * Math.min(1, shape.bend * 12); if (active) { sound.click(); if (load < shape.holds) { talk.hurry(); talk.speak(k.n === 10 ? 'Ten! Wow, the folded paper holds ten blocks!' : WORDS[k.n - 1] + '!'); } } } }
        else if (k.state === 'rest') k.p.y = deck - dip;
        else if (k.state === 'fall') { k.v.y -= G * dt; k.p.addScaledVector(k.v, dt); k.b.rotation.z += k.spin * dt; const f = TOP + SIZE / 2 + 0.03; if (k.p.y < f) { k.p.y = f; if (k.v.y < -0.6) { k.v.y *= -0.25; k.v.x *= 0.5; k.v.z *= 0.5; k.spin *= 0.4; if (active) sound.click(); } else { k.v.set(0, 0, 0); k.spin = 0; k.b.rotation.z = Math.round(k.b.rotation.z / (Math.PI / 2)) * (Math.PI / 2); } } }
        k.b.position.copy(k.p);
      }
      if (!active || !broken) return; wait += dt;
      if (wait > 0.7) talk.remark('fell' + now, ['Whoops! Flat paper bends too easily. Can you fold it?', 'Splash! The arch was stronger than flat. What about folding it in zigzags?', 'Whoops! That was too many.'][now]);
    },
  };
}
