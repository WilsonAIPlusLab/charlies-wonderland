import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, bumps, glass, matte, mesh, metal, surface, table, touchBox } from './things.js';

// Two sunflower seeds behind glass, so the roots can be seen, and days that pass in seconds.
// Nothing here is a fixed film: each plant only does what its own water and light allow.
//   - a seed sprouts with water alone, even in the dark, living on the food packed inside it
//   - in the dark it grows tall, thin and yellow with tiny leaves, and stops when that food is gone
//   - in the light it turns green, grows big leaves and at last a flower
//   - when the soil dries out it droops, and water brings it back
const TOP = 0.8, SOIL = TOP + 0.66, FRONT = 0.25, PACKED = 0.5, X = [-0.86, 0.86];
const DRY = new THREE.Color('#b08a63'), WET = new THREE.Color('#5a3a26'), PALE = new THREE.Color('#efe08a'), GREEN = new THREE.Color('#3f9a35');
const S = THREE.MathUtils.smoothstep;
const LEAVES = [[0.42, 0, 0.2], [0.42, 1, 0.2], [0.64, 0.3, 0.42], [0.64, 1.3, 0.42], [0.82, 0, 0.62], [0.82, 1, 0.62], [0.985, 0.12, 0], [0.985, 0.88, 0]]; // [place on the stem, direction, when it opens]

