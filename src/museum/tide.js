import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bakeAll, bumps, matte, mesh, metal, narrator, table, water } from './things.js';
import { earthMap, globe } from './planets.js';

// A rocky shore, cut open, with the Earth and the Moon above it. The water follows from where our beach (the orange flag) is
// in the two bulges the Moon makes in the sea: level = cos(2 x angle between beach and Moon). Every animal looks only at whether
// the water covers the place where it sits, and then does what its own kind does.
const TOP = 0.7, TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), S = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const W = 1.75, FRONT = 0.6, BACK = -0.5, POOL = 0.44, HIGH = 0.76, LOW = 0.2, LUNAR = 0.0366; // LUNAR: how far the Moon itself moves while the Earth turns once under it
const PROFILE = [[-1.75, 0.93], [-1.25, 0.87], [-0.92, 0.66], [-0.66, 0.52], [-0.52, 0.34], [-0.2, 0.27], [0.1, 0.28], [0.27, 0.36], [0.38, 0.51], [0.52, 0.49], [0.72, 0.33], [0.98, 0.22], [1.3, 0.13], [1.75, 0.1]];

/* the rock: a grid of heights, above the table */
const NX = 161, NZ = 61, grid = (() => {
  const g = new Float32Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = -W + (2 * W * i) / (NX - 1), z = FRONT + ((BACK - FRONT) * j) / (NZ - 1); let k = 0; while (k < PROFILE.length - 2 && x > PROFILE[k + 1][0]) k++;
    const [a, p] = PROFILE[k], [b, q] = PROFILE[k + 1], low = p + (q - p) * S(x, a, b), cliff = S(-z, 0.1 + 0.05 * Math.sin(x * 3.1), 0.47), rough = 0.075 * bumps(x * 2.6, 3, z * 2.6, 2) + 0.032 * bumps(x * 9, 7, z * 9, 2);
    g[j * NX + i] = low + (Math.max(low, 1) - low) * cliff + rough * (low < 0.2 && cliff < 0.1 ? 0.35 : 0.85);
  } return g;
})();
function H(x, z) { const u = Math.min(NX - 1.001, Math.max(0, ((x + W) / (2 * W)) * (NX - 1))), v = Math.min(NZ - 1.001, Math.max(0, ((z - FRONT) / (BACK - FRONT)) * (NZ - 1))), i = u | 0, j = v | 0, a = u - i, b = v - j, n = j * NX + i; return (grid[n] * (1 - a) + grid[n + 1] * a) * (1 - b) + (grid[n + NX] * (1 - a) + grid[n + NX + 1] * a) * b; }
const slope = (x, z) => V(H(x - 0.03, z) - H(x + 0.03, z), 0.06, H(x, z - 0.03) - H(x, z + 0.03)).normalize();
function onCliff(x, y) { let z = 0; while (z > BACK + 0.02 && H(x, z) < y) z -= 0.004; return { p: V(x, TOP + H(x, z), z), n: slope(x, z) }; } // the place at height y on the wall behind
const wetAt = (x, level) => (x > -0.68 && x < 0.44 ? Math.max(level, POOL) : level); // the pool keeps its water

