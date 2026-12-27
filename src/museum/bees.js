import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, bumps, card, glass, matte, mesh, metal, narrator, surface, table, touchBox } from './things.js';

// Pollination. Every grain on the bee remembers which flower it came from. At each flower some grains rub off, and a fruit
// only starts if the right ones do: an apple blossom needs pollen from another VARIETY of apple tree (the three trees are
// three varieties); a female pumpkin flower needs pollen from a male one. Flowers no bee has helped just wither.
const TOP = 0.55, S = THREE.MathUtils.smoothstep, TAU = Math.PI * 2, NG = 26, HX = -1.4, HIVE = new THREE.Vector3(-1.36, TOP + 0.3, 0.42), COMB = new THREE.Vector3(HX, TOP + 0.545, 0.17);
const KINDS = { apple: { pollen: '#ffe98a' }, pumpkin: { pollen: '#ff9a1f' } };
const PLOTS = [['apple', -0.68, -0.42, 'Gala', '#d8342f', '#f0b04a'], ['apple', 0.34, -0.42, 'Golden Delicious', '#f0d04c', '#d9cf5a'], ['apple', 1.34, -0.42, 'Granny Smith', '#86bf3c', '#a5cf52'], ['pumpkin', -0.55, 0.55, 'male'], ['pumpkin', 0.42, 0.55, 'female'], ['pumpkin', 1.36, 0.55, 'female']];
/* shapes: parts are colored point by point and joined, one mesh for each kind of surface */
const COATS = {}, hue = new THREE.Color();
const coat = (kind, rough) => (COATS[kind + rough] ??= surface(rough <= 0.45 ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: rough, clearcoat: 0.7, clearcoatRoughness: 0.18 }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough }), kind));
function dye(geo, color) { const p = geo.attributes.position, out = new Float32Array(p.count * 3); if (typeof color !== 'function') hue.set(color); for (let i = 0; i < p.count; i++) { if (typeof color === 'function') hue.set(color(p.getX(i), p.getY(i), p.getZ(i))); out.set([hue.r, hue.g, hue.b], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(out, 3)); return geo; }
const part = (geo, color, x = 0, y = 0, z = 0, kind = 'skin', rough = 0.8) => mesh(dye(geo, color), coat(kind, rough), x, y, z);
const ball = (r, color, x, y, z, a = 1, b = 1, c = 1, rz = 0, kind = 'skin', rough = 0.8, n = 20) => { const o = part(new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)), color, x, y, z, kind, rough); o.scale.set(a, b, c); o.rotation.z = rz; return o; };
const mixed = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k)));
const curve = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// a smooth body through stations [x, y, z, half height, half width]
function loft(st, color, { n = 40, m = 20, kind = 'skin', rough = 0.8, side = [0, 0, 1], rough3 = 0 } = {}) {
  const at = (k) => { const f = Math.min(st.length - 1.0001, Math.max(0, k)), i = Math.floor(f), g = (j) => st[Math.min(st.length - 1, Math.max(0, j))]; return st[0].map((_, q) => curve(g(i - 1)[q], g(i)[q], g(i + 1)[q], g(i + 2)[q], f - i)); };
  const pos = [], col = [], idx = [], T = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3(), sd = new THREE.Vector3(...side);
  for (let i = 0; i <= n; i++) {
    const k = (i / n) * (st.length - 1), c = at(k), a = at(k - 0.05), b = at(k + 0.05); T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); U.crossVectors(sd, T).normalize(); W.crossVectors(T, U);
    for (let j = 0; j < m; j++) { const g = (j / m) * Math.PI * 2, h = Math.max(0.0005, c[3]) * Math.cos(g), w = Math.max(0.0005, c[4]) * Math.sin(g), q = [0, 1, 2].map((e) => c[e] + U.getComponent(e) * h + W.getComponent(e) * w); if (rough3) { const r = 1 + rough3 * bumps(q[0] * 14, q[1] * 14, q[2] * 14, 3); for (let e = 0; e < 3; e++) q[e] = c[e] + (q[e] - c[e]) * r; } pos.push(...q); hue.set(typeof color === 'function' ? color(q[0], q[1], q[2], i / n, g) : color); col.push(hue.r, hue.g, hue.b); }
    if (i < n) for (let j = 0; j < m; j++) { const p = i * m + j, q = i * m + ((j + 1) % m); idx.push(p, q, p + m, q, q + m, p + m); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return mesh(geo, coat(kind, rough));
}
function fuse(g) {
  const by = new Map(), out = new THREE.Group(); g.updateMatrixWorld(true);
  g.traverse((o) => {
    if (!o.isMesh) return; const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld); q.deleteAttribute('uv'); q.deleteAttribute('uv1');
    if (o.matrixWorld.determinant() < 0) for (const k of ['position', 'normal', 'color']) { const a = q.attributes[k].array; for (let i = 0; i < a.length; i += 9) for (let e = 0; e < 3; e++) [a[i + 3 + e], a[i + 6 + e]] = [a[i + 6 + e], a[i + 3 + e]]; }
    if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(q);
  });
  for (const [m, l] of by) out.add(mesh(mergeGeometries(l), m)); return out;
}
const tube = (pts, r, color, n = 14, m = 8, kind = 'skin') => loft(pts.map(([x, y, z], i) => { const k = Array.isArray(r) ? r[i] : r; return [x, y, z, k, k]; }), color, { n, m, kind, side: [0.13, 0.05, 0.99] });
const thin = () => { const m = coat('leaf', 0.62); m.side = THREE.DoubleSide; return m; };
// a thin sheet: f(u, v) gives a point, u goes out from the middle and v goes round
function sheet(f, color, nu = 8, nv = 40) { const g = new THREE.PlaneGeometry(1, 1, nv, nu), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getX(i) + 0.5, u = 0.5 - p.getY(i); p.setXYZ(i, ...f(u, v * TAU)); } g.computeVertexNormals(); return mesh(dye(g, color), thin()); }