const telling = () => document.body.classList.contains('telling');
const paintBy = (geo, fn) => { const p = geo.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { fn(c, p.getX(i), p.getY(i), p.getZ(i)); a.set([c.r, c.g, c.b], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };

/* a heart-shaped sunflower leaf with a toothed edge and pale veins, one unit long from its stalk; its color is multiplied by the plant's green */
function leafShape(broad, plain) {
  const N = 30, M = 12, pos = [], col = [], idx = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const u = i / N, v = (j / M) * 2 - 1, side = Math.abs(v), body = Math.max(0, (u - 0.16) / 0.84), w = Math.max(0.03 * (1 - u), broad * Math.sin(Math.PI * Math.min(1, body) ** (plain ? 0.9 : 0.58)) ** 0.85 * (plain ? 1 : 1 + 0.06 * (((u * 11) % 1) - 0.5)));
    const s = Math.abs((((u * 6 - side * 1.3) % 1) + 1) % 1 - 0.5) * 2, vein = side < 0.09 ? 1 : plain ? 0 : Math.max(0, 1 - s * 5) * 0.8;
    pos.push(u * 1.9, 0.12 * Math.sin(u * 2.6) + side * side * w * 0.35 - vein * 0.012 + (plain ? 0 : 0.02 * Math.sin(u * 17) * side), v * w); const k = 0.86 + 0.14 * (1 - side) + vein * 0.55; col.push(k, k, k * (vein ? 1.15 : 1));
    if (i < N && j < M) { const a = i * (M + 1) + j; idx.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/* one stem that is bent in place, never rebuilt */
function stemShape(steps, around) {
  const g = new THREE.CylinderGeometry(1, 1, 1, around, steps, true), at = g.attributes.position, nm = g.attributes.normal, side = around + 1;
  return { g, bend(pts, lean, r) { for (let i = 0; i <= steps; i++) { const c = Math.cos(lean[i]), s = Math.sin(lean[i]), k = r * (1.12 - 0.3 * (i / steps)); for (let j = 0; j < side; j++) { const a = (j / around) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), n = (steps - i) * side + j; at.setXYZ(n, pts[i].x + x * c * k, pts[i].y - x * s * k, pts[i].z + z * k); nm.setXYZ(n, x * c, -x * s, z); } } at.needsUpdate = nm.needsUpdate = true; } };
}

export function createSeed({ sound, say, spray }) {
  const root = new THREE.Group();
  root.add(table(3.3, 1.6, TOP, 0.1));

  /* the sun comes up behind the table */
  const sun = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: '#ffc62e', emissive: '#ff9d1c', emissiveIntensity: 0.55, roughness: 0.6 });
  sun.add(mesh(new THREE.SphereGeometry(0.3, 40, 28), gold));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r = mesh(new THREE.CapsuleGeometry(0.032, 0.12, 6, 12), gold, Math.sin(a) * 0.45, Math.cos(a) * 0.45, 0); r.rotation.z = -a; sun.add(r); }
  sun.traverse((o) => (o.castShadow = false)); root.add(sun);
  const warm = new THREE.PointLight('#ffdf9a', 0, 0, 0); warm.position.set(0, 3.4, 2); root.add(warm);

  const leafGeo = leafShape(0.62, false), firstGeo = leafShape(0.36, true);
  const petal = (len, w) => { const g = new THREE.SphereGeometry(1, 8, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + 1) / 2, z = p.getZ(i); p.setXYZ(i, 0.75 + u * len, p.getY(i) * 0.05 + 0.18 * Math.sin(u * 2.6) - z * z * 0.12, z * w * (0.75 + 0.5 * Math.sin(u * 3)) * (1 - 0.5 * u ** 3)); } g.computeVertexNormals(); return g; };
  const ring = (n, len, w, lift, up) => mergeGeometries(Array.from({ length: n }, (_, i) => petal(len * (0.94 + 0.1 * Math.sin(i * 5)), w).rotateZ(up).translate(0, lift, 0).rotateY(((i + (lift > 0 ? 0.5 : 0)) / n) * Math.PI * 2)));
  const petalGeo = mergeGeometries([ring(20, 1.65, 0.3, 0.05, 0.12), ring(20, 1.8, 0.3, -0.06, -0.02)]), sepalGeo = ring(14, 1.0, 0.24, -0.16, -0.12);
  const petalMat = matte('#ffc21a', 0.62, 'leaf'), sepalMat = matte('#4c9a35', 0.75, 'leaf'), heartMat = matte('#4a2a14', 0.95), dotGeo = new THREE.SphereGeometry(1, 6, 4), dotMat = matte('#ffffff', 0.8);
  const crumbGeo = new THREE.IcosahedronGeometry(1, 1), crumbMat = matte('#ffffff', 0.95, 'stone'), d4 = new THREE.Matrix4(), dc = new THREE.Color();
  const huskGeo = (() => { const g = new THREE.SphereGeometry(0.062, 40, 26), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.062, k = 1 - 0.38 * Math.max(0, y) ** 1.3; p.setXYZ(i, p.getX(i) * 0.72 * k, p.getY(i) * 1.35, p.getZ(i) * 0.5 * k); } g.computeVertexNormals(); return paintBy(g, (c, x, y, z) => { const a = Math.atan2(z / 0.5, x / 0.72); c.set(Math.sin(a * 9) > 0.6 ? '#f3ecdc' : '#2b262c'); }); })();
  const plants = X.map((x, n) => {
    const g = new THREE.Group(); g.position.x = x; root.add(g);
    const soil = matte('#b08a63', 1, 'soil'), earth = new THREE.BoxGeometry(1, 0.6, 0.48, 40, 1, 20), ep = earth.attributes.position; for (let i = 0; i < ep.count; i++) if (ep.getY(i) > 0.29) ep.setY(i, 0.3 + 0.012 * bumps(ep.getX(i) * 9 + n, 0, ep.getZ(i) * 9, 3)); earth.computeVertexNormals();
    const crumbs = new THREE.InstancedMesh(crumbGeo, crumbMat, 70); for (let i = 0; i < 70; i++) { const s = 0.008 + 0.014 * Math.random(), front = i % 3 === 0; crumbs.setMatrixAt(i, d4.makeScale(s * 1.2, s * 0.8, s).setPosition((Math.random() - 0.5) * 0.94, front ? SOIL - 0.05 - Math.random() * 0.5 : SOIL + 0.004, front ? FRONT - 0.012 : (Math.random() - 0.5) * 0.44)); crumbs.setColorAt(i, dc.set(['#8d7a66', '#6f5540', '#a99a86'][i % 3])); } crumbs.receiveShadow = true; g.add(crumbs);
    const pane = mesh(new THREE.BoxGeometry(1.06, 0.76, 0.56), glass('#e8f7ff', 0.13), 0, TOP + 0.39, 0); pane.castShadow = false; pane.renderOrder = 4;
    g.add(box(1.12, 0.05, 0.62, '#ff8a3d', 0, TOP + 0.03, 0, 0.02), mesh(earth, soil, 0, TOP + 0.36, 0), pane);

    /* a striped sunflower seed, pressed against the glass */
    const seed = new THREE.Group(); seed.add(mesh(huskGeo, surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), 'paint')));
    seed.position.set(0, SOIL - 0.17, FRONT); seed.rotation.z = Math.PI; g.add(seed);

    /* roots, uncovered bit by bit */
    const rootMat = matte('#fff3dc', 0.8), roots = [];
    const addRoot = (pts, r, from, to) => { const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([a, b]) => new THREE.Vector3(a, SOIL - b, FRONT - 0.002))), 40, r, 8), m = mesh(geo, rootMat); m.castShadow = false; g.add(m); roots.push({ geo, from, to }); };
    addRoot([[0, 0.2], [0.02, 0.3], [-0.02, 0.42], [0.015, 0.54]], 0.013, 0.02, 0.3);
    [[1, 0.27, 0.3], [-1, 0.31, 0.34], [1, 0.36, 0.26], [-1, 0.4, 0.36], [1, 0.44, 0.34], [-1, 0.48, 0.24]].forEach(([s, y, w], i) => addRoot([[0, y], [s * w * 0.5, y + 0.03], [s * w, y + 0.04 + (i % 2) * 0.05], [s * w * 1.25, y + 0.08]].map(([a, b]) => [a, Math.min(b, 0.57)]), 0.007, 0.16 + i * 0.05, 0.42 + i * 0.07));

    const green = matte('#efe08a', 0.65, 'leaf'), blades = matte('#efe08a', 0.62, 'leaf'), bent = stemShape(18, 12), stem = mesh(bent.g, green); blades.vertexColors = true; blades.side = THREE.DoubleSide; stem.frustumCulled = false; g.add(stem);
    const leaves = LEAVES.map(([at, turn, from]) => { const m = mesh(from === 0 ? firstGeo : leafGeo, blades); g.add(m); return { m, at, turn: turn * Math.PI, from }; });
    const flower = new THREE.Group(), heart = mesh(new THREE.SphereGeometry(1.02, 40, 24), heartMat); heart.scale.y = 0.36; flower.add(heart, mesh(petalGeo, petalMat), mesh(sepalGeo, sepalMat));
    const dots = new THREE.InstancedMesh(dotGeo, dotMat, 210); for (let i = 0; i < 210; i++) { const q = Math.sqrt((i + 0.5) / 210), a = i * 2.39996, s = 0.05 + 0.012 * q; dots.setMatrixAt(i, d4.makeScale(s, s * 1.2, s).setPosition(Math.cos(a) * q * 0.98, 0.36 * Math.sqrt(1 - q * q * 0.94), Math.sin(a) * q * 0.98)); dots.setColorAt(i, dc.set(q < 0.35 ? '#7d8a3a' : q < 0.72 ? '#5b341a' : '#c98a22')); } flower.add(dots);
    g.add(flower);
    const hit = touchBox(1.4, 2.3, 0.9, 0, TOP + 1.05, 0); g.add(hit);
    return { n, g, soil, seed, roots, green, blades, bent, stem, leaves, flower, hit, x, tip: new THREE.Vector3(), water: 0, grow: 0, stretch: 0, leafy: 0, droop: 0, told: {} };
  });

  /* a dark box for the second pot, with a dim window so nobody has to guess what is inside */
  const cover = new THREE.Group(), wall = matte('#3a3566', 0.8);
  cover.add(box(1.3, 0.09, 0.86, wall, 0, 2.02, 0, 0.03), box(1.3, 2, 0.05, wall, 0, 1, -0.4, 0.02), box(0.06, 2, 0.86, wall, -0.62, 1, 0, 0.02), box(0.06, 2, 0.86, wall, 0.62, 1, 0, 0.02));
  const dim = mesh(new THREE.PlaneGeometry(1.2, 1.98), new THREE.MeshBasicMaterial({ color: '#1b1838', transparent: true, opacity: 0.16, depthWrite: false }), 0, 1, 0.42); dim.castShadow = false; dim.renderOrder = 6;
  cover.add(dim); cover.position.set(X[1], TOP, 0); root.add(cover);

  /* watering can */
  const can = new THREE.Group(), tin = matte('#2f9be0', 0.35), brass = metal('#e0b050', 0.3), rest = new THREE.Vector3(0, TOP, 0.48);
  const spout = mesh(new THREE.CylinderGeometry(0.026, 0.04, 0.34, 18), tin, 0.24, 0.17, 0); spout.rotation.z = -0.95;
  const rose = mesh(new THREE.CylinderGeometry(0.062, 0.03, 0.05, 32), brass, 0.39, 0.28, 0); rose.rotation.z = -0.95;
  const handle = mesh(new THREE.TorusGeometry(0.11, 0.018, 12, 30, Math.PI * 1.15).rotateZ(1.35), tin, -0.13, 0.17, 0);
  const bail = mesh(new THREE.TorusGeometry(0.1, 0.014, 12, 36, Math.PI), tin, 0, 0.27, 0);
  can.add(mesh(new THREE.LatheGeometry([[0, 0.006], [0.145, 0.006], [0.152, 0], [0.158, 0.012], [0.15, 0.03], [0.136, 0.23], [0.142, 0.24], [0.142, 0.252], [0.13, 0.26], [0.122, 0.25], [0.122, 0.2], [0, 0.2]].map(([a, b]) => new THREE.Vector2(a, b)), 56), tin), bail, spout, rose, handle);
  const canHit = touchBox(0.7, 0.5, 0.5, 0.06, 0.18, 0); can.add(canHit); can.position.copy(rest); root.add(can);

  /* a honey bee, for the end of the story */
  const bee = new THREE.Group(), amber = matte('#e8a21c', 0.8, 'fur'), night = matte('#2a1d14', 0.7), wing = new THREE.MeshStandardMaterial({ color: '#eef8ff', transparent: true, opacity: 0.55, roughness: 0.15, side: THREE.DoubleSide, depthWrite: false });
  { const bg = paintBy(new THREE.SphereGeometry(0.036, 32, 24).scale(1.55, 0.95, 0.95), (c, x) => c.set(Math.sin(x * 190) > 0.1 ? '#e8a21c' : '#2a1d14')), tail = mesh(bg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), -0.06, -0.008, 0); tail.rotation.z = 0.22;
    bee.add(tail, mesh(new THREE.SphereGeometry(0.032, 24, 18), amber), mesh(new THREE.SphereGeometry(0.023, 20, 16), night, 0.043, 0, 0)); for (const s of [-1, 1]) { const w = new THREE.Group(), m = mesh(new THREE.SphereGeometry(1, 16, 10).scale(0.026, 0.002, 0.05), wing, -0.02, 0, s * 0.05); m.castShadow = false; w.position.y = 0.028; w.add(m); w.userData.s = s; bee.add(w); const feeler = mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.035, 8), night, 0.066, 0.02, s * 0.012); feeler.rotation.z = -0.8; bee.add(feeler); } }
  bee.scale.setScalar(1.25); bee.visible = false; root.add(bee); let beeIn = false, beeNear = 0, most = 1; // in the story the plant waits for the words: it grows no further than `most`

  const queue = [], p = new THREE.Vector3(), q = new THREE.Vector3(), hold = new THREE.Vector3(), e1 = new THREE.Euler();
  let sunny = false, light = 0, boxed = false, lid = 0, job = null, drip = 0, clock = 0, quietUntil = 0;
  const speak = (text) => { quietUntil = clock + 1.5 + text.length * 0.07; say(text); };
  // remarks wait their turn; each is made once for each plant
  const remark = (pl, key, text) => { if (!pl.told[key] && clock > quietUntil) { pl.told[key] = 1; speak(text); } };
  const lit = (pl) => light * (pl.n ? 1 - lid : 1);
  function water(n) { if (queue.length < 4 && !(job?.n === n && job.t < 0.5) && !queue.includes(n)) { queue.push(n); sound.pop(); } }
  function setSun(on) { sunny = on; sound.chime(); speak(on ? 'Good morning, sun!' : 'The sun goes away. What will the plants do?'); }
  function fresh(quietly) {
    beeIn = false; sunny = boxed = false; queue.length = 0; job = null; can.position.copy(rest); can.rotation.set(0, 0, 0);
    plants.forEach((pl) => Object.assign(pl, { water: 0, grow: 0, stretch: 0, leafy: 0, droop: 0, told: {} }));
    if (quietly === true) return; sound.pop(0.8); speak('Two new seeds. What do they need?');
  }

  function shapePlant(pl, t) {
    const g = pl.grow, up = Math.max(0, (g - 0.16) / 0.84);
    pl.seed.scale.setScalar(1 + 0.25 * S(pl.water, 0, 0.3) * (1 - S(g, 0.1, 0.5)) - 0.35 * S(g, 0.25, 0.7)); // it swells with water, then is used up
    for (const r of pl.roots) r.geo.setDrawRange(0, Math.floor(40 * S(g, r.from, r.to)) * 8 * 6);
    pl.soil.color.lerpColors(DRY, WET, S(pl.water, 0, 0.7));
    pl.green.color.lerpColors(PALE, GREEN, pl.leafy);
    pl.blades.color.copy(pl.green.color); for (const m of [pl.green, pl.blades]) { m.emissive.copy(m.color); m.emissiveIntensity = pl.n ? 0.4 * lid : 0; } // keeps its true color readable through the dim window
    pl.stem.visible = up > 0.005; pl.flower.visible = g > 0.84;
    if (!pl.stem.visible) { pl.leaves.forEach((l) => (l.m.visible = false)); pl.tip.set(0, SOIL, 0.1); return; }
    // walk up the stem, leaning a little more at each step
    const tall = 0.14 + up * 0.86 + pl.stretch * 0.38 * S(up, 0, 0.35), steps = 18, pts = [], lean = [], hook = (1 - pl.leafy) * (1 - S(up, 0.55, 0.9)) * 1.9;
    p.set(0, SOIL - 0.14, 0.17);
    for (let i = 0; i <= steps; i++) {
      const k = i / steps, a = Math.sin(t * 1.1 + pl.n * 2 + k) * 0.035 * k + pl.droop * 2.1 * k * k + hook * S(k, 0.86, 1);
      pts.push(p.clone()); lean.push(a); p.x += (Math.sin(a) * (tall + 0.14)) / steps; p.y += (Math.cos(a) * (tall + 0.14)) / steps;
    }
    pl.bent.bend(pts, lean, 0.013 + 0.012 * g * (1 - 0.55 * pl.stretch));
    for (const l of pl.leaves) {
      const i = Math.min(steps, Math.round(l.at * steps)), first = l.from === 0;
      const open = first ? S(up, 0, 0.3) * (1 - 0.35 * S(g, 0.8, 1)) : S(up, l.from, l.from + 0.32), size = open * (first ? 0.085 : 0.17) * (0.35 + 0.65 * pl.leafy);
      l.m.visible = size > 0.004; if (!l.m.visible) continue;
      l.m.position.copy(pts[i]); l.m.scale.setScalar(size);
      const folded = first ? (1 - S(up, 0.05, 0.4) * pl.leafy) * 0.9 : 0;
      l.m.rotation.set(0, l.turn, 0.35 + folded - pl.droop * 1.5, 'YZX');
      if (first) l.m.rotation.z -= lean[i] * Math.cos(l.turn);
    }
    pl.tip.copy(pts[steps]);
    const bloom = S(g, 0.86, 1) * 0.105; pl.flower.scale.setScalar(Math.max(0.001, bloom)); pl.flower.position.copy(pl.tip);
    e1.set(1.05, 0, -lean[steps] * 0.8, 'ZXY'); pl.flower.rotation.copy(e1); // it looks out at the visitor
  }

  return {
    root, name: 'Grow a seed', rugColor: '#a8d96c', hello: 'Two sunflower seeds in the soil! Press Water to wake them up.',
    get color() { return sunny ? '#9adcf7' : '#a9b3cf'; },
    ask: ['What do you think a seed needs to wake up?', 'What is different about the two plants?', 'Why do you think this one is yellow?'],
    home: 'Put a bean in a wet paper towel in a clear bag. Try one by the window and one in a cupboard. Look every day: a real bean takes about a week.',
    science: 'A dry seed is alive but resting. Water makes it swell and start growing, using food stored in the seed; most seeds, sunflowers included, need no light for this. The root comes out first and the shoot follows. Green leaves then make sugar from light, water and carbon dioxide from the air (photosynthesis), and soil supplies minerals. A plant kept in the dark grows long, thin and yellow as it searches for light, and dies when its stored food runs out. A real sunflower comes up in about 1 to 2 weeks and flowers in roughly 2 to 4 months. Young sunflowers turn to follow the sun by day; grown ones face east, where the morning sun warms them and more bees visit.',
    names: [['Sunflower seed', () => (plants[0].grow < 0.17 ? p.set(X[0], SOIL - 0.42, FRONT + 0.05) : null)], ['Roots', () => (plants[0].grow >= 0.17 && !(telling() && plants[0].grow > 0.4) ? p.set(X[0] + 0.3, SOIL - 0.2, FRONT + 0.05) : null)], ['Leaves', () => (!telling() && plants[0].leafy > 0.6 && plants[0].grow > 0.6 && !plants[0].droop ? p.set(X[0] - 0.45, SOIL + 0.62, 0.2) : null)], ['Watering can', () => (telling() || job ? null : p.set(0, TOP - 0.02, 0.7))], ['Honey bee', () => (bee.visible ? p.copy(bee.position).setY(bee.position.y + 0.16) : null)]],
    next() { if (job?.t < 9 || queue.length) return null; const a = plants[0], thirsty = (o) => o.water < 0.08 && o.grow < 0.97; if (plants.some(thirsty)) return 'water'; return !sunny && a.grow > 0.12 ? 'sun' : a.grow > 0.97 && plants[1].grow > 0.97 ? 'fresh' : null; },
    story: [
      { say: 'This is the story of a sunflower. It begins with one small, stripy seed.', do() { fresh(true); most = 0; }, hold: 1.5, see: { at: [-0.86, 1.25, 0.2], w: 1.6, h: 1.1, pitch: 0.15 } },
      { say: 'The seed is resting in the soil. Then the rain comes! The seed drinks, and it swells.', do() { water(0); water(1); }, hold: 2.5, see: null },
      { say: 'Pop! Out comes a root. It grows down, down, down, to hold on tight and find water.', do() { most = 0.19; }, hold: 2, see: { at: [-0.86, 1.25, 0.2], w: 1.6, h: 1.1, pitch: 0.15 } },
      { say: 'Next, a little stem pushes up. It is bent over, so its soft tip does not get hurt.', do() { most = 0.36; sunny = true; sound.chime(); }, hold: 2, see: { at: [-0.86, 1.6, 0.1], w: 1.7, h: 1.3, pitch: 0.18 } },
      { say: 'Hello, sun! The leaves turn green. They use light, water and air to make food.', do() { most = 0.6; water(0); water(1); }, hold: 2, see: null },
      { say: 'Up it grows! Each day, the young plant turns to follow the sun across the sky.', do() { most = 0.84; }, hold: 3 },
      { say: 'After two or three months, a big yellow flower opens. A real one can be taller than a grown-up!', do() { most = 1; water(0); water(1); }, hold: 3, see: { at: [-0.7, 2.3, 0.1], w: 2.4, h: 1.7, pitch: 0.12 } },
      { say: 'Buzz, buzz! A honey bee comes for a sweet drink, and carries yellow pollen from flower to flower.', do() { beeIn = true; beeNear = 0; sound.buzz(); }, hold: 2.5 },
      { say: 'Pollen helps the flower make new seeds. One sunflower can make hundreds of them!', hold: 1.5 },
      { say: 'One seed drops to the ground, and waits for the rain. Then the story begins again.', hold: 1.5, see: null },
    ],
    leave() { beeIn = false; },
    show: () => [new THREE.Vector3(X[plants[0].water > 0.3 ? 1 : 0], SOIL - 0.2, 0.3)],
    view: { at: [0, 1.88, 0], w: 3.4, h: 2.75, pitch: 0.2 },
    facts: ['Water wakes the seed up. It can even start in the dark, because it has food packed inside!', 'When that food is gone, the plant needs light. Leaves use light to make food, and they turn green.', 'Roots drink the water from the soil. No water makes a plant droopy, just like a thirsty you!', 'Real seeds take days and days to grow. Here the days go by very fast.'],
    actions: [
      { id: 'water', label: 'Water', icon: '<path d="M20 4c7 9 11 14 11 20a11 11 0 0 1-22 0C9 18 13 13 20 4z" fill="#49b4ee"/>', run() { water(0); water(1); } },
      { id: 'sun', label: 'Sun', icon: '<circle cx="20" cy="20" r="8" fill="#ffc62e"/><path d="M20 4v4M20 32v4M4 20h4M32 20h4M9 9l3 3M28 28l3 3M31 9l-3 3M12 28l-3 3" stroke-width="3.500"/>', run: () => setSun(!sunny) },
      { id: 'box', label: 'Dark box', icon: '<path d="M6 12h28v23H6z" fill="#3a3566"/><path d="M4 6h32v7H4z" fill="#6a5fd0"/>', run() { boxed = !boxed; sound.thud(); speak(boxed ? 'It is dark in the box. Will the seed grow in there?' : 'Out of the box! What do you see?'); } },
      { id: 'fresh', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run: () => fresh() },
    ],
    plants, get light() { return light; },
    tap(ray) {
      if (ray.intersectObject(canHit)[0]) { water(0); water(1); return; }
      const h = ray.intersectObjects(plants.map((o) => o.hit))[0]; if (h) water(plants.findIndex((o) => o.hit === h.object));
    },
    update(dt, t, active) {
      if (!active) { // in the hall it is a picture of what can happen; the real plants wait for their visitor
        for (const pl of plants) { const real = { water: pl.water, grow: pl.grow, stretch: pl.stretch, leafy: pl.leafy, droop: pl.droop }; shapePlant(Object.assign(pl, { water: 0.8, grow: pl.n ? 0.6 : 1, stretch: 0, leafy: 1, droop: 0 }), t); Object.assign(pl, real); }
        sun.visible = cover.visible = bee.visible = false; warm.intensity = 0;
        return;
      }
      clock += dt; const tell = telling(); if (!tell) beeIn = false;
      beeNear = Math.max(0, Math.min(1, beeNear + (beeIn ? dt * 0.45 : -dt))); bee.visible = beeNear > 0.01;
      if (bee.visible) { const f = plants[0], k = S(beeNear, 0, 1), w = t * 1.5; q.set(f.x + f.tip.x + Math.cos(w) * 0.13, f.tip.y + 0.06 + Math.sin(w * 1.7) * 0.05, f.tip.z + 0.26 + Math.sin(w) * 0.06); bee.position.set(0.9, 2.9, 0.6).lerp(q, k); bee.rotation.set(0, Math.PI + Math.sin(w) * 0.7, Math.sin(w * 2) * 0.12); bee.children.forEach((c) => { if (c.userData.s) c.rotation.x = c.userData.s * -(0.35 + 0.6 * Math.sin(t * 90)); }); }
      const e = 1 - Math.exp(-2.6 * dt);
      light += ((sunny ? 1 : 0) - light) * e; lid += ((boxed ? 1 : 0) - lid) * (1 - Math.exp(-6 * dt));
      sun.position.set(0, 0.5 + 2.35 * light, -1.25); sun.rotation.z = -t * 0.12; sun.visible = light > 0.03; warm.intensity = 0.8 * light;
      cover.visible = lid > 0.02;

      /* watering */
      if (!job && queue.length) job = { n: queue.shift(), t: 0, wet: 0, from: can.position.clone() };
      let lift = 0;
      if (job) {
        const pl = plants[job.n]; job.t += dt;
        const go = S(job.t, 0, 0.5), tip = S(job.t, 0.45, 0.7) - S(job.t, 1.75, 1.95);
        lift = job.n ? S(job.t, 0, 0.35) - S(job.t, 1.85, 2.2) : 0;
        hold.set(pl.x - 0.5, SOIL + 0.32, 0.52); if (job.t < 9) { can.position.lerpVectors(job.from, hold, go); can.position.y += Math.sin(go * Math.PI) * 0.15; } can.rotation.z = -0.75 * tip;
        if (tip > 0.9) {
          if (!job.wet) { job.wet = 1; sound.pour(); if (pl.water > 0.8) speak('That is plenty! The extra water runs out.'); }
          pl.water = Math.min(1, pl.water + dt * 0.85);
          if ((drip += dt) > 0.05) { drip = 0; can.updateMatrix(); q.set(0.42, 0.3, 0).applyMatrix4(can.matrix).add(root.position); spray(q, { n: 2, color: '#6cc6f5', up: -0.4, out: 0.35 }); }
        }
        if (job.t > 2.05) { if (queue.length) job = null; else { job.t = 9; can.position.lerp(rest, 1 - Math.exp(-7 * dt)); can.rotation.z = 0; if (can.position.distanceTo(rest) < 0.01) { can.position.copy(rest); job = null; } } }
      }
      cover.position.y = TOP + (1 - lid) * 2.6 + lift * lid * 2.3; dim.material.opacity = 0.16 * lid;

      for (const pl of plants) {
        const L = lit(pl), damp = S(pl.water, 0.03, 0.14), fed = pl.grow < PACKED ? 1 : S(L, 0.3, 0.7) * S(pl.leafy, 0.3, 0.7);
        if (!tell || pl.grow < most) pl.grow = Math.min(1, pl.grow + (tell ? 0.075 : 0.046) * damp * fed * dt);
        pl.water = Math.max(0, pl.water - (0.01 + 0.026 * pl.grow) * (0.6 + 0.4 * L) * dt);
        if (pl.grow > 0.2) {
          pl.leafy += ((L > 0.5 ? 1 : 0) - pl.leafy) * (1 - Math.exp(-(L > 0.5 ? 0.5 : 0.05) * dt)) * (L > 0.5 ? damp : 1);
          if (L < 0.5 && pl.grow < 0.75) pl.stretch = Math.min(1, pl.stretch + 0.1 * damp * dt);
        }
        const thirsty = pl.grow > 0.22 && pl.water < 0.05, hungry = pl.grow >= PACKED && L < 0.5 && pl.leafy < 0.5;
        pl.droop += ((thirsty ? 1 : hungry ? 0.22 : 0) - pl.droop) * (1 - Math.exp(-(thirsty ? 0.8 : 2) * dt));
        if (!thirsty) pl.told.thirsty = 0;
        shapePlant(pl, t);
        if (job?.t < 2) continue;
        if (pl.grow > 0.07 && pl.grow < 0.16) remark(pl, 'root', 'Look, a root! It is going down.');
        else if (pl.grow > 0.24 && pl.grow < 0.45) remark(pl, 'shoot', L < 0.5 ? 'It is coming up, even in the dark!' : 'Look, it is coming up!');
        else if (thirsty && pl.droop > 0.5) remark(pl, 'thirsty', 'Oh, it is droopy! What does it need?');
        else if (hungry && pl.stretch > 0.6) remark(pl, 'pale', 'It is tall and yellow. What is it looking for?');
        else if (pl.told.pale && pl.leafy > 0.55) remark(pl, 'greened', 'Look, the light is turning it green!');
        else if (pl.grow > 0.96) remark(pl, 'flower', 'A sunflower!');
      }
    },
  };
}
