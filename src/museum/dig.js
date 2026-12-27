import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, bumps, matte, mesh, narrator, print, rock, surface, table, touchBox, wood } from './things.js';

// A fossil dig. The sand is a real height map: every stroke of the brush takes some away where the finger is, and a
// bone is found only when most of the sand over it has gone. Found bones go to their place on the board, and the teeth
// then tell what the animal ate, which is how scientists know it.
const TOP = 0.6, BED = TOP + 0.1, DEEP = 0.17, W = 3, D = 1.25, Z = 0.62, NX = 96, NZ = 40, BACK = -0.42, FOOT = TOP + 0.12;
const cream = matte('#d8b988', 0.7, 'stone'), pale = matte('#f4ead2', 0.35), dark = matte('#4a3727', 0.9); // fossils take their color from the minerals in the ground
const V2 = (l) => l.map(([x, y]) => new THREE.Vector3(x, y, 0));
const knob = (r, x, y, z = 0) => mesh(new THREE.SphereGeometry(r, 12, 9), cream, x, y, z);
function long(x1, y1, x2, y2, r, z = 0) { // a limb bone: a shaft that is narrow in the middle and widens to two rounded ends
  const g = new THREE.Group(), len = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1), pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10, e = Math.abs(k * 2 - 1); pts.push(new THREE.Vector2(r * (0.72 + 0.62 * e ** 4), (k - 0.5) * len)); }
  const s = mesh(new THREE.LatheGeometry(pts, 14), cream, (x1 + x2) / 2, (y1 + y2) / 2, z); s.rotation.z = a - Math.PI / 2; g.add(s);
  for (const [x, y] of [[x1, y1], [x2, y2]]) for (const k of [-1, 1]) { const b = knob(r * 0.95, x - Math.sin(a) * k * r * 0.72, y + Math.cos(a) * k * r * 0.72, z); b.scale.z = 1.2; g.add(b); } return g;
}
// backbones: a drum, a tall blade above, and side wings; `under` adds the small bones that hang below a tail
const slab6 = (w, h, d, x, y, z) => { const g = new THREE.CylinderGeometry(0.5, 0.62, 1, 8).rotateY(Math.PI / 8); return mesh(g.scale(w, h, d), cream, x, y, z); }; // a small blade of bone
function spine(pts, r0, r1, n, spikes = 0.05, under = 0) {
  const g = new THREE.Group(), c = new THREE.CatmullRomCurve3(V2(pts)), step = c.getLength() / n;
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n, p = c.getPointAt(k), t = c.getTangentAt(k), r = r0 + (r1 - r0) * k, one = new THREE.Group(), sp = spikes * (r / r0);
    one.add(mesh(new THREE.LatheGeometry([[0.001, -0.43], [0.95, -0.43], [1, -0.36], [0.74, 0], [1, 0.36], [0.95, 0.43], [0.001, 0.43]].map(([x, y]) => new THREE.Vector2(x * r * 0.8, y * step)), 12).rotateZ(Math.PI / 2), cream, 0, 0, 0));
    if (sp > 0.012) { one.add(slab6(step * 0.52, sp + r * 0.6, r * 0.36, -step * 0.08, r * 0.75 + sp * 0.5, 0)); const w = slab6(step * 0.4, r * 0.32, r * 2.5, 0, r * 0.35, 0); one.add(w); }
    if (under && k < 0.8) { const v = slab6(step * 0.26, under * (1 - k), r * 0.3, -step * 0.2, -r * 0.7 - under * (1 - k) * 0.5, 0); v.rotation.z = Math.sign(t.x) * -0.35; one.add(v); }
    one.position.set(p.x, p.y, 0); one.rotation.z = Math.atan2(t.y * Math.sign(t.x), Math.abs(t.x)); g.add(one);
  }
  return g;
}
const ribs = (x0, x1, y0, y1, n, deep, wide = 0.1) => { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const k = i / (n - 1), x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k, l = deep * (0.62 + 0.38 * Math.sin((0.12 + k * 0.86) * Math.PI)); for (const s of [-1, 1]) g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x, y, 0), new THREE.Vector3(x - 0.03, y - l * 0.12, s * wide * 0.8), new THREE.Vector3(x - 0.06, y - l * 0.55, s * wide), new THREE.Vector3(x - 0.01, y - l, s * wide * 0.45)]), 14, 0.0135, 7), cream)); } return g; };
// a flat bone, thick and rounded, with real openings through it
function plate(pts, depth, holes = [], z = 0) {
  const curve = (l) => new THREE.SplineCurve([...l, l[0]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(l.length * 6), sh = new THREE.Shape(curve(pts)); for (const h of holes) sh.holes.push(new THREE.Path(curve(h)));
  const bev = Math.min(0.012, depth * 0.3); return mesh(new THREE.ExtrudeGeometry(sh, { depth: depth - bev * 2, bevelEnabled: true, bevelSize: bev * 0.8, bevelThickness: bev, bevelSegments: 3 }), cream, 0, 0, z - depth / 2 + bev);
}
const oval = (x, y, rx, ry, a = 0) => Array.from({ length: 10 }, (_, i) => { const q = (i / 10) * Math.PI * 2, u = Math.cos(q) * rx, v = Math.sin(q) * ry; return [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]; });
const claw = (x, y, len, a, z = 0, r = 0.016) => { const m = mesh(new THREE.ConeGeometry(r, len, 10), cream, x + Math.cos(a) * len * 0.45, y + Math.sin(a) * len * 0.45, z); m.rotation.z = a - Math.PI / 2; return m; };
const join = (...p) => { const g = new THREE.Group(); g.add(...p); return g; };
// a body part is drawn as one mesh per color instead of dozens of little ones
function bake(g) {
  const by = new Map(), out = new THREE.Group(); g.updateMatrixWorld(true);
  g.traverse((o) => { if (!o.isMesh) return; const k = o.material.color.getHex(), geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld); if (!by.has(k)) by.set(k, [o.material, []]); by.get(k)[1].push(geo); });
  for (const [m, list] of by.values()) out.add(mesh(mergeGeometries(list), m)); return out;
}
const fang = (x, y, len, r, up, z) => { const g = new THREE.ConeGeometry(r, len, 10, 5), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const k = q.getY(i) / len + 0.5; q.setX(i, q.getX(i) + (up ? -1 : 1) * 0.22 * len * k * k); } g.computeVertexNormals(); const t = mesh(g, pale, x, y, z); if (!up) t.rotation.z = Math.PI; return t; };
/* side views, feet on y = 0, facing right */
const DINOS = [
  { name: 'Tyrannosaurus rex', food: 'meat', arm: 'A tiny arm with two fingers!', skull: 'A huge skull! Look at those teeth.', ate: 'Yes! Thick, pointed teeth are for biting meat, and even bone. It is Tyrannosaurus rex!', not: 'Look again. These teeth are thick and pointed. They are for biting meat. It is Tyrannosaurus rex!',
    parts: {
      tail: () => spine([[-0.34, 0.88], [-0.72, 0.84], [-1.36, 0.93]], 0.058, 0.013, 19, 0.06, 0.1),
      ribs: () => join(spine([[-0.36, 0.88], [0.05, 0.93], [0.4, 1.02]], 0.058, 0.052, 10, 0.07), ribs(0.0, 0.38, 0.9, 1.0, 7, 0.38, 0.12),
        plate([[-0.4, 0.86], [-0.42, 0.98], [-0.3, 1.04], [-0.12, 1.03], [-0.03, 0.95], [-0.08, 0.86], [-0.2, 0.83]], 0.05, [], 0.06), plate([[-0.18, 0.86], [-0.13, 0.72], [-0.12, 0.56], [-0.2, 0.53], [-0.02, 0.52], [-0.05, 0.57], [-0.08, 0.72], [-0.12, 0.86]], 0.05), plate([[-0.26, 0.86], [-0.34, 0.72], [-0.44, 0.6], [-0.41, 0.58], [-0.29, 0.69], [-0.2, 0.84]], 0.045)),
      neck: () => spine([[0.44, 1.05], [0.55, 1.13], [0.6, 1.24], [0.63, 1.36]], 0.054, 0.046, 7, 0.05),
      arm: () => join(plate([[0.24, 0.92], [0.29, 0.93], [0.36, 0.78], [0.42, 0.72], [0.35, 0.68], [0.3, 0.76]], 0.035), long(0.38, 0.72, 0.42, 0.6, 0.017), long(0.42, 0.6, 0.52, 0.615, 0.012), long(0.52, 0.62, 0.565, 0.635, 0.008, 0.01), long(0.52, 0.61, 0.565, 0.59, 0.008, -0.01), claw(0.57, 0.635, 0.055, -0.35, 0.01, 0.011), claw(0.57, 0.59, 0.055, -0.55, -0.01, 0.011)),
      leg: () => join(long(-0.18, 0.8, 0.02, 0.5, 0.046), long(0.02, 0.49, -0.13, 0.22, 0.034), long(0.0, 0.47, -0.15, 0.23, 0.012, 0.035), long(-0.135, 0.21, -0.03, 0.06, 0.022, 0.018), long(-0.15, 0.21, -0.05, 0.06, 0.018, -0.02), long(-0.03, 0.05, 0.1, 0.03, 0.017), long(-0.04, 0.05, 0.07, 0.03, 0.014, 0.05), long(-0.04, 0.05, 0.07, 0.03, 0.014, -0.05), claw(0.11, 0.035, 0.08, -0.28), claw(0.08, 0.035, 0.07, -0.28, 0.055, 0.014), claw(0.08, 0.035, 0.07, -0.28, -0.055, 0.014)),
      skull: () => {
        const g = join(plate([[0.58, 1.36], [0.57, 1.47], [0.63, 1.57], [0.74, 1.6], [0.86, 1.59], [1.0, 1.57], [1.13, 1.52], [1.21, 1.44], [1.21, 1.37], [1.1, 1.355], [0.95, 1.35], [0.82, 1.375], [0.72, 1.34], [0.66, 1.29], [0.61, 1.29]], 0.14, [oval(0.79, 1.5, 0.032, 0.05, 0.25), oval(0.67, 1.46, 0.034, 0.066, -0.25), oval(0.94, 1.475, 0.062, 0.04, 0.2), oval(1.15, 1.45, 0.03, 0.02, 0.5)]),
          plate([[0.62, 1.27], [0.68, 1.29], [0.78, 1.28], [0.95, 1.25], [1.15, 1.235], [1.19, 1.21], [1.15, 1.17], [0.98, 1.155], [0.8, 1.16], [0.66, 1.19]], 0.12, [oval(0.77, 1.225, 0.028, 0.016)]), mesh(new THREE.BoxGeometry(0.42, 0.14, 0.02), dark, 0.84, 1.48, -0.02));
        for (const z of [-0.052, 0.052]) { for (let i = 0; i < 9; i++) g.add(fang(0.86 + i * 0.038, 1.338, [0.06, 0.078, 0.09, 0.08, 0.092, 0.075, 0.08, 0.062, 0.05][i], 0.0165, false, z)); for (let i = 0; i < 8; i++) g.add(fang(0.88 + i * 0.037, 1.258, [0.045, 0.055, 0.05, 0.058, 0.05, 0.055, 0.045, 0.04][i], 0.013, true, z)); } return g;
      },
    } },
  { name: 'Diplodocus', food: 'plants', skull: 'A little skull! Look at its teeth.', neck: 'What a long neck! It could reach far for leaves.', tail: 'A very long tail, thin like a whip!', ate: 'Yes! Thin teeth like pegs combed the leaves off branches. It is Diplodocus!', not: 'Look again. The teeth are thin pegs, like a comb. They pulled leaves off branches. It is Diplodocus!',
    parts: {
      tail: () => spine([[-0.5, 0.76], [-0.78, 0.7], [-1.08, 0.56], [-1.44, 0.52]], 0.05, 0.006, 26, 0.055, 0.05),
      ribs: () => join(spine([[-0.5, 0.78], [-0.15, 0.84], [0.24, 0.78]], 0.052, 0.05, 10, 0.075), ribs(-0.24, 0.24, 0.82, 0.77, 8, 0.36, 0.13), plate([[-0.56, 0.76], [-0.55, 0.87], [-0.42, 0.92], [-0.28, 0.88], [-0.26, 0.79], [-0.38, 0.74]], 0.05, [], 0.07)),
      neck: () => spine([[0.28, 0.79], [0.55, 0.9], [0.85, 1.12], [1.08, 1.38]], 0.05, 0.022, 15, 0.03),
      arm: () => join(plate([[0.1, 0.8], [0.18, 0.83], [0.26, 0.68], [0.27, 0.55], [0.2, 0.54], [0.17, 0.66]], 0.04), long(0.24, 0.55, 0.17, 0.32, 0.034), long(0.17, 0.31, 0.23, 0.11, 0.022, 0.018), long(0.18, 0.31, 0.24, 0.11, 0.018, -0.02), ...[-0.03, 0, 0.03].map((z) => long(0.235, 0.09, 0.255, 0.025, 0.014, z)), claw(0.26, 0.02, 0.05, -0.2, 0.04)),
      leg: () => join(long(-0.42, 0.76, -0.36, 0.4, 0.042), long(-0.36, 0.39, -0.42, 0.11, 0.03, 0.015), long(-0.38, 0.38, -0.44, 0.11, 0.014, -0.03), ...[-0.035, 0, 0.035].map((z) => long(-0.42, 0.085, -0.36, 0.03, 0.016, z)), ...[-0.035, 0, 0.035].map((z) => claw(-0.35, 0.03, 0.06, -0.35, z, 0.013))),
      skull: () => {
        const g = join(plate([[1.07, 1.42], [1.07, 1.49], [1.13, 1.545], [1.21, 1.54], [1.31, 1.49], [1.41, 1.42], [1.43, 1.39], [1.33, 1.385], [1.2, 1.4], [1.13, 1.39]], 0.085, [oval(1.145, 1.485, 0.022, 0.027), oval(1.235, 1.462, 0.03, 0.017, -0.45)]), plate([[1.1, 1.365], [1.2, 1.375], [1.32, 1.35], [1.42, 1.34], [1.42, 1.315], [1.3, 1.31], [1.16, 1.325]], 0.075), mesh(new THREE.BoxGeometry(0.2, 0.07, 0.02), dark, 1.19, 1.47, -0.01));
        for (const z of [-0.03, 0, 0.03]) for (let i = 0; i < 5; i++) for (const [y, l] of [[1.378, 0.036], [1.345, 0.026]]) { if (!z && i < 4) continue; const p = mesh(new THREE.CapsuleGeometry(0.0052, l, 4, 8), pale, 1.335 + i * 0.021, y, z); p.rotation.z = 0.15; g.add(p); } return g;
      },
    } },
];
const NAMES = { neck: 'Neck bones! They stack up like blocks.', ribs: 'Ribs! You have ribs too. Can you feel them?', arm: 'A front leg!', leg: 'A big leg bone!', tail: 'A long, long tail!' };
const CELLS = [[-1.02, -0.3], [0, -0.3], [1.02, -0.3], [-1.02, 0.3], [0, 0.3], [1.02, 0.3]];