function appleBlossom() { // five white petals, pink underneath and at the tips; yellow anthers
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) { const o = sheet((u, a) => { const x = 0.085 * u * Math.cos(a), y = 0.075 * u * Math.sin(a) * (1 - 0.25 * Math.cos(a) * -1); return [x + 0.1, y, 0.02 + 0.35 * (x * x + y * y) / 0.085 + (x > 0 ? x * 0.12 : 0) + 0.004 * Math.sin(a * 5) * u]; }, (x, y) => mixed('#fffafa', '#f7a9c1', (Math.hypot(x, y) - 0.09) * 9), 7, 22); const h = new THREE.Group().add(o); h.rotation.z = (i / 5) * TAU + 0.31; g.add(h); }
  g.add(ball(0.03, '#b7d469', 0, 0, 0.01, 1, 1, 0.5)); for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.022 + (i % 3) * 0.012, x = Math.cos(a) * r, y = Math.sin(a) * r; g.add(tube([[x * 0.4, y * 0.4, 0.01], [x * 0.8, y * 0.8, 0.045], [x, y, 0.07]], 0.0022, '#fdf6e4', 4, 5), ball(0.0085, '#f4c430', x, y, 0.073, 1.3, 1, 0.8, a, 'soil', 1, 8)); }
  return fuse(g);
}
function pumpkinFlower(female) { // a big yellow-orange trumpet with five points
  const g = new THREE.Group(), rim = (a) => 0.84 + 0.5 * (1 - Math.abs(Math.sin(2.5 * a))); g.add(ball(0.045, '#e8a51c', 0, 0, -0.045, 1, 1, 0.5, 0, 'leaf', 0.62));
  g.add(sheet((u, a) => { const r = 0.03 + 0.05 * u + 0.125 * u ** 2.2 * (1 + (rim(a) - 1) * u * 1.5), z = 0.17 * Math.sqrt(u) - 0.09 * u ** 3; return [Math.cos(a) * r, Math.sin(a) * r, z - 0.05]; }, (x, y, z) => { const a = Math.atan2(y, x), r = Math.hypot(x, y); return mixed('#ffb51e', '#f58a0c', Math.max(0, Math.cos(5 * a)) ** 10 * 0.75 + (r < 0.06 ? 0.5 : 0)); }, 14, 80));
  if (female) for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; g.add(ball(0.026, '#f3a31c', Math.cos(a) * 0.022, Math.sin(a) * 0.022, 0.055, 1, 1, 1.2, 0, 'soil', 0.9, 14)); } else g.add(tube([[0, 0, -0.03], [0, 0, 0.03], [0, 0, 0.1]], [0.016, 0.022, 0.012], (x, y, z) => (z > 0.02 ? '#ffc21c' : '#f4dd8a'), 14, 12, 'soil'));
  return fuse(g);
}
const leafy = (s, color, vein) => sheet((u, a) => { const r = s * u, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.5 * (1 - 0.35 * Math.cos(a)); return [x, 0.12 * s * Math.sin(a) ** 2 * u - 0.1 * s * Math.cos(a) * u, y]; }, (x, y, z) => (Math.abs(z) < s * 0.03 ? vein : color), 2, 8);
function tree(kind) {
  const g = new THREE.Group(), bark = (x, y, z) => mixed('#5b4636', '#9a8570', 0.45 + bumps(x * 24, y * 9, z * 24, 2)), limb = (p, r) => loft(p.map(([x, y, z], i) => [x, y, z, r[i], r[i]]), bark, { n: 16, m: 12, kind: 'soil', rough: 1, rough3: 0.14, side: [0.1, 0, 1] });
  g.add(limb([[-0.02, 0, 0], [0.01, 0.2, 0], [-0.01, 0.42, 0], [0.02, 0.7, -0.04]], [0.1, 0.062, 0.055, 0.03]), limb([[0, 0.4, 0], [-0.12, 0.56, 0.02], [-0.25, 0.7, 0]], [0.04, 0.03, 0.014]), limb([[0, 0.43, 0], [0.13, 0.57, 0.02], [0.27, 0.7, 0]], [0.04, 0.03, 0.014]));
  const LUMPS = [[0, 0.86, -0.06, 0.29], [-0.23, 0.74, -0.03, 0.2], [0.23, 0.74, -0.03, 0.2], [-0.12, 1.02, -0.08, 0.18], [0.15, 1.0, -0.08, 0.17]];
  for (const [x, y, z, r] of LUMPS) { g.add(ball(r * 0.86, '#3d6e2b', x, y, z, 1, 1, 0.9, 0, 'leaf', 0.95, 16)); const n = Math.round(r * 340); for (let i = 0; i < n; i++) { const v = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996, q = Math.sqrt(1 - v * v), nx = Math.cos(a) * q, nz = Math.sin(a) * q; if (nz < -0.45) continue; const o = leafy(0.062, ['#5d9c3f', '#6fae4b', '#4f8d38', '#7ab956'][(i * 7) % 4], '#97c978'); o.position.set(x + nx * r, y + v * r, z + nz * r * 0.95); o.rotation.set(nz * 0.9 + (i % 5) * 0.12, i * 1.7, nx * -0.9); g.add(o); } }
  return fuse(g);
}
function sprinkle() { // small blossoms all over a tree
  const g = new THREE.Group(); for (const [x, y, z] of [[-0.3, 0.84, 0.15], [-0.34, 0.68, 0.12], [-0.16, 1.14, 0.06], [0.05, 1.13, 0.1], [0.24, 1.08, 0.06], [0.33, 0.84, 0.14], [0.36, 0.68, 0.1], [0.2, 0.62, 0.17], [-0.2, 0.98, 0.14], [-0.13, 0.6, 0.2]]) { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + x * 9; g.add(ball(0.019, '#fde6ec', x + Math.cos(a) * 0.021, y + Math.sin(a) * 0.021, z + 0.02, 1, 1, 0.4, 0, 'leaf', 0.62, 8)); } g.add(ball(0.01, '#f4c430', x, y, z + 0.028, 1, 1, 0.8, 0, 'leaf', 0.62, 8)); } return fuse(g);
}
function vine() {
  const g = new THREE.Group(); for (const [x, y, z, s, a] of [[-0.27, 0.12, 0.02, 0.19, 0.3], [0.28, 0.13, -0.02, 0.18, 2.2], [-0.12, 0.17, -0.2, 0.17, 1.2], [0.15, 0.15, -0.21, 0.17, 1.9]]) { const o = sheet((u, b) => { const r = s * u * (0.86 + 0.16 * Math.cos(5 * b) + 0.03 * Math.cos(23 * b)); return [Math.cos(b) * r, 0.22 * r * u + 0.012 * Math.cos(5 * b) * u, Math.sin(b) * r]; }, (px, py, pz) => { const b = Math.atan2(pz, px); return Math.cos(5 * b) > 0.965 ? '#8fc06a' : mixed('#33722f', '#4f9440', 0.5 + bumps(px * 22, 1, pz * 22, 2)); }, 8, 70); o.position.set(x, y, z); o.rotation.set(0.38, a, 0.05); g.add(o, tube([[0, 0.02, -0.05], [x * 0.6, 0.03, z * 0.6 - 0.02], [x, y, z]], 0.01, '#7ba650')); }
  g.add(tube([[-0.36, 0.015, 0.1], [-0.1, 0.02, -0.03], [0.15, 0.02, -0.06], [0.4, 0.015, 0.08]], 0.014, '#6f9f48', 26)); g.add(tube(Array.from({ length: 14 }, (_, i) => [0.33 + Math.cos(i * 1.2) * 0.02, 0.05 + i * 0.008, 0.12 + Math.sin(i * 1.2) * 0.02]), 0.004, '#9cc870', 40, 6)); return fuse(g);
}
function appleFruit(main, blush) {
  const g = new THREE.Group(), pts = [[0.001, -0.108], [0.03, -0.122], [0.075, -0.112], [0.125, -0.04], [0.142, 0.04], [0.118, 0.105], [0.06, 0.122], [0.02, 0.1], [0.001, 0.075]].map(([x, y]) => new THREE.Vector2(x, y)), geo = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(36).map((v) => v.setX(Math.max(0.0005, v.x))), 40);
  g.add(part(geo, (x, y, z) => { const a = Math.atan2(z, x), k = bumps(Math.cos(a) * 9, y * 3, Math.sin(a) * 9, 2); return bumps(x * 70, y * 70, z * 70, 1) > 0.5 ? '#f3e6b0' : mixed(main, blush, 0.25 + k * 0.7 + (y > 0.09 ? 0.6 : 0)); }, 0, 0, 0, 'skin', 0.35), tube([[0, 0.07, 0], [0.004, 0.12, 0], [0.018, 0.17, 0]], 0.0065, '#5b4028', 6, 6)); const l = leafy(0.055, '#5d9c3f', '#97c978'); l.position.set(0.06, 0.155, 0); l.rotation.z = 0.35; g.add(l); return fuse(g);
}
function pumpkin() {
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(0.19, 100, 34), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), q = Math.hypot(x, z) / 0.19, k = 1 - 0.13 * (1 - Math.abs(Math.cos(a * 5))) ** 2 * Math.min(1, q * 1.4); p.setXYZ(i, x * k, y * 0.8 - 0.05 * Math.max(0, 1 - q * 2.4) * Math.sign(y), z * k); } geo.computeVertexNormals();
  g.add(part(geo, (x, y, z) => mixed('#cf5a10', '#f58a26', Math.abs(Math.cos(Math.atan2(z, x) * 5)) * 1.2 + bumps(x * 20, y * 20, z * 20, 2) * 0.3), 0, 0, 0, 'skin', 0.5), loft([[0, 0.09, 0, 0.045, 0.045], [0.005, 0.14, 0, 0.022, 0.022], [0.035, 0.2, 0, 0.018, 0.018], [0.05, 0.21, 0, 0.02, 0.02]], '#77874a', { n: 14, m: 10, kind: 'wood', rough: 0.9 })); return fuse(g);
}
function hive() { // the wooden boxes beekeepers use; this one has a window, so the honeycomb shows
  const g = new THREE.Group(), pale = matte('#f3e7c9', 0.7, 'wood'), blue = matte('#8fc3d6', 0.7, 'wood');
  g.add(box(0.52, 0.05, 0.62, matte('#b98a5a', 0.8, 'wood'), HX, TOP + 0.13, -0.02, 0.01), box(0.48, 0.2, 0.44, blue, HX, TOP + 0.255, -0.08, 0.012), box(0.48, 0.32, 0.44, pale, HX, TOP + 0.52, -0.08, 0.012), box(0.54, 0.05, 0.5, metal('#d3d9de', 0.35), HX, TOP + 0.705, -0.08, 0.012), box(0.2, 0.025, 0.02, matte('#2a1c12', 1), HX, TOP + 0.172, 0.142, 0.004)); for (const x of [-0.2, 0.2]) for (const z of [-0.24, 0.12]) g.add(box(0.05, 0.12, 0.05, matte('#b98a5a', 0.8, 'wood'), HX + x, TOP + 0.09, z, 0.006));
  const comb = card(0.38, 0.235, (c, w, h) => { c.fillStyle = '#8a5a1c'; c.fillRect(0, 0, w, h); const r = w / 38, dx = r * Math.sqrt(3); for (let j = 0; j * r * 1.5 < h + r; j++) for (let i = 0; i * dx < w + dx; i++) { const x = i * dx + (j % 2 ? dx / 2 : 0), y = j * r * 1.5, k = y / h + Math.sin(i * 0.4) * 0.12; c.beginPath(); for (let e = 0; e < 6; e++) c.lineTo(x + Math.sin((e * Math.PI) / 3) * r * 0.86, y + Math.cos((e * Math.PI) / 3) * r * 0.86); c.closePath(); c.fillStyle = k < 0.36 ? '#f3dca0' : k < 0.68 ? ['#eda41c', '#f0b02c', '#df9414'][(i * 3 + j) % 3] : '#5f3b14'; c.fill(); if (k >= 0.36 && k < 0.68) { c.fillStyle = 'rgba(255,240,190,.55)'; c.beginPath(); c.arc(x - r * 0.25, y - r * 0.25, r * 0.2, 0, 7); c.fill(); } } }, 420); comb.position.set(HX, TOP + 0.53, 0.144); g.add(comb);
  for (const [w, h, x, y] of [[0.43, 0.025, 0, 0.13], [0.43, 0.025, 0, -0.13], [0.025, 0.28, -0.202, 0], [0.025, 0.28, 0.202, 0]]) g.add(box(w, h, 0.025, matte('#b98a5a', 0.75, 'wood'), HX + x, TOP + 0.53 + y, 0.15, 0.005)); return g;
}