function shore() {
  const pos = [], col = [], idx = [], c = new THREE.Color(), pick = (h, x, z, face) => {
    const n = bumps(x * 5, h * 5, z * 5, 3), m = bumps(x * 2.2 + 5, h * 3, z * 2.2, 2);
    if (face) { c.set(['#6f6259', '#7d6e62', '#655850', '#857566'][Math.floor(((h + 0.05 * m + x * 0.05) * 11 + 40)) % 4]); return c.multiplyScalar(0.92 + 0.25 * n); }
    c.set('#8b7d6f').lerp(new THREE.Color('#62574f'), S(n, -0.15, 0.4)); if (h > 0.82) c.lerp(new THREE.Color(m > 0.12 ? '#c79a3c' : '#54504c'), 0.55 * S(h + 0.1 * n, 0.82, 0.92)); // lichen, up in the splash zone
    if (h < 0.6 && m > 0.02) c.lerp(new THREE.Color('#5f7d3d'), 0.6 * S(m, 0.02, 0.2) * S(0.6 - h, 0, 0.1)); if (h < 0.36) c.lerp(new THREE.Color(x < 0.4 ? (n > 0 ? '#c88d98' : '#cdb48b') : '#d8c194'), S(0.36 - h, 0, 0.12)); return c;
  }, put = (x, y, z, face) => { pos.push(x, TOP + y, z); pick(y, x, z, face); col.push(c.r, c.g, c.b); }, quads = (start, w, h) => { for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = start + j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) put(-W + (2 * W * i) / (NX - 1), grid[j * NX + i], FRONT + ((BACK - FRONT) * j) / (NZ - 1)); quads(0, NX, NZ);
  const side = (n, at) => { const s = pos.length / 3; for (let r = 0; r < 14; r++) for (let i = 0; i < n; i++) { const [x, z] = at(i / (n - 1)); put(x, (H(x, z) * r) / 13, z, true); } quads(s, n, 14); };
  side(NX, (k) => [-W + 2 * W * k, FRONT]); side(50, (k) => [W, FRONT + (BACK - FRONT) * k]); side(50, (k) => [-W, BACK + (FRONT - BACK) * k]); side(60, (k) => [W - 2 * W * k, BACK]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = matte('#ffffff', 0.92, 'stone'); m.vertexColors = true; return mesh(g, m);
}

/* the sea: its top, the cut front and the right side, pulled to the water level all the time */
function sea() {
  const nx = 150, nz = 9, top = nx * nz, sides = nx + 40, pos = new Float32Array((top + sides * 2) * 3), nor = new Float32Array(pos.length), idx = [], g = new THREE.BufferGeometry(), px = (i) => -W + 0.002 + ((2 * W - 0.004) * i) / (nx - 1), pz = (j) => FRONT - 0.002 + ((BACK - FRONT) * j) / (nz - 1);
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.push(a, a + 1, a + nx, a + 1, a + nx + 1, a + nx); }
  for (let i = 0; i < sides - 1; i++) { if (i === nx - 1) continue; const a = top + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const at = Array.from({ length: sides }, (_, i) => (i < nx ? [px(i), FRONT - 0.002] : [W - 0.002, FRONT - 0.002 + ((BACK - FRONT) * (i - nx)) / 39])); at.forEach((_, i) => { for (const k of [0, 1]) nor.set(i < nx ? [0, 0, 1] : [1, 0, 0], (top + i * 2 + k) * 3); });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(V(0, TOP + 0.5, 0), 2.2);
  const mat = water('#3a9cc6', 0.3); mat.side = THREE.DoubleSide; const m = new THREE.Mesh(g, mat); m.renderOrder = 2; m.raycast = () => {};
  m.userData.set = (level, t) => {
    const wave = (x, z) => { const l = wetAt(x, level), k = l > level + 0.001 ? 0.25 : 1; return [l + k * (0.007 * Math.sin(x * 5 + z * 3 - t * 1.5) + 0.004 * Math.sin(x * 11 - z * 7 - t * 2.3)), k]; };
    for (let j = 0, n = 0; j < nz; j++) for (let i = 0; i < nx; i++, n += 3) { const x = px(i), z = pz(j), [y, k] = wave(x, z), d = k * (0.035 * Math.cos(x * 5 + z * 3 - t * 1.5) + 0.044 * Math.cos(x * 11 - z * 7 - t * 2.3)); pos[n] = x; pos[n + 1] = TOP + y; pos[n + 2] = z; nor[n] = -d; nor[n + 1] = 1; nor[n + 2] = 0; }
    at.forEach(([x, z], i) => { const h = H(x, z), y = Math.max(h, wave(x, z)[0]); pos.set([x, TOP + h, z, x, TOP + y, z], (top + i * 2) * 3); }); g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  }; return m;
}

/* a sea star: five thick arms, white bumps on top. `pose` bends the arms while it creeps */
function seaStar(size, color) {
  const A = 121, R = 13, base = [], idx = [], edge = (a) => { const s = Math.abs(a), k = 0.27 / (Math.sin(s) + 0.13 * Math.cos(s) + 0.001); return Math.min(k, 1 - 1.1 * s * s) * 0.995; };
  const spot = (arm, off, q) => { const r = q * edge(off); return { arm, off, r, y: 0.2 * (1 - 0.45 * r) * Math.sqrt(Math.max(0, 1 - q ** 2.6)) * (0.8 + 0.2 * Math.cos(off * 3)) }; };
  for (let i = 0; i < A; i++) { const f = (i / (A - 1)) * 5 + 0.5, arm = Math.floor(f) % 5, k = ((i / (A - 1)) * 5 + 0.5 - Math.floor(f)) * 2 - 1, off = Math.sign(k) * Math.abs(k) ** 1.7 * (Math.PI / 5); for (let j = 0; j < R; j++) base.push(spot(arm, off, Math.sin((j / (R - 1)) * Math.PI / 2))); }
  for (let i = 0; i < A - 1; i++) for (let j = 0; j < R - 1; j++) { const a = i * R + j; idx.push(a, a + 1, a + R, a + 1, a + R + 1, a + R); }
  const g = new THREE.BufferGeometry(), p = new Float32Array(base.length * 3); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx); const body = mesh(g, matte(color, 0.55, 'skin')); body.material.side = THREE.DoubleSide;
  const dots = []; for (let a = 0; a < 5; a++) for (let i = 1; i < 12; i++) for (const s of [-0.62, -0.25, 0.15, 0.55]) { const r = (i + (s > 0 ? 0.5 : 0)) / 12.5, off = Math.atan2(s * 0.27 * (1 - 0.5 * r) + 0.02 * Math.sin(i * 7 + s * 9), r + 0.03); if (Math.abs(off) < 0.6 && r < edge(off) * 0.94) dots.push(spot(a, off, r / edge(off))); }
  const white = new THREE.InstancedMesh(new THREE.SphereGeometry(0.019, 5, 4), matte('#f6eadf', 0.6), dots.length), o = new THREE.Object3D(); const root = new THREE.Group(); root.add(body, white); root.scale.setScalar(size);
  const bend = (q, w) => { const a = q.arm * (TAU / 5) + q.off + w[q.arm] * q.r * q.r; return [Math.cos(a) * q.r, q.y + 0.02, Math.sin(a) * q.r]; };
  root.userData.pose = (w) => { base.forEach((q, i) => p.set(bend(q, w), i * 3)); g.attributes.position.needsUpdate = true; g.computeVertexNormals(); dots.forEach((q, i) => { o.position.set(...bend(q, w)); o.updateMatrix(); white.setMatrixAt(i, o.matrix); }); white.instanceMatrix.needsUpdate = true; };
  root.userData.pose([0.1, -0.15, 0.2, -0.1, 0.1]); return root;
}

/* a green anemone: a soft column with a ring of sticky arms. open = 1: spread out; 0: arms folded inside, a wet round lump */
function anemone(size) {
  const root = new THREE.Group(), o = new THREE.Object3D(), N = 54, arm = new THREE.ConeGeometry(0.075, 0.72, 8, 6).translate(0, 0.36, 0), q = arm.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) + 0.3 * q.getY(i) ** 2); arm.computeVertexNormals();
  const col = new THREE.LatheGeometry(Array.from({ length: 13 }, () => new THREE.Vector2(0.5, 0)), 36), cp = col.attributes.position, skin = matte('#6f8f4a', 0.5, 'skin'), body = mesh(col, skin), disc = mesh(new THREE.CircleGeometry(0.5, 40).rotateX(-Math.PI / 2), matte('#a6d58d', 0.5, 'skin')), mouth = mesh(new THREE.SphereGeometry(0.09, 16, 8), matte('#7fb56d', 0.45, 'skin')); mouth.scale.set(1.4, 0.4, 0.8); skin.side = THREE.DoubleSide;
  const arms = new THREE.InstancedMesh(arm, matte('#7fcf78', 0.45, 'skin'), N); arms.castShadow = true; arms.frustumCulled = false; root.add(body, disc, mouth, arms); root.scale.setScalar(size);
  root.userData.pose = (open, t) => {
    const e = open * open * (3 - 2 * open);
    for (let s = 0; s <= 36; s++) for (let j = 0; j < 13; j++) { const v = j / 12, a = (s / 36) * TAU, r1 = 0.56 - 0.1 * Math.sin(v * Math.PI) + 0.06 * v ** 4, y1 = 0.7 * v, th = v * 1.5, r0 = 0.62 * Math.cos(th) ** 0.7, y0 = 0.46 * Math.sin(th), rib = 1 + 0.03 * Math.sin(a * 18) * v; cp.setXYZ(s * 13 + j, Math.cos(a) * (r0 + (r1 - r0) * e) * rib, y0 + (y1 - y0) * e, Math.sin(a) * (r0 + (r1 - r0) * e) * rib); }
    cp.needsUpdate = true; col.computeVertexNormals(); disc.position.y = mouth.position.y = 0.2 + 0.47 * e; disc.scale.setScalar(0.35 + 0.75 * e); disc.visible = mouth.visible = e > 0.1; arms.visible = e > 0.03;
    for (let i = 0; i < N; i++) { const ring = i % 3, a = (i / N) * TAU, r = (0.48 - ring * 0.085) * (0.45 + 0.6 * e), lean = -1.3 + e * (2.35 - ring * 0.42) + 0.13 * e * Math.sin(t * 0.9 + a * 3 + ring); o.position.set(Math.cos(a) * r, 0.18 + 0.48 * e, Math.sin(a) * r); o.rotation.set(lean, Math.PI / 2 - a, 0, 'YXZ'); o.scale.setScalar(0.2 + (0.8 - ring * 0.1) * e); o.updateMatrix(); arms.setMatrixAt(i, o.matrix); } arms.instanceMatrix.needsUpdate = true;
  }; root.userData.pose(1, 0); return root;
}