export function createDig({ sound, say, spray, setActions }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.4, 2.5, TOP, 0.1));
  root.add(box(3.1, 2.1, 0.06, '#4f8577', 0, TOP + 1.02, BACK - 0.06, 0.04), box(3, 0.06, 0.14, wood('#c98f4e'), 0, FOOT - 0.03, BACK + 0.03, 0.02));
  const frame = wood('#cf9450'); for (const [w, d, x, z] of [[W + 0.12, 0.07, 0, Z - D / 2 - 0.03], [W + 0.12, 0.07, 0, Z + D / 2 + 0.03], [0.07, D, -W / 2 - 0.03, Z], [0.07, D, W / 2 + 0.03, Z]]) root.add(box(w, 0.26, d, frame, x, TOP + 0.13, z, 0.02));
  root.add(box(W, 0.04, D, '#a87b4a', 0, BED - 0.03, Z, 0.01));
  const geo = new THREE.PlaneGeometry(W, D, NX, NZ).rotateX(-Math.PI / 2), pos = geo.attributes.position, sand = new Float32Array(pos.count).fill(1), rough = sand.map((_, i) => Math.sin(i * 12.9) * 0.3 + bumps(pos.getX(i) * 5, 1, pos.getZ(i) * 5, 3));
  const cols = new Float32Array(pos.count * 3), c1 = new THREE.Color('#dfb676'), c2 = new THREE.Color('#a5794a'), c = new THREE.Color(); geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const bed = mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 0, 0, Z); surface(bed.material, 'soil'); root.add(bed);
  const pebbles = [[-1.32, -0.48, 0.045], [1.38, 0.46, 0.05], [0.5, -0.54, 0.03], [-0.52, 0.52, 0.035], [1.36, -0.5, 0.028], [-1.38, 0.2, 0.026]].map(([x, z, q], i) => { const m = rock(q, ['#a08a72', '#8f8b86'][i % 2], i + 2); m.position.set(x, BED + 0.02, Z + z); root.add(m); return m; });
  /* a soft brush that does the work when the button is pressed */
  const tool = new THREE.Group(), hairs = mergeGeometries(Array.from({ length: 60 }, (_, i) => { const a = i * 2.4, q = Math.sqrt(i / 60); return new THREE.CylinderGeometry(0.006, 0.003, 0.15, 5).rotateZ(Math.cos(a) * q * 0.22).translate(Math.cos(a) * q * 0.075, 0.075, Math.sin(a) * q * 0.026); })); tool.add(mesh(hairs, matte('#5a3d28', 0.9)), box(0.19, 0.07, 0.075, matte('#c9ced6', 0.3), 0, 0.17, 0, 0.012), mesh(new THREE.LatheGeometry([[0.001, 0.2], [0.05, 0.2], [0.028, 0.28], [0.036, 0.42], [0.024, 0.53], [0.001, 0.54]].map(([x, y]) => new THREE.Vector2(x, y)), 20), matte('#c8453b', 0.4))); tool.visible = false; root.add(tool); let toolT = 9; const toolAt = new THREE.Vector3();
  const signs = DINOS.map((q) => { const m = print(1.25, 0.2, '#fff8e8', [[q.name, 0.5, 0.62, '#4a3727']]); m.position.set(0, FOOT + 1.86, BACK + 0.03); m.visible = false; root.add(m); return m; });
  const slab = touchBox(W, 0.02, D, 0, BED + 0.1, Z); root.add(slab);
  let dirty = true, which = 0, asked = false, tale = false, auto = 0, pause = 0, done = 0, wait = 0, last = null, scrape = 0;
  const shapeSand = () => { for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); pos.setY(i, BED - 0.004 + sand[i] * (DEEP + 0.018 * Math.sin(x * 4 + 1) * Math.cos(z * 6)) + rough[i] * 0.004 * sand[i]); c.lerpColors(c2, c1, Math.min(1, sand[i] * 1.2)); c.multiplyScalar(1 + rough[i] * 0.05); cols.set([c.r, c.g, c.b], i * 3); } pos.needsUpdate = geo.attributes.color.needsUpdate = true; geo.computeVertexNormals(); };

  const sets = [], unearth = (k) => (sets[k] ??= Object.entries(DINOS[k].parts).map(([id, make]) => {
    const inner = bake(make()), size = new THREE.Box3().setFromObject(inner), mid = size.getCenter(new THREE.Vector3()), dim = size.getSize(new THREE.Vector3()); mid.z = 0;
    const body = new THREE.Group(), ghost = new THREE.Group(); inner.position.copy(mid).negate(); body.add(inner); root.add(body); // its middle is the handle
    ghost.add(inner.clone()); ghost.traverse((o) => { if (o.isMesh) { o.material = GHOST; o.castShadow = false; } }); ghost.position.set(mid.x, FOOT + mid.y, BACK - 0.022); ghost.scale.z = 0.02; root.add(ghost);
    return { id, body, ghost, k, home: new THREE.Vector3(mid.x, FOOT + mid.y, BACK + 0.06), lie: new THREE.Vector3(), spin: 0, dim, state: 'sand', t: 0 };
  }));
  let parts = unearth(0); const name = (p) => DINOS[p.k][p.id] ?? NAMES[p.id];
  function bury(k) {
    which = k; parts = unearth(k); done = 0; auto = 0; tale = false; signs.forEach((m) => (m.visible = false)); wait = 0; asked = false; sand.fill(1); dirty = true;
    sets.flat().forEach((p) => { p.body.visible = p.ghost.visible = p.k === k; });
    const cells = CELLS.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    parts.forEach((p, i) => { p.state = 'sand'; p.t = 0; const [x, z] = cells[i], turned = p.dim.y > 0.52; p.spin = (turned ? Math.PI / 2 : 0) + (Math.random() - 0.5) * 0.3; p.lie.set(x, BED + 0.05, Z + z); p.body.position.copy(p.lie); p.body.rotation.set(-Math.PI / 2, 0, p.spin); p.body.scale.setScalar(Math.min(1, 0.92 / Math.max(p.dim.x, p.dim.y), 0.5 / Math.min(p.dim.x, p.dim.y))); });
  }
  const p3 = new THREE.Vector3();
  function brush(x, z, amount, r = 0.27) { // x, z on the bed
    for (let i = 0; i < pos.count; i++) { const d = Math.hypot(pos.getX(i) - x, pos.getZ(i) - z); if (d < r) sand[i] = Math.max(0, sand[i] - amount * (1 - (d / r) ** 3)); }
    dirty = true; spray(p3.set(x, BED + 0.2, Z + z).add(root.position), { n: 5, color: '#edc27c', up: 1.1, out: 0.7 });
    if (scrape <= 0) { sound.brush(); scrape = 0.12; }
  }
  const buried = (p) => { let s = 0, n = 0; const wx = Math.min(0.4, p.dim.x * 0.4), wz = Math.min(0.2, p.dim.y * 0.4); for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) - p.lie.x, z = pos.getZ(i) - (p.lie.z - Z); if (Math.hypot(x / wx, z / Math.max(0.12, wz)) < 1) { s += sand[i]; n++; } } return s / n; };
  function dig() { const p = parts.filter((q) => q.state === 'sand').sort((a, b) => buried(a) - buried(b))[0]; if (!p) return; const n = buried(p); brush(p.lie.x + (n > 0.7 ? -0.16 : n > 0.45 ? 0.16 : 0), p.lie.z - Z, 0.75, 0.42); toolT = 0; toolAt.set(p.lie.x, BED + 0.12, p.lie.z); }
  function food() {
    asked = true; talk.speak('Look at the teeth. What did this dinosaur eat?');
    const pick = (g) => () => { if (!asked) return; asked = false; setActions(null); sound.chime(); signs[which].visible = true; talk.speak(g === DINOS[which].food ? DINOS[which].ate : DINOS[which].not); };
    setActions([
      { id: 'meat', label: 'Meat', icon: '<path d="M13 27c-6-8 0-21 11-21 9 0 13 8 9 15-4 8-13 12-20 6z" fill="#d9534a"/><circle cx="25" cy="15" r="4" fill="#fff"/><path d="M13 27l-7 7" stroke-width="5"/>', run: pick('meat') },
      { id: 'plants', label: 'Plants', icon: '<path d="M7 33C3 15 15 5 35 6c1 19-9 31-24 25" fill="#5da53c"/><path d="M6 36C12 26 18 19 27 14"/>', run: pick('plants') },
    ]);
  }
  const tag = (id, x, y) => { const p = parts.find((q) => q.id === id); return p.state === 'home' || p.state === 'wiggle' ? p.home.clone().add(p3.set(x, y, 0.12)) : null; };
  const uncover = (n) => { auto = n; pause = 0; };
  bury(0); shapeSand();
  return {
    root, name: 'Dinosaur dig', color: '#f0a868', hello: 'Dinosaur bones are hiding in this sand! Press Brush to find them.',
    ask: ['What do you think is hiding there?', 'Which part of the body is that?', 'What do the teeth tell us?'],
    home: 'Hide spoons and blocks in a tray of dry rice or sand. Brush them out with a paintbrush and guess what each one is. Stay close: small pieces can choke.',
    science: 'When a dinosaur died and was quickly covered by mud or sand, its bones could last. Over a very long time, water left minerals inside them, and the bones became fossils. Teeth show what an animal ate: Tyrannosaurus rex had thick, pointed teeth that could crush bone, while Diplodocus had thin, peg-like teeth at the front of its mouth, good for stripping leaves off branches, which it swallowed without chewing. The two never met: Diplodocus lived about 150 million years ago, Tyrannosaurus rex about 68 to 66 million years ago. Both skeletons are drawn at the same size here, though Diplodocus was about twice as long.',
    names: [['Skull', () => tag('skull', 0.02, 0.38)], ['Ribs', () => tag('ribs', 0.02, 0.42)], ['Tail', () => tag('tail', -0.1, 0.2)], ['Arm', () => (which ? null : tag('arm', 0.36, -0.08))], ['Front leg', () => (which ? tag('arm', 0.34, -0.1) : null)], ['Leg', () => tag('leg', -0.36, -0.12)]],
    next: () => (asked || auto || parts.some((p) => p.state === 'fly') ? null : done < 6 ? 'dig' : wait > 50 ? 'new' : null),
    show: () => { const p = parts.find((q) => q.state === 'sand'); return p ? [p.lie.clone().add(p3.set(-0.3, 0.15, 0)), p.lie.clone().add(p3.set(0.3, 0.15, 0))] : [parts.at(-1).home]; },
    view: { at: [0, 1.42, 0.35], w: 3.35, h: 2.7, pitch: 0.5 },
    facts: ['Dinosaurs lived long, long ago. Their bones lay under the ground, and slowly became hard like stone. We call them fossils!', 'Scientists brush very gently, so the bones do not break.', 'Nobody has ever seen a living T. rex. Bones and teeth tell us what it was like.', 'T. rex and Diplodocus never met. Diplodocus lived many millions of years before!'],
    story: [
      { say: 'Once, a mighty dinosaur walked here. That was about sixty-six million years ago, before there were any people!', do() { bury(0); tale = true; talk.reset(); }, hold: 1.5, see: null },
      { say: 'When it died, sand and mud covered its bones. They stayed safe under the ground.', hold: 1.5, see: { at: [0, TOP + 0.15, 0.6], w: 3.1, h: 1.4, pitch: 0.55 } },
      { say: 'Water trickled through, and left tiny bits of stone inside them. Slowly, the bones turned into fossils.', hold: 1.5 },
      { say: 'In 1902, a man named Barnum Brown went looking for fossils in the dry hills of Montana.', hold: 1 },
      { say: 'And there he saw a bone! Brush, brush, very gently. What could it be?', do: () => uncover(1), hold: 3 },
      { say: 'The rock was very hard, and it took weeks and weeks. Bone by bone, they got them out.', do: () => uncover(5), hold: 9, see: null },
      { say: 'Look at those teeth! They are thick and pointed. They could bite right through bone.', hold: 2, see: { at: [0.85, FOOT + 1.36, BACK], w: 1.2, h: 0.9, pitch: 0.05 } },
      { say: 'Nobody had ever found one like it. It got the name Tyrannosaurus rex. Rex means king!', do() { signs[0].visible = true; }, hold: 2, see: null },
      { say: 'More bones are still hiding in the ground today. What will you find?', do() { bury(1); }, hold: 1.5 },
    ],
    actions: [
      { id: 'dig', label: 'Brush', icon: '<path d="M33 5L20 18" stroke-width="5"/><path d="M14 16l10 10-4 5c-5 5-10 4-15 5 1-5 0-10 5-16z" fill="#e0a45c"/>', run() { if (tale) { tale = false; wait = 0; } auto = 0; dig(); } },
      { id: 'new', label: 'New dinosaur', icon: '<path d="M4 34c3-13 29-13 32 0z" fill="#edc27c"/><path d="M15 18l10-9M13 14c-4 0-4 6 0 6 0 4 6 4 5 0M27 13c4 0 4-6 0-6 0-4-6-4-5 0" fill="#fff"/>', run() { if (asked) setActions(null); bury(1 - which); talk.reset(); sound.pop(0.8); talk.speak('More sand! Who is hiding here?'); } },
      { id: 'again', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { if (asked) setActions(null); bury(which); talk.reset(); sound.pop(0.8); talk.speak('The bones are under the sand again. Can you find them?'); } },
    ],
    get state() { return { which, done, asked, left: parts.map((p) => [p.id, p.state, +buried(p).toFixed(2)]) }; },
    leave() { asked = false; auto = 0; toolT = 9; if (done === 6) wait = 99; },
    down(ray) {
      last = null; if (tale) { tale = false; auto = 0; wait = 0; } const h = ray.intersectObject(slab)[0];
      if (h) { last = root.worldToLocal(h.point.clone()); brush(last.x, last.z - Z, 0.5, 0.32); return; }
      const b = ray.intersectObjects(parts.filter((p) => p.state === 'home').map((p) => p.body), true)[0];
      if (b) { const p = parts.find((q) => { let o = b.object; while (o && o !== q.body) o = o.parent; return o; }); p.t = 0; p.state = 'wiggle'; sound.pop(1.2); if (!asked) talk.speak(name(p)); }
    },
    move(ray) { if (!last) return; const h = ray.intersectObject(slab)[0]; if (!h) return; const q = root.worldToLocal(h.point.clone()), d = q.distanceTo(last); if (d < 0.05) return; const n = Math.min(8, Math.ceil(d / 0.12)); for (let i = 1; i <= n; i++) brush(last.x + ((q.x - last.x) * i) / n, last.z + ((q.z - last.z) * i) / n - Z, 0.28); last = q; },
    update(dt, t, active) {
      talk.tick(dt); scrape -= dt;
      if (auto && (pause -= dt) < 0) { if (done < 6) { pause = 0.32; dig(); } else auto = 0; }
      toolT += dt; tool.visible = toolT < 0.75; if (tool.visible) { const k = Math.min(1, toolT / 0.7); tool.position.set(toolAt.x + Math.sin(k * Math.PI * 4) * 0.2, toolAt.y + 0.03 + 0.4 * THREE.MathUtils.smoothstep(k, 0.8, 1), toolAt.z); tool.rotation.set(0.45, 0, -0.35 * Math.cos(k * Math.PI * 4)); tool.scale.setScalar(1.35 * Math.min(1, toolT * 9) * (1 - THREE.MathUtils.smoothstep(k, 0.85, 1))); }
      if (dirty) {
        shapeSand(); dirty = false;
        for (const p of parts) if (p.state === 'sand' && buried(p) < 0.34) { p.state = 'fly'; p.t = -0.35; done++; if (auto) auto--; if (active) { sound.chime(); talk.hurry(); talk.speak(name(p)); } }
      }
      for (const p of parts) {
        if (p.state === 'fly') {
          p.t += dt / 1.1; const k = THREE.MathUtils.smootherstep(p.t, 0, 1);
          p.body.position.lerpVectors(p.lie, p.home, k); p.body.position.y += Math.sin(k * Math.PI) * 0.45; p.body.position.z += Math.sin(k * Math.PI) * 0.35;
          p.body.rotation.set((-Math.PI / 2) * (1 - k), 0, p.spin * (1 - k)); p.body.scale.setScalar(THREE.MathUtils.lerp(p.body.scale.x, 1, k)); if (p.t >= 1) { p.state = 'home'; if (active) sound.click(); }
        } else if (p.state === 'wiggle') { p.t += dt * 2; p.body.rotation.z = Math.sin(p.t * 14) * 0.08 * Math.max(0, 1 - p.t); if (p.t > 1) p.state = 'home'; }
      }
      if (active && done === 6 && !asked && !tale && wait < 50 && parts.every((p) => p.state === 'home') && (wait += dt) > 2.6) { wait = 99; food(); }
    },
  };
}
const GHOST = new THREE.MeshStandardMaterial({ color: '#3f7163', roughness: 1 });