function makeBee() { // a honeybee: tawny fur, amber and dark-brown bands, four clear wings, six legs, pollen baskets
  const g = new THREE.Group(), solid = new THREE.Group(), leg = '#3b2a1c';
  solid.add(loft([[-0.055, 0, 0, 0.02, 0.02], [-0.085, 0, 0, 0.066, 0.068], [-0.15, -0.006, 0, 0.09, 0.09], [-0.23, -0.02, 0, 0.076, 0.076], [-0.3, -0.04, 0, 0.042, 0.042], [-0.345, -0.055, 0, 0.006, 0.006]], (x, y, z, u) => { const k = (-x - 0.06) / 0.058, f = k - Math.floor(k); return x < -0.31 ? '#2b1c12' : f > 0.52 ? '#3a2412' : f > 0.42 ? '#8a5418' : k < 2 ? '#d98f26' : '#b87420'; }, { n: 90, m: 28, rough: 0.45 }), ball(0.092, (x, y, z) => mixed('#8c6230', '#c79a55', 0.5 + bumps(x * 40, y * 40, z * 40, 2)), 0.02, 0.005, 0, 1, 0.98, 0.98, 0, 'fur', 1, 24));
  solid.add(ball(0.062, '#3c2a1b', 0.125, -0.005, 0, 0.72, 1.05, 1.1, 0.15, 'fur', 0.95)); for (const s of [-1, 1]) { solid.add(ball(0.033, '#15100e', 0.133, 0.01, s * 0.05, 0.75, 1.35, 0.6, 0.15, 'paint', 0.25)); solid.add(tube([[0.155, 0.03, s * 0.016], [0.185, 0.075, s * 0.035], [0.225, 0.07, s * 0.05], [0.265, 0.045, s * 0.06]], [0.006, 0.005, 0.0055, 0.0055], '#241811', 14, 7)); for (const [x, bx, r] of [[0.065, 0.1, 0.008], [0.02, 0.03, 0.008], [-0.03, -0.085, 0.011]]) solid.add(tube([[x, -0.07, s * 0.045], [(x + bx) / 2, -0.085, s * 0.105], [bx, -0.135, s * 0.1], [bx + 0.012, -0.18, s * 0.09]], [r, r, r * 1.2, r * 0.6], leg, 16, 8, 'fur')); }
  for (let i = 0; i < 230; i++) { const y = 1 - (2 * (i + 0.5)) / 230, a = i * 2.39996, q = Math.sqrt(1 - y * y), n = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q); const o = part(new THREE.ConeGeometry(0.0035, 0.034, 4), i % 3 ? '#d6ab63' : '#a87a3e', 0.02 + n.x * 0.1, 0.005 + n.y * 0.1, n.z * 0.1, 'fur', 1); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); solid.add(o); } g.add(fuse(solid));
  const sip = mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.09, 8).translate(0, -0.045, 0), matte('#6b3b1c', 0.5), 0.155, -0.05, 0); sip.rotation.z = 0.5; g.add(sip);
  const baskets = [-1, 1].map((s) => { const m = mesh(new THREE.SphereGeometry(0.026, 14, 10), matte('#f2b92c', 1, 'soil'), -0.075, -0.125, s * 0.115); m.scale.set(0.8, 1.2, 0.7); g.add(m); return m; });
  const film = new THREE.MeshPhysicalMaterial({ color: '#f1f7fb', transparent: true, opacity: 0.42, roughness: 0.12, clearcoat: 1, iridescence: 0.6, side: THREE.DoubleSide, depthWrite: false }), blade = (len, w) => { const s = new THREE.Shape(new THREE.SplineCurve([[0, 0], [w * 0.55, len * 0.45], [w * 0.45, len * 0.85], [0, len], [-w * 0.4, len * 0.8], [-w * 0.3, len * 0.4], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40)); return new THREE.ShapeGeometry(s).rotateX(Math.PI / 2); }, veins = matte('#6d5640', 0.7);
  const wings = [-1, 1].map((s) => { const w = new THREE.Group(), pair = [[0.235, 0.1, 0.5, 0.025], [0.165, 0.085, 0.95, -0.02]].map(([len, wd, a, x]) => { const h = new THREE.Group(), m = mesh(blade(len, wd), film, 0, 0, 0); m.castShadow = false; m.renderOrder = 3; h.add(m); const v = []; for (const [x1, k] of [[0.5, 0.9], [0.1, 0.95], [-0.28, 0.75]]) v.push(new THREE.CylinderGeometry(0.0012, 0.002, len * k, 4).translate(0, (len * k) / 2, 0).rotateX(Math.PI / 2).rotateY(x1 * wd * 2.2)); h.add(mesh(mergeGeometries(v), veins)); h.position.x = x; h.rotation.y = -a; return h; }); w.add(...pair); w.scale.z = s; w.position.set(0.02, 0.085, s * 0.03); g.add(w); return { w, s }; });
  return { g, wings, sip, baskets };
}