/* a hermit crab in an old snail shell; out = 1: walking about, 0: pulled inside with a claw in the door */
function hermit(size) {
  const root = new THREE.Group(), tube = [], colr = [], idx = [], c = new THREE.Color(), n = 90, m = 18, apex = V(-0.62, 0.76, 0).normalize(), side = V(0.76, 0.62, 0).normalize(), deep = V(0, 0, 1), v = V(0, 0, 0), out = V(0, 0, 0);
  for (let i = 0; i <= n; i++) { const k = i / n, g = 0.07 * (1 / 0.07) ** k, a = k * TAU * 4 - 0.5; out.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(deep, Math.sin(a)); for (let j = 0; j <= m; j++) { const b = (j / m) * TAU, ridge = 1 + 0.05 * Math.sin(b * 6); v.copy(apex).multiplyScalar(1.25 * (1 - g) + Math.sin(b) * 0.47 * g * ridge).addScaledVector(out, 0.4 * g + Math.cos(b) * 0.42 * g * ridge); tube.push(v.x, v.y, v.z); c.set('#c9a06a').lerp(new THREE.Color('#6d4a30'), S(Math.sin(k * 95 + Math.sin(b * 2)), 0.1, 0.8) * 0.75); colr.push(c.r, c.g, c.b); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; idx.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tube, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); g.setIndex(idx); g.computeVertexNormals(); const sm = matte('#ffffff', 0.5); sm.vertexColors = true; sm.side = THREE.DoubleSide; const shell = mesh(g, sm, 0, 0.62, 0); root.add(shell);
  const brown = matte('#7d5638', 0.5), blue = matte('#3f86d8', 0.4), black = matte('#15171b', 0.2), red = matte('#c9452f', 0.5), body = new THREE.Group(), rod = (a, b, r1, r2, mat) => { const d = b.clone().sub(a), k = mesh(new THREE.CylinderGeometry(r2, r1, d.length(), 10).translate(0, d.length() / 2, 0), mat); k.position.copy(a); k.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return k; };
  const head = new THREE.Group(), chest = mesh(new THREE.SphereGeometry(0.24, 20, 14), brown, 0.35, 0.34, 0.12); chest.scale.set(1.25, 0.8, 0.9); head.add(chest); for (const s of [-1, 1]) head.add(rod(V(0.55, 0.42, 0.12 + s * 0.08), V(0.68, 0.64, 0.12 + s * 0.1), 0.03, 0.028, brown), mesh(new THREE.SphereGeometry(0.05, 12, 8), black, 0.69, 0.66, 0.12 + s * 0.1), rod(V(0.58, 0.38, 0.12 + s * 0.1), V(1.15, 0.72, 0.12 + s * 0.36), 0.014, 0.006, red)); body.add(bakeAll(head));
  const legs = []; for (const s of [-1, 1]) for (const i of [0, 1]) { const l = new THREE.Group(), kn = V(0.2 - i * 0.12, 0.2, s * 0.36), tip = V(0.34 - i * 0.24, -0.3, s * 0.5); l.add(rod(V(0, 0, 0), kn, 0.065, 0.055, brown), rod(kn, kn.clone().lerp(tip, 0.6), 0.055, 0.04, brown), rod(kn.clone().lerp(tip, 0.6), tip, 0.045, 0.014, blue)); const b = bakeAll(l); b.position.set(0.42 - i * 0.12, 0.32, 0.12 + s * 0.1); b.userData.k = (s > 0 ? 0 : Math.PI) + i * Math.PI; legs.push(b); body.add(b); }
  const claws = [-1, 1].map((s) => { const l = new THREE.Group(), big = s > 0 ? 1.25 : 0.95, w = V(0.3, -0.14, s * 0.12); l.add(rod(V(0, 0, 0), w, 0.07, 0.08, brown)); const palm = mesh(new THREE.SphereGeometry(0.13 * big, 16, 12), brown, w.x + 0.1, w.y, w.z); palm.scale.set(1.3, 0.8, 0.8); l.add(palm, rod(V(w.x + 0.18, w.y + 0.04, w.z), V(w.x + 0.4 * big, w.y + 0.03, w.z - 0.02), 0.05, 0.015, blue), rod(V(w.x + 0.18, w.y - 0.05, w.z), V(w.x + 0.36 * big, w.y - 0.04, w.z), 0.05, 0.015, blue)); const b = bakeAll(l); b.position.set(0.5, 0.3, 0.12 + s * 0.12); body.add(b); return b; });
  root.add(body); root.scale.setScalar(size);
  root.userData.pose = (o, step, t) => { const e = o * o * (3 - 2 * o); shell.position.y = 0.36 + 0.26 * e; shell.rotation.z = -0.25 * (1 - e) + 0.03 * Math.sin(step * 2) * e; body.position.set(-0.42 * (1 - e), 0.02 * (1 - e), 0); body.scale.setScalar(0.45 + 0.55 * e); legs.forEach((l) => { l.rotation.set(Math.max(0, Math.cos(step + l.userData.k)) * 0.35 * e, 0.4 * Math.sin(step + l.userData.k) * e, 1.2 * (1 - e)); }); claws.forEach((l, i) => { l.rotation.z = 0.12 * Math.sin(t * 1.3 + i * 2) * e; }); };
  root.userData.pose(1, 0, 0); return root;
}

export function createTide({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say), o = new THREE.Object3D(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), UP = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1); root.add(table(3.8, 1.4, TOP, 0.05), shore()); const tide = sea(); root.add(tide);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // places on the wall, not too near each other
  const places = (n, xs, ys, gap, turn = 0.5) => { const list = []; for (let k = 0; k < 900 && list.length < n; k++) { const x = xs[0] + rnd() * (xs[1] - xs[0]), y = ys[0] + rnd() * (ys[1] - ys[0]), s = onCliff(x, y); if (list.some((p) => p.p.distanceTo(s.p) < gap)) continue; list.push({ ...s, y: s.p.y - TOP, size: 0.75 + rnd() * 0.6, phase: rnd() * TAU, spin: rnd() * TAU, turn, open: 1 }); } return list; };

  /* barnacles: a little cone of plates glued to the rock, a door in the top, and feathery legs that comb the water */
  const barn = [...places(17, [-0.62, 0.2], [0.6, 0.71], 0.1), ...places(13, [0.72, 1.55], [0.6, 0.71], 0.115)], M = barn.length;
  const cone = new THREE.CylinderGeometry(0.03, 0.056, 0.052, 42, 4, true).translate(0, 0.022, 0), kp = cone.attributes.position; for (let i = 0; i < kp.count; i++) { const a = Math.atan2(kp.getZ(i), kp.getX(i)), k = 1 + 0.07 * Math.sin(a * 14) - 0.11 * Math.max(0, Math.cos(a * 6)) ** 8; kp.setX(i, kp.getX(i) * k); kp.setZ(i, kp.getZ(i) * k); } cone.computeVertexNormals();
  const cm = matte('#e6dfd0', 0.8, 'stone'); cm.side = THREE.DoubleSide; const cones = new THREE.InstancedMesh(cone, cm, M), holes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.029, 20).rotateX(-Math.PI / 2).translate(0, 0.036, 0), matte('#3a2c33', 0.9), M);
  const door = (s) => new THREE.SphereGeometry(0.027, 10, 5, 0, TAU, 0, Math.PI / 2).scale(0.5, 0.75, 1).translate(s * 0.013, 0, 0), doors = [-1, 1].map((s) => new THREE.InstancedMesh(door(s), matte('#cfc6b6', 0.6), M));
  const feathers = []; for (let i = 0; i < 10; i++) { const k = (i % 2 ? 1 : -1) * (Math.floor(i / 2) + 0.5) / 5, L = 0.085 * (1 - 0.35 * Math.abs(k)), pts = [0, 0.33, 0.66, 1].map((s) => V(k * 0.075 * s + k * 0.008, L * Math.sin(s * 1.75) , 0.05 * s * s)); const cv = new THREE.CatmullRomCurve3(pts); feathers.push(new THREE.TubeGeometry(cv, 6, 0.0016, 3)); const hp = [], hn = []; for (let j = 1; j < 11; j++) { const a = cv.getPoint(j / 11), l = 0.012 * (1 - j / 16); for (const s of [-1, 1]) { hp.push(a.x, a.y - 0.0012, a.z, a.x, a.y + 0.0012, a.z, a.x + s * l, a.y + l * 0.5, a.z + l * 0.5); hn.push(0, 0, 1, 0, 0, 1, 0, 0, 1); } } const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(hn, 3)); h.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((hp.length / 3) * 2), 2)); feathers.push(h); }
  const fm = matte('#f3d9b4', 0.7); fm.side = THREE.DoubleSide; const combs = new THREE.InstancedMesh(mergeGeometries(feathers.map((f) => (f.index ? f.toNonIndexed() : f))), fm, M);
  cones.castShadow = cones.receiveShadow = true; barn.forEach((b, i) => { b.q = new THREE.Quaternion().setFromUnitVectors(UP, b.n).multiply(q0.setFromAxisAngle(UP, (b.spin - Math.PI) * 0.25)); b.size *= 1.25; o.position.copy(b.p).addScaledVector(b.n, -0.004); o.quaternion.copy(b.q); o.scale.setScalar(b.size); o.updateMatrix(); cones.setMatrixAt(i, o.matrix); holes.setMatrixAt(i, o.matrix); }); root.add(cones, holes, ...doors, combs);

  /* mussels: two dark blue shells on a hinge, narrow end down, held to the rock by threads */
  const muss = places(24, [0.2, 0.74], [0.49, 0.6], 0.056), K = muss.length, valve = (s) => { const g = new THREE.SphereGeometry(1, 16, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = Math.max(0, p.getZ(i)), w = 0.42 + 0.58 * S(y, -1, 0.35); p.setXYZ(i, x * 0.036 * w + 0.012 * (1 - y) * 0.4, y * 0.068 + 0.05, s * z * 0.021 * (0.6 + 0.4 * w)); } g.computeVertexNormals(); return g; };
  const vm = matte('#2b3350', 0.35); vm.side = THREE.DoubleSide; const valves = [-1, 1].map((s) => { const m = new THREE.InstancedMesh(valve(s), vm, K); m.castShadow = true; return m; }), frill = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6).scale(0.026, 0.056, 0.007).translate(0.007, 0.055, 0), matte('#f0a24a', 0.5, 'skin'), K);
  muss.forEach((b) => { b.q = new THREE.Quaternion().setFromUnitVectors(UP, b.n.clone().add(V(0, 0.5, 0.2)).normalize()).multiply(q0.setFromAxisAngle(UP, Math.PI / 2 + (rnd() - 0.5) * 1.5)); b.size *= 1.05; }); root.add(...valves, frill);
  for (const m of [cones, holes, ...doors, combs, ...valves, frill]) m.frustumCulled = false;

  /* sea stars, anemones, hermit crab */
  const stars = [[0.17, '#7b3f86', [1.0, 0.36], [0.84, 0.45]], [0.13, '#d9792b', [1.42, 0.27], [1.3, 0.36]]].map(([size, color, a, b], i) => { const s = seaStar(size, color); s.userData = { ...s.userData, a, b, k: 0.4, walk: i * 2, w: [0, 0, 0, 0, 0] }; root.add(s); return s; });
  const rockA = anemone(0.125), sit = onCliff(1.13, 0.5), poolA = anemone(0.115), pz = 0.12; rockA.position.copy(sit.p).addScaledVector(sit.n, -0.012); rockA.quaternion.setFromUnitVectors(UP, sit.n.clone().add(V(0, 0.2, 0)).normalize()); poolA.position.set(-0.36, TOP + H(-0.36, pz) - 0.02, pz); root.add(rockA, poolA); const crab = hermit(0.1); root.add(crab); let rockOpen = 1;

  /* seaweed: stands up in the water, floats along the top of it, and lies down flat when the water has gone */
  const weeds = [], WN = 9; for (let i = 0; i < 34; i++) { const pool = i > 25, x = pool ? -0.05 + rnd() * 0.22 : 0.56 + rnd() * 0.55, z = pool ? -0.02 + rnd() * 0.12 : 0.02 + rnd() * 0.45; weeds.push({ x, z, len: (pool ? 0.13 : 0.2) + rnd() * 0.12, w: 0.013 + rnd() * 0.012, a: rnd() * TAU, c: ['#7f9a3a', '#5f8a35', '#8a6a2c', '#6fae45'][i % 4], up: 1 }); }
  const wg = new THREE.BufferGeometry(), wp = new Float32Array(weeds.length * WN * 6), wc = [], wi = []; weeds.forEach((b, i) => { const c = new THREE.Color(b.c); for (let j = 0; j < WN; j++) { const k = 0.65 + (0.45 * j) / WN; wc.push(c.r * k, c.g * k, c.b * k, c.r * k, c.g * k, c.b * k); if (j < WN - 1) { const a = (i * WN + j) * 2; wi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } });
  wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(wc, 3)); wg.setIndex(wi); const wm = matte('#ffffff', 0.45, 'leaf'); wm.vertexColors = true; wm.side = THREE.DoubleSide; const weed = mesh(wg, wm); weed.frustumCulled = false; root.add(weed);

  /* the orange flag that marks our beach, and a striped pole to read the water by */
  const flag = (h, s, mat = metal('#d8dde3', 0.3)) => { const g = new THREE.Group(), cloth = new THREE.Shape([[0, 0], [0.62, -0.2], [0, -0.42]].map(([a, b]) => new THREE.Vector2(a * s, b * s))); const c = matte('#ff7a1c', 0.6, 'cloth'); c.side = THREE.DoubleSide; g.add(mesh(new THREE.CylinderGeometry(0.03 * s, 0.03 * s, h, 10).translate(0, h / 2, 0), mat), mesh(new THREE.ShapeGeometry(cloth), c, 0, h, 0)); return g; };
  const ours = flag(0.36, 0.36); ours.position.set(-1.38, TOP + H(-1.38, 0.1) - 0.02, 0.1); const pole = new THREE.Group(); for (let i = 0; i < 9; i++) pole.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 16), i % 2 ? matte('#ffffff', 0.4) : matte('#d8362c', 0.4), 0, 0.05 + i * 0.1, 0)); pole.position.set(1.6, TOP + 0.08, 0.3); root.add(bakeAll(new THREE.Group().add(ours, pole)));

  /* above it: the Earth, seen from over the North Pole, its sea pulled into two bulges, and the Moon */
  const sky = new THREE.Group(), CY = TOP + 1.74, ORBIT = 0.53; sky.position.set(0, CY, -0.42); root.add(sky);
  const pad = new THREE.Mesh(new THREE.CircleGeometry(0.7, 72), new THREE.MeshBasicMaterial({ color: '#0f1638' })); sky.add(pad, mesh(new THREE.TorusGeometry(0.7, 0.026, 14, 90), metal('#e3b341', 0.28)), mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.03, 72).rotateX(Math.PI / 2), matte('#1b2350', 0.5), 0, 0, -0.018), mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.75, 20), metal('#e3b341', 0.28), 0, -0.88, -0.07));
  const dots = []; for (let i = 0; i < 90; i++) { const r = 0.67 * Math.sqrt(rnd()), a = rnd() * TAU; dots.push(Math.cos(a) * r, Math.sin(a) * r, 0.004); } const far = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dots, 3)), new THREE.PointsMaterial({ color: '#cfdcff', size: 0.011 })); far.raycast = () => {}; sky.add(far);
  const path = mesh(new THREE.TorusGeometry(ORBIT, 0.0035, 6, 120), new THREE.MeshBasicMaterial({ color: '#7f93d8' }), 0, 0, 0.01); path.castShadow = false; sky.add(path);
  const light = V(-0.25, 0.45, 0.85).normalize(), earth = globe('earth', earthMap(1024), 48), spin = new THREE.Group(), moon = globe('moon', null, 40); earth.scale.setScalar(0.2); earth.userData.light.value.copy(light); moon.userData.light.value.copy(light); earth.userData.fill.value = moon.userData.fill.value = 0.35; spin.rotation.x = Math.PI / 2; spin.position.z = 0.03; spin.add(earth); moon.scale.setScalar(0.085); sky.add(spin, moon);
  const bulge = mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.MeshBasicMaterial({ color: '#4db4ee', transparent: true, opacity: 0.72, depthWrite: false }), 0, 0, 0.02); bulge.scale.set(0.335, 0.222, 0.05); bulge.castShadow = bulge.receiveShadow = false; bulge.renderOrder = 3; sky.add(bulge);
  const mark = new THREE.Group(), tiny = flag(0.13, 0.17, new THREE.MeshBasicMaterial({ color: '#ffffff' })); tiny.position.set(0.15, 0, 0.16); tiny.rotation.z = -Math.PI / 2; mark.add(tiny); sky.add(mark);

  /* the state */
  const START = 0.7; let moonA = START, moonGoal = START, beachA = START, level = HIGH, left = 0, speed = 0.45, day = 0, highs = 0, was = 1, drag = false, focus = null, hide = 0, out = 1, stroll = 0.3, step = 0, seen = new Set(), told = false;
  const story = () => document.body.classList.contains('telling'), want = () => (HIGH + LOW) / 2 + ((HIGH - LOW) / 2) * Math.cos(2 * (beachA - moonA)), dry = () => level < 0.4;
  const WIDE = { at: [0, TOP + 1.2, 0], w: 3.7, h: 2.55, pitch: 0.2 }, zoom = (x, y, z, w = 1.05) => ({ at: [x, TOP + y, z], w, h: w * 0.72, pitch: 0.2 }), SPOT = { barnacle: zoom(-0.2, 0.62, -0.25), mussel: zoom(0.5, 0.5, -0.2, 0.95), star: zoom(0.95, 0.42, -0.1), anemone: zoom(1.1, 0.46, -0.1), crab: zoom(-0.18, 0.42, 0.3) };
  const seeing = (v) => { if (story() || api.view === v) return; api.view = v; dispatchEvent(new Event('resize')); }, look = (id) => { focus = id; seeing(id ? SPOT[id] : WIDE); };
  // turn the Earth on, until our beach is in a bulge (high) or between the bulges (low)
  const turnTo = (high) => { day = 0; const d = moonA + (high ? 0 : Math.PI / 2) - beachA; left = ((d % Math.PI) + Math.PI) % Math.PI; if (left > Math.PI - 0.12 || left < 0.12) left = 0; speed = 0.45; (high ? sound.pour : sound.drain)?.(); };
  const go = (high) => { talk.reset(); seen.add(high ? 'high' : 'low'); turnTo(high); say(high ? 'The water is coming back! Look, who is opening up?' : 'The water is going out! Watch the animals close up and hold on tight.'); };
  function wholeDay() { talk.reset(); look(null); seen.add('day'); left = TAU; day = TAU; highs = 0; was = Math.cos(2 * (beachA - moonA)); speed = TAU / 25; sound.whoosh(0.6); say('One day goes by, and the Earth turns. How many times does the water come up high?'); }
  function reset() { left = 0; day = 0; drag = false; hide = 0; moonA = moonGoal = beachA = START; look(null); seen.clear(); told = false; talk.reset(); for (const s of stars) s.userData.k = 0.4; }
  const hit = (ray) => { const h = ray.intersectObject(pad)[0]; return h ? sky.worldToLocal(h.point) : null; }, tag = (id, at) => () => (story() || (focus && focus !== id) ? null : at()), place = V(0, 0, 0);
  const crabAt = () => V(crab.position.x, TOP + 0.17, FRONT + 0.02);
  const words = { barnacle: () => (dry() ? 'The barnacles shut their little doors. Some water stays inside with them.' : 'Barnacles catch tiny bits of food with their feathery legs. Kick, kick, kick!'), mussel: () => (dry() ? 'The mussels are shut tight. They keep some sea inside!' : 'The mussels open a little. They suck in water, and eat the tiny bits in it.'),
    star: () => (dry() ? 'The sea star holds on to the rock with hundreds of tiny feet. Can you hold on tight, too?' : 'The sea star creeps on hundreds of tiny feet. It likes to eat mussels!'), anemone: () => (dry() ? 'The anemone folded its arms inside. That way, it stays wet.' : 'The sea anemone looks like a flower, but it is an animal! It catches food with its sticky arms.'), crab: () => 'A hermit crab lives in an old snail shell. When it is scared, it hides inside!' };
  const api = {
    root, name: 'Tide pool', color: '#f0c98a', rugColor: '#2f8fb0', hello: 'What do the animals do when the sea goes away? Press Low tide, and look!',
    view: WIDE,
    ask: ['Which animals open up under the water? Which ones close?', 'Where is the Moon when the water is high?', 'What would you do if your house were under the sea two times a day?'],
    home: 'Fill the bathtub a little, and build a shore out of toys. Which toys get wet when you add more water? By a real sea, look into tide pools, but leave the animals where they live.',
    facts: ['The Moon pulls on the Earth. That stretches the sea into two bulges, one on each side.', 'The Earth turns, so most beaches get two high tides and two low tides each day.', 'From one high tide to the next takes a little more than twelve hours.', 'A tide pool is a puddle that the sea leaves behind in the rocks.', 'Barnacles glue themselves to the rock, head down, and stay there all their lives.'],
    science: 'The Moon pulls hardest on the side of the Earth nearest to it, and least on the far side. The difference stretches the ocean into two bulges. The Earth turns through both, so most coasts have two high tides in 24 hours and 50 minutes, 12 hours and 25 minutes apart; the extra 50 minutes are because the Moon moves on in the meantime. Our water follows this simple picture. The bulges are drawn far too tall and the Moon far too close. On a real coast the time and height also depend on the Sun, the shape of the shore and the sea floor, and a few places have only one high tide a day. The animals are from the Pacific coast of North America: acorn barnacles, mussels, ochre sea stars, green anemones and a hermit crab. Each reacts when the water passes its own place on the rock.',
    show: () => { const a = moonA; return [sky.localToWorld(V(Math.cos(a) * ORBIT, Math.sin(a) * ORBIT, 0.1)).sub(root.position), sky.localToWorld(V(Math.cos(a + 1.4) * ORBIT, Math.sin(a + 1.4) * ORBIT, 0.1)).sub(root.position)]; },
    names: [['Moon', tag('sky', () => V(Math.cos(moonA) * ORBIT, CY + Math.sin(moonA) * ORBIT + (Math.sin(moonA) > 0.75 ? -0.17 : 0.17), -0.3))], ['Our beach', tag('beach', () => V(-1.3, TOP + 1.36, 0.1))],
      ['Barnacles', tag('barnacle', () => (focus ? V(-0.2, TOP + 0.5, -0.15) : V(-0.45, TOP + 0.9, -0.2)))], ['Mussels', tag('mussel', () => (focus ? V(0.5, TOP + 0.24, 0) : V(0.5, TOP + 0.8, -0.2)))], ['Sea star', tag('star', () => (focus ? V(0.95, TOP + 0.14, 0.2) : V(0.95, TOP + 0.21, 0)))], ['Anemone', tag('anemone', () => (focus ? V(1.13, TOP + 0.22, 0.2) : V(1.27, TOP + 0.68, -0.2)))], ['Hermit crab', tag('crab', crabAt)]],
    next: () => (left > 0 ? null : !seen.has('low') ? 'low' : dry() ? 'high' : !seen.has('day') ? 'day' : 'low'),
    story: [
      { say: 'This is a rocky seashore. The water is high now, and everybody is busy!', do() { reset(); }, hold: 3, see: { at: [0.1, TOP + 0.5, 0], w: 3.4, h: 1.3, pitch: 0.2 } },
      { say: 'The barnacles kick with their feathery legs, and catch tiny bits of food.', hold: 4, see: SPOT.barnacle },
      { say: 'The mussels open up. A sea star creeps closer. It would like to eat one!', hold: 4, see: zoom(0.72, 0.48, -0.15, 1.15) },
      { say: 'But the sea will not stay up here. The Moon is pulling on it, from far out in space.', do() { sound.whoosh(0.5); }, hold: 3, see: { at: [0, CY, -0.4], w: 1.7, h: 1.5, pitch: 0.1 } },
      { say: 'The Moon stretches the sea into two bulges. There is one on each side of the Earth.', hold: 4, see: undefined },
      { say: 'The Earth turns, and our beach turns out of the bulge. So the water goes down!', do() { turnTo(false); speed = 0.3; }, hold: 5, see: null },
      { say: 'Now the rocks are dry. The mussels and the barnacles shut tight, and keep water inside.', hold: 3, see: zoom(0.3, 0.56, -0.2, 1.4) },
      { say: 'The anemone folds up its arms. The sea star holds on with hundreds of tiny feet.', hold: 3, see: zoom(1.02, 0.44, -0.1, 1.05) },
      { say: 'And the hermit crab? It walks around in the tide pool, where there is still water.', hold: 4, see: SPOT.crab },
      { say: 'About six hours later, the water comes back. And everybody opens up again!', do() { turnTo(true); speed = 0.32; }, hold: 5, see: { at: [0.1, TOP + 0.6, 0], w: 3.4, h: 1.5, pitch: 0.2 } },
    ],
    actions: [
      { id: 'low', label: 'Low tide', icon: '<path d="M4 30c5-4 8 4 13 0s8 4 13 0 5 1 6 0" stroke="#2f8fd0" stroke-width="4"/><path d="M20 5v15M13 14l7 8 7-8" stroke-width="4.500"/>', run: () => go(false) },
      { id: 'high', label: 'High tide', icon: '<path d="M4 33c5-4 8 4 13 0s8 4 13 0 5 1 6 0" stroke="#2f8fd0" stroke-width="4"/><path d="M20 24V7M13 14l7-8 7 8" stroke-width="4.500"/>', run: () => go(true) },
      { id: 'day', label: 'One day', icon: '<circle cx="20" cy="20" r="8" fill="#49a8ee"/><path d="M33 12a15 15 0 1 0 2 10" stroke-width="3.500"/><path d="M35 4v9h-9" stroke-width="3.500"/>', run: wholeDay },
      { id: 'again', label: 'Start over', icon: '<path d="M8 20a12 12 0 1 0 4-9" stroke-width="5"/><path d="M11 3v9h9" stroke-width="4"/>', run() { reset(); sound.pop(0.8); say('The water is high again. Who is busy under there?'); } },
    ],
    down(ray) { if (focus) return; const p = hit(ray); if (!p) return; drag = true; left = 0; day = 0; moonGoal = Math.atan2(p.y, p.x); talk.reset(); sound.whoosh(0.35); if (!told) { told = true; say('You are moving the Moon! It pulls the sea along. What happens at our beach?'); } },
    move(ray) { if (!drag) return; const p = hit(ray); if (p) moonGoal = Math.atan2(p.y, p.x); },
    up() { drag = false; },
    tap(ray) {
      if (!focus && hit(ray)) return; let best = null, d = focus ? 0.12 : 0.15; const near = (id, p, r = 0) => { const k = ray.ray.distanceToPoint(place.copy(p).add(root.position)) - r; if (k < d) { d = k; best = id; } };
      near('crab', crab.position, 0.08); near('star', stars[0].position, 0.1); near('star', stars[1].position, 0.08); near('anemone', rockA.position, 0.08); near('anemone', poolA.position, 0.05); for (const b of muss) near('mussel', b.p); for (const b of barn) near('barnacle', b.p);
      if (!best) return focus ? look(null) : undefined; talk.reset(); sound.plop(1.1); if (best === 'crab') hide = 3.2; look(best); say(words[best]());
    },
    leave() { reset(); level = HIGH; sky.scale.setScalar(0.001); api.view = WIDE; },
    get state() { return { level, moonA, beachA, highs, left, rockOpen, barnacle: barn.reduce((a, b) => a + b.open, 0) / M, mussel: muss.reduce((a, b) => a + b.open, 0) / K, crab: out }; },
    update(dt, t, active) {
      talk.tick(dt); const ease = (k) => 1 - Math.exp(-k * dt); if (api.telling && !story()) reset(); api.telling = story();
      const s = sky.scale.x + ((active ? 1 : 0.001) - sky.scale.x) * ease(5); sky.scale.setScalar(s); sky.visible = s > 0.02;
      if (left > 0) { const d = Math.min(left, speed * dt); left -= d; beachA += d; if (day) { beachA += d * LUNAR; moonA += d * LUNAR; moonGoal = moonA; const c = Math.cos(2 * (beachA - moonA)); highs = Math.max(0, highs); if (was < 0 && c >= 0) highs++; was = c; } if (left <= 1e-6) { left = 0; if (day) { day = 0; if (!story()) { sound.chime(); talk.hurry(); talk.remark('day', 'The water came up high two times! The Earth turned through both bulges.'); } } } }
      moonA += wrap(moonGoal - moonA) * ease(7); const goal = want(); level += (goal - level) * ease(2.4); const falling = goal < level - 0.004; tide.userData.set(level, t % 1000);
      moon.position.set(Math.cos(moonA) * ORBIT, Math.sin(moonA) * ORBIT, 0.09); moon.rotation.set(0, moonA, 0); bulge.rotation.z = moonA; mark.rotation.z = beachA; earth.rotation.y = beachA + (124 * Math.PI) / 180;

      /* barnacles: under water the doors open and the legs sweep out, curl and go in again; in the air everything is shut */
      barn.forEach((b, i) => {
        const under = level > b.y + 0.03; b.open += ((under ? 1 : 0) - b.open) * ease(under ? 1.6 : 6); const k = (t * 0.85 + b.phase) % 1, reach = (k < 0.45 ? S(k, 0, 0.3) : 1 - S(k, 0.55, 0.9)) * S(b.open, 0.45, 0.9), sweep = -0.5 + 1.1 * S(k, 0.1, 0.7), gap = b.open * (0.45 + 0.55 * reach);
        doors.forEach((m, j) => { o.position.copy(b.p).addScaledVector(b.n, 0.032 * b.size); q1.setFromAxisAngle(Z, (j ? -1 : 1) * gap * 0.75); o.quaternion.copy(b.q).multiply(q1); o.scale.set(b.size * (1 - 0.62 * gap), b.size, b.size); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
        o.position.copy(b.p).addScaledVector(b.n, 0.026 * b.size); o.quaternion.copy(b.q).multiply(q1.setFromAxisAngle(X, sweep)); o.scale.set(b.size * (0.25 + 0.75 * reach), Math.max(0.001, b.size * reach), b.size * (0.3 + 0.7 * reach)); if (reach < 0.02) o.scale.setScalar(0.0001); o.updateMatrix(); combs.setMatrixAt(i, o.matrix);
      }); for (const m of [...doors, combs]) m.instanceMatrix.needsUpdate = true;
      /* mussels gape a little under water, and shut well before they are dry */
      muss.forEach((b, i) => {
        const under = level > b.y + 0.08; b.open += ((under ? 1 : 0) - b.open) * ease(under ? 0.9 : 5); const a = b.open * (0.2 + 0.03 * Math.sin(t * 0.6 + b.phase));
        o.scale.setScalar(b.size); valves.forEach((m, j) => { o.position.copy(b.p).addScaledVector(b.n, -0.012); o.quaternion.copy(b.q).multiply(q1.setFromAxisAngle(X, (j ? 1 : -1) * a)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); o.quaternion.copy(b.q); o.scale.set(b.size, b.size, b.size * (0.3 + b.open)); o.updateMatrix(); frill.setMatrixAt(i, o.matrix);
      }); for (const m of [...valves, frill]) m.instanceMatrix.needsUpdate = true;
      /* the sea stars creep up towards the mussels while covered, turn back when the water falls, and hold on, quite still, in the air */
      stars.forEach((st) => {
        const u = st.userData, x = u.a[0] + (u.b[0] - u.a[0]) * u.k, y = u.a[1] + (u.b[1] - u.a[1]) * u.k, at = onCliff(x, y), wet = level > y + 0.06, dir = wet ? (falling ? -1 : 1) : 0, was = u.k; u.k = Math.min(1, Math.max(0, u.k + dir * dt * 0.045)); u.go = (u.go ?? 0) + ((u.k !== was ? 1 : wet ? 0.25 : 0) - (u.go ?? 0)) * ease(2); u.walk += dt * 1.3 * u.go;
        st.position.lerp(at.p, u.set ? ease(3) : 1); q0.setFromUnitVectors(UP, at.n); st.quaternion.slerp(q0, u.set ? ease(2) : 1); u.set = true; if (u.go > 0.02 || !u.posed) { u.posed = true; u.pose(u.w.map((_, i) => 0.42 * Math.sin(u.walk + i * 2.3))); }
      });
      const open = level > sit.p.y - TOP + 0.1 ? 1 : 0; rockOpen += (open - rockOpen) * ease(open ? 0.9 : 1.5); rockA.userData.pose(rockOpen, t); poolA.userData.pose(1, t + 4);
      /* the hermit crab walks up and down the floor of the pool, stops to look around, and hides when it is touched */
      hide = Math.max(0, hide - dt); out += ((hide > 0 ? 0 : 1) - out) * ease(hide > 0 ? 9 : 2); const pause = Math.sin(t * 0.37) > 0.55, v = out > 0.9 && !pause ? 0.055 : 0; stroll += v * dt; step += v * dt * 150; const trip = 0.42, k = (stroll / trip) % 2, there = k < 1, cx = -0.22 + trip * (there ? k : 2 - k), cz = 0.42 + 0.05 * Math.sin(stroll * 7), n = slope(cx, cz);
      crab.position.set(cx, TOP + H(cx, cz), cz); crab.userData.face = (crab.userData.face ?? 0) + ((there ? -0.35 : -Math.PI + 0.35) - (crab.userData.face ?? 0)) * ease(2.5); crab.quaternion.setFromUnitVectors(UP, n.lerp(UP, 0.4).normalize()).multiply(q0.setFromAxisAngle(UP, crab.userData.face)); crab.userData.pose(out, step, t);
      weeds.forEach((b, i) => {
        const sea = wetAt(b.x, level), seg = b.len / (WN - 1); let x = b.x, z = b.z, y = H(x, z); const c = Math.cos(b.a), sn = Math.sin(b.a); for (let j = 0; j < WN; j++) {
          const w = b.w * Math.sin(((j + 0.6) / (WN + 0.3)) * Math.PI), n = (i * WN + j) * 6; wp[n] = x - w * c; wp[n + 1] = TOP + y; wp[n + 2] = z - w * sn * 0.4; wp[n + 3] = x + w * c; wp[n + 4] = TOP + y; wp[n + 5] = z + w * sn * 0.4;
          const up = S(sea - y, 0, 0.05), sway = 0.35 * Math.sin(t * 1.1 + b.a + j * 0.5) * up; x = Math.min(W - 0.03, x + seg * (sway + (1 - up) * (0.75 + 0.2 * c))); z = Math.min(FRONT - 0.015, z + seg * (1 - up) * 0.65); y = Math.max(H(x, z) + 0.008 + j * 0.0008, y + seg * (up * 0.94 - (1 - up) * 0.8)); }
      }); wg.attributes.position.needsUpdate = true; wg.computeVertexNormals();
    },
  };
  sky.traverse((m) => { m.castShadow = false; }); crab.traverse((m) => { m.castShadow = false; }); crab.children[0].castShadow = true;
  sky.scale.setScalar(0.001); return api;
}