export function createBees({ sound, say, spray }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.6, 1.9, TOP, 0), box(3.45, 0.07, 1.75, surface(new THREE.MeshStandardMaterial({ color: '#5c8a40', roughness: 1 }), 'soil'), 0, TOP + 0.03, 0, 0.03));
  const blade = new THREE.InstancedMesh(new THREE.ConeGeometry(0.008, 0.075, 4).translate(0, 0.035, 0), matte('#ffffff', 0.9, 'leaf'), 420), m4 = new THREE.Matrix4(), col = new THREE.Color(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1); for (let i = 0; i < 420; i++) { v3.set((((i * 0.618034) % 1) - 0.5) * 3.36, TOP + 0.06, (((i * 0.754877) % 1) - 0.5) * 1.66); blade.setMatrixAt(i, m4.compose(v3, q4.setFromEuler(e3.set(Math.sin(i) * 0.35, i, Math.cos(i * 3) * 0.35)), one)); blade.setColorAt(i, col.set(['#6aa845', '#82bd57', '#5a9639'][i % 3])); } root.add(blade, hive());
  const trees = tree(), bits = sprinkle(), vines = vine(), blossom = appleBlossom(), male = pumpkinFlower(false), female = pumpkinFlower(true), gourd = pumpkin(), green = matte('#7fae45', 0.45, 'skin');
  const plots = PLOTS.map(([kind, x, z, name, main, blush], i) => {
    const apple = kind === 'apple', plant = (apple ? trees : vines).clone(), flower = (apple ? blossom : name === 'male' ? male : female).clone(), fruit = apple ? appleFruit(main, blush) : gourd.clone(), at = new THREE.Vector3(x, TOP + (apple ? 0.86 : name === 'male' ? 0.42 : 0.38), z + (apple ? 0.32 : 0.05)); plant.position.set(x, TOP + 0.06, z); plant.rotation.y = apple ? (i - 1) * 0.12 : 0; flower.position.copy(at);
    const tilt = apple ? -0.12 : -0.6; flower.rotation.x = tilt; let dots = null; if (apple) { dots = bits.clone(); plant.add(dots); } const stem = apple ? null : mesh(new THREE.CylinderGeometry(name === 'male' ? 0.01 : 0.016, 0.018, at.y - TOP - 0.1, 8), green, x, (at.y + TOP) / 2 - 0.02, at.z - 0.02); if (stem) root.add(stem);
    const bud = mesh(new THREE.SphereGeometry(apple ? 0.045 : 0.062, 22, 16), green, x, apple ? at.y - 0.05 : TOP + 0.24, at.z + (apple ? -0.02 : 0.0)); bud.visible = false; root.add(bud); // the tiny green fruit; a female pumpkin flower has it from the start
    fruit.position.set(x, TOP + (apple ? 0.78 : 0.22), at.z + (apple ? 0.02 : 0.1)); const spot = at.clone().add(new THREE.Vector3(-0.22, 0.07, 0.13)), hit = touchBox(0.85, apple ? 0.95 : 0.62, 0.6, x, TOP + (apple ? 0.92 : 0.3), z + 0.1); root.add(plant, flower, fruit, hit);
    return { i, kind, name, sex: apple ? '' : name, plant, dots, flower, fruit, bud, stem, at, spot, hit, tilt, state: 'open', t: 0, visits: 0, big: apple ? 1.15 : 1.1 };
  });
  const bee = makeBee(); root.add(bee.g); bee.g.position.copy(HIVE);
  const grains = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.0145, 1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), NG); grains.frustumCulled = false; bee.g.add(grains);
  const SEAT = Array.from({ length: NG }, (_, i) => { const y = 0.75 - (i / NG) * 1.35, a = i * 2.4, r = Math.sqrt(Math.max(0, 1 - y * y)), k = i % 3 ? 0.112 : 0.092; return new THREE.Vector3((i % 3 ? 0.02 : -0.14) + Math.cos(a) * r * k, y * k, Math.sin(a) * r * k); }); for (let i = 0; i < NG; i++) grains.setColorAt(i, col.set('#fff'));
  let load = [], queue = [], job = null, at = HIVE.clone(), summer = 0, buzz = 0, face = 0; const from = new THREE.Vector3(), p = new THREE.Vector3();
  const dust = () => { for (let i = 0; i < NG; i++) { const on = i < load.length, s = on ? 1 : 0; grains.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(SEAT[i])); if (on) grains.setColorAt(i, col.set(KINDS[load[i].kind].pollen)); } grains.instanceMatrix.needsUpdate = grains.instanceColor.needsUpdate = true; for (const b of bee.baskets) b.scale.setScalar(Math.max(0.001, load.length / NG)); }; dust();
  const send = (f) => { if (queue.length < 2 && !summer) { queue.push(f); sound.pop(1.2); } };
  function visit(f) { // the whole of the science is here
    f.visits++; const first = !load.length, gives = f.sex !== 'female', good = (g) => g.kind === f.kind && g.from !== f.i, helped = f.state === 'open' && f.sex !== 'male' && load.some(good), had = load.some((g) => g.kind === f.kind);
    load = load.filter((g, i) => (i * 7 + f.visits * 3) % 3 !== 0 && load.length - i <= NG - 9); if (gives) for (let i = 0; i < 9; i++) load.push({ kind: f.kind, from: f.i }); load = load.slice(-NG); dust();
    if (gives || helped) spray(p.copy(f.at).add(root.position), { n: 9, color: KINDS[f.kind].pollen, up: 0.9, out: 0.45 }); sound.pop(1.5);
    if (helped) { f.state = 'set'; f.t = 0; talk.hurry(); talk.speak(f.kind === 'apple' ? 'Pollen from another kind of apple tree! Now an apple can grow.' : 'Pollen from the male flower! Now a pumpkin can grow.'); }
    else if (f.sex === 'male') talk.speak('This is a male pumpkin flower. It makes the pollen. Which flower needs it?');
    else if (first && gives) talk.speak('She sips sweet nectar. Look, yellow pollen sticks to the bee!');
    else if (f.sex === 'female') talk.speak('This is a female pumpkin flower. It needs pollen from the male one!');
    else if (had) talk.speak('That is its own pollen. It needs pollen from another kind of apple tree.');
    else talk.speak('That was pumpkin pollen. An apple flower needs apple pollen!');
  }
  const waiting = () => plots.filter((f) => f.state === 'open' && !(f.sex === 'male' && f.visits) && !queue.includes(f) && job?.f !== f);
  function go() { // a helpful guess for the button: another open flower like the last one, or any open one
    if (summer) { talk.hurry(); talk.speak('It is fall now. Press Start over for a new spring!'); return; } const open = waiting(); if (!open.length) { talk.hurry(); talk.speak('Every flower got its pollen! Now wait for fall.'); return; }
    const last = queue.at(-1) ?? job?.f ?? (load.length ? plots[load.at(-1).from] : null); send(open.find((f) => last && f.kind === last.kind && f !== last) ?? open.find((f) => f !== last) ?? open[0]);
  }
  function wait() { if (summer) return; queue = []; summer = 0.001; sound.whoosh(0.4); talk.hurry(); talk.speak('Spring turns to summer, and summer turns to fall. Which flowers made fruit?'); }
  function clear() { queue = []; summer = 0; load = []; dust(); plots.forEach((f) => { f.state = 'open'; f.t = 0; f.visits = 0; f.born = 0; }); talk.reset(); from.copy(at); job = { home: true, t: 0, to: HIVE }; }
  function spring() { clear(); talk.hurry(); sound.chime(); talk.speak('Spring again, and new flowers! Where will the bee go?'); }
  const tree3 = (i) => new THREE.Vector3(PLOTS[i][1], TOP + 1.36, -0.4);
  return {
    root, name: 'Busy bee', color: '#ffd166', rugColor: '#ffc22e', hello: 'What does a honeybee do all day? First, press Send the bee!',
    ask: ['What is that yellow powder on the bee?', 'Where should the bee go next?', 'Why did some flowers not make fruit?'],
    home: 'Look for bees on flowers together. Watch quietly from two steps away and do not touch. Then cut an apple across the middle and find the seeds.',
    science: 'Pollen carries the male cells of a flower. Most apple trees cannot use their own pollen or pollen from the same variety, so growers plant different varieties that bloom together, and bees carry the pollen between them. Pumpkins have separate male and female flowers on one plant; the female has a tiny green pumpkin below its petals, which grows only if enough pollen arrives. Honeybees keep mostly to one kind of flower on each trip, which is why they pollinate so well. Bumblebees and wild squash bees help with pumpkins too. Apples bloom in spring and pumpkins in summer; here they bloom together. The bee is drawn many times too big.',
    show: () => [(plots.find((f) => f.state === 'open') ?? plots[0]).at],
    view: { at: [0, 1.24, 0.05], w: 3.6, h: 2.05, pitch: 0.36 },
    names: [['Beehive', [HX, TOP + 0.02, 0.62]], ['Gala apple', tree3(0)], ['Golden Delicious', () => tree3(1).setY(TOP + (innerWidth < 600 ? 1.62 : 1.36))], ['Granny Smith', tree3(2)], ['Male flower', [-0.5, TOP + 0.03, 0.98]], ['Female flower', [0.72, TOP + 0.03, 0.98]]],
    next: () => (job || queue.length || (summer && summer < 5) ? null : summer ? 'spring' : waiting().length ? 'bee' : 'summer'),
    facts: ['The yellow powder is called pollen. It sticks to the hairs on the bee.', 'An apple flower needs pollen from another kind of apple tree.', 'Some pumpkin flowers are male and some are female. Pollen has to get from one to the other.', 'Bees sip sweet nectar from flowers. They turn it into honey!', 'Bees help make apples, pumpkins, cherries and lots more of our food.'],
    story: [
      { say: 'This is a honeybee. She is a worker, and she lives here with thousands of sisters.', do: clear, hold: 2.5, see: { at: [-1.15, 1.1, 0.2], w: 1.5, h: 1.1, pitch: 0.2 } },
      { say: 'One warm spring morning, she flies out to look for flowers.', do() { send(plots[0]); }, hold: 2.6, see: { at: [-0.9, 1.35, 0], w: 1.9, h: 1.3, pitch: 0.25 } },
      { say: 'An apple blossom! She sips the nectar, and yellow pollen sticks to her fuzzy body.', hold: 2, see: { at: [-0.75, 1.42, 0], w: 1.1, h: 0.85, pitch: 0.2 } },
      { say: 'Next she visits a different kind of apple tree. A little pollen rubs off. Now this flower can make an apple!', do() { send(plots[1]); }, hold: 3.6, see: { at: [0.1, 1.4, 0], w: 1.9, h: 1.3, pitch: 0.25 } },
      { say: 'From tree to tree she goes, and back again, carrying pollen everywhere.', do() { send(plots[2]); send(plots[0]); }, hold: 6, see: null },
      { say: 'Then she flies home, and she dances! The dance tells her sisters where the flowers are.', do() { queue = []; from.copy(at); job = { home: true, dance: true, t: 0, to: COMB }; }, hold: 8, see: { at: [HX + 0.1, TOP + 0.55, 0.15], w: 1.1, h: 0.8, pitch: 0.12 } },
      { say: 'The bees turn the nectar into honey. They will eat it all winter long.', hold: 2 },
      { say: 'The petals fall. All summer long, the apples grow and grow.', do: wait, hold: 3, see: null },
      { say: 'Now it is fall, and the apples are ripe. One tiny bee helped to make them!', hold: 2.5, see: { at: [0.8, 1.35, 0], w: 2, h: 1.3, pitch: 0.25 } },
    ],
    actions: [
      { id: 'bee', label: 'Send the bee', icon: '<ellipse cx="17" cy="11" rx="6" ry="8" fill="#eaf6ff"/><ellipse cx="26" cy="12" rx="5" ry="7" fill="#eaf6ff"/><ellipse cx="20" cy="24" rx="14" ry="9" fill="#ffc22e"/><path d="M15 16v16M22 15.500v17M28 18v12" stroke-width="3.500"/>', run: go },
      { id: 'summer', label: 'Wait for fall', icon: '<path d="M20 36C6 32 4 18 9 8c12-3 25 4 25 16 0 6-6 12-14 12z" fill="#f0902c"/><path d="M12 12c6 7 10 14 11 25" stroke-width="3"/>', run: wait },
      { id: 'spring', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run: spring },
    ],
    get state() { return { plots: plots.map((f) => f.kind[0] + ':' + f.state), load: load.length, kinds: [...new Set(load.map((g) => g.kind + g.from))], busy: !!job, summer }; },
    tap(ray) { const h = ray.intersectObjects(plots.map((f) => f.hit))[0]; if (!h) return; const f = plots.find((q) => q.hit === h.object); if (f.state === 'open' && !summer) send(f); else { f.wig = 1; sound.pop(0.8); talk.hurry(); talk.speak(f.sex === 'male' ? 'Male flowers make pollen, not pumpkins.' : f.state === 'dry' ? 'No pollen came here, so there is no fruit.' : f.state === 'open' ? 'Wait and see what grows!' : f.kind === 'apple' ? `A ${f.name} apple is growing here!` : 'A pumpkin is growing here!'); } },
    leave() { if (job?.dance) job = null; },
    update(dt, t, active) {
      talk.tick(dt); let dance = 0;
      if (!job && queue.length) { const f = queue.shift(); job = { f, t: 0, to: f.spot }; from.copy(at); }
      if (job) {
        const len = from.distanceTo(job.to), fly = Math.max(0.5, len / 1.25); job.t += dt; const k = Math.min(1, job.t / fly), e = S(k, 0, 1);
        p.lerpVectors(from, job.to, e); p.y += Math.sin(k * Math.PI) * (0.12 + len * 0.13) + Math.sin(k * 15) * 0.035 * Math.sin(k * Math.PI); p.z += Math.sin(k * Math.PI) * 0.22; if (k < 1 && len > 0.1) face += ((job.to.x < from.x - 0.05 ? Math.PI : 0) - face) * (1 - Math.exp(-9 * dt)); else face += (0.55 - face) * (1 - Math.exp(-8 * dt)); at.copy(p);
        if (active && k < 1 && (buzz += dt) > 0.24) { buzz = 0; sound.buzz ? sound.buzz() : sound.roll(); }
        if (k === 1) { if (job.dance) { dance = job.t - fly; if (active && (buzz += dt) > 0.5) { buzz = 0; sound.buzz(); } if (dance > 9.5) { job = { home: true, t: 0, to: HIVE }; from.copy(at); dance = 0; } } else if (job.home) job = null; else { if (!job.done) { job.done = true; if (job.f.state === 'open') visit(job.f); } if (job.t > fly + 1.15) job = null; } }
      } else if (!summer) face += (0.4 - face) * (1 - Math.exp(-4 * dt));
      const drink = job?.done ? 1 : 0, flat = job?.dance ? S(job.t, Math.max(0.5, from.distanceTo(job.to) / 1.25) - 0.4, Math.max(0.5, from.distanceTo(job.to) / 1.25)) : 0; bee.sip.scale.y = 0.3 + drink * (0.9 + 0.2 * Math.sin(t * 9)); bee.g.scale.setScalar(0.92 * (1 - 0.48 * flat));
      if (dance) { // the waggle dance: a straight run, shaking her body, then a loop back, first to one side and then to the other
        const u = (dance / 2.4) % 2, side = u < 1 ? 1 : -1, f = u % 1; let x, y, h, w = 0; if (f < 0.45) { const k = f / 0.45; x = 0; y = -0.06 + 0.12 * k; h = Math.PI / 2; w = Math.sin(t * 70) * 0.28; } else { const b = ((f - 0.45) / 0.55) * Math.PI; x = side * 0.075 * Math.sin(b); y = 0.06 * Math.cos(b); h = Math.PI / 2 - side * (b + 0.4 * Math.sin(b)); }
        bee.g.rotation.order = 'ZYX'; bee.g.position.set(COMB.x + x, COMB.y + y, COMB.z + 0.09); bee.g.rotation.set(Math.PI / 2, 0, h + w);
      } else { bee.g.rotation.order = 'XYZ'; bee.g.position.set(at.x, at.y + Math.sin(t * 5) * 0.018 * (1 - drink * 0.6), at.z + drink * Math.sin(t * 14) * 0.008); bee.g.rotation.set(flat * 1.2, -face * (1 - flat), drink * -0.18); }
      for (const { w, s } of bee.wings) { w.rotation.x = dance ? s * -0.08 + Math.sin(t * 60) * 0.05 : s * (-0.3 + Math.sin(t * 55) * 0.6); w.rotation.y = dance ? s * 0.45 : 0; }
      if (summer) { const was = summer; summer += dt; if (was < 1.2 && summer >= 1.2) plots.forEach((f) => { if (f.state === 'open') { f.state = 'dry'; f.t = 0; } }); }
      const ripe = S(summer, 1.2, 4.2);
      for (const f of plots) {
        f.t += dt; f.wig = Math.max(0, (f.wig ?? 0) - dt * 1.6);
        const dry = f.state === 'dry' ? S(f.t, 0, 1.6) : 0, gone = f.state === 'set' ? S(f.t, 1.6, 2.6) : 0, set = f.state === 'set' ? S(f.t, 1.8, 3) : 0, grow = f.state === 'set' ? Math.min(set, ripe) : 0;
        const s = (1 - gone) * (1 - 0.5 * dry) * Math.min(1, 0.02 + (f.state === 'open' ? f.t * 1.4 : 1)); f.flower.visible = s > 0.02 && dry < 0.98; f.flower.scale.setScalar(Math.max(0.001, s) * 1.12); f.flower.position.y = f.at.y - dry * 0.1; f.flower.rotation.z = Math.sin(t * 1.4 + f.i) * 0.05 + dry * 0.8 + gone * 1.5;
        if (f.dots) { const k = Math.max(0.001, 1 - S(summer, 0.4, 1.6)); f.dots.visible = k > 0.01; f.dots.position.y = -0.12 * (1 - k); f.dots.position.z = 0; f.dots.scale.setScalar(0.85 + 0.15 * k); } if (f.stem) f.stem.scale.y = 1 - 0.55 * dry - 0.5 * gone, f.stem.position.y = TOP + 0.1 + ((f.at.y - TOP - 0.1) * f.stem.scale.y) / 2;
        const small = f.sex === 'female' ? (f.state === 'dry' ? 1 - dry : 0.75 + set * 0.5) : set; f.bud.visible = small > 0.02 && grow < 0.35; f.bud.scale.setScalar(Math.max(0.001, small)); f.fruit.visible = grow >= 0.35; f.fruit.scale.setScalar(Math.max(0.001, grow * f.big)); f.fruit.rotation.z = Math.sin(f.wig * 18) * 0.2 * f.wig; f.plant.rotation.z = Math.sin(t * 1.1 + f.i * 2) * 0.012;
        if (grow > 0.9 && !f.born) { f.born = 1; if (active) sound.chime(); }
      }
      if (!active || summer < 4.4) return; const dead = plots.filter((f) => f.state === 'dry' && f.sex !== 'male').length;
      talk.remark('summer', dead === 5 ? 'No pollen came. No fruit at all! We need bees!' : dead ? 'The flowers that got pollen made fruit. The others did not.' : 'Fruit everywhere! Thank you, bee!');
    },
  };
}
