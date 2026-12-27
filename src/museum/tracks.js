import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, bumps, matte, narrator, mesh, rock, surface, table, touchBox, wood } from './things.js';

// Footprints. Nothing is drawn in advance: each animal walks with the footfall order of its real kind, and a print is
// pressed into the wet sand where and when a foot lands. That is why a rabbit's big back feet come down in front.
const TOP = 0.5, W = 3.4, D = 1.16, Z = 0.5, SHELF = TOP + 0.24, BACK = -0.5, PX = 380, TAU = Math.PI * 2, S = THREE.MathUtils.smoothstep, SAND = TOP + 0.075, EDGE = 1.5;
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
const tube = (pts, r, color, n = 14, m = 10, kind = 'skin', rough = 0.8, side = [0.1, 0.05, 0.99]) => loft(pts.map(([x, y, z], i) => { const k = Array.isArray(r) ? r[i] : r; return [x, y, z, k, k]; }), color, { n, m, kind, rough, side });
const two = (g, f) => { for (const k of [-1, 1]) f(k); }, F = { kind: 'fur', rough: 1 }, coatOf = (a, b, s = 16) => (x, y, z) => mixed(a, b, 0.5 + bumps(x * s * 0.6, y * s, z * s, 3));
const eyes = (g, x, y, z, r, iris) => two(g, (k) => { if (iris) g.add(ball(r * 1.35, iris, x, y, k * (z - r * 0.3), 1, 1, 0.8, 0, 'paint', 0.3, 14)); g.add(ball(r, '#120d0c', x, y, k * z, 1, 1, 0.9, 0, 'paint', 0.3, 14), ball(r * 0.3, '#ffffff', x + r * 0.4, y + r * 0.45, k * (z + r * 0.7), 1, 1, 0.7, 0, 'paint', 0.3, 8)); });
const plume = (len, w, color, x, y, z, a) => { const o = part(new THREE.SphereGeometry(1, 12, 8).scale(len / 2, w / 2, 0.009).translate(-len / 2, 0, 0), color, x, y, z, 'fur', 0.8); o.rotation.z = a; return o; };

/* the five animals, side view facing +X, standing on y = 0 (the legs are added later because they move) */
const BODY = {
  duck(g) { // a male mallard
    g.add(loft([[-0.215, 0.285, 0, 0.006, 0.028], [-0.16, 0.262, 0, 0.045, 0.058], [-0.04, 0.236, 0, 0.092, 0.1], [0.06, 0.245, 0, 0.084, 0.088], [0.112, 0.295, 0, 0.054, 0.05], [0.122, 0.355, 0, 0.034, 0.034], [0.135, 0.405, 0, 0.044, 0.041], [0.17, 0.425, 0, 0.044, 0.04], [0.205, 0.41, 0, 0.022, 0.022], [0.213, 0.405, 0, 0.004, 0.004]], (x, y, z, u) => (u > 0.56 ? (y > 0.352 ? mixed('#0f5b3c', '#1c8a56', 0.5 + bumps(x * 30, y * 30, z * 30, 2)) : y > 0.334 ? '#fbfaf4' : mixed('#5e3423', '#7a4730', 0.5 + bumps(x * 20, y * 20, z * 20, 2))) : x > 0.045 ? '#6b3d29' : x < -0.185 ? '#f4f2ec' : x < -0.125 ? '#1b1a1d' : mixed('#b9b7b2', '#dcdad4', 0.5 + Math.sin(x * 230 + bumps(x * 30, y * 30, z * 30, 2) * 4) * 0.5)), { n: 90, m: 30, ...F }));
    g.add(loft([[0.195, 0.418, 0, 0.018, 0.02], [0.225, 0.406, 0, 0.0115, 0.021], [0.262, 0.399, 0, 0.0075, 0.025], [0.283, 0.398, 0, 0.002, 0.012]], '#d9b83a', { n: 14, m: 16, kind: 'paint', rough: 0.4 })); two(g, (k) => { for (let i = 0; i < 5; i++) { const o = plume(0.2 - i * 0.02, 0.05, i === 1 ? '#3552b8' : ['#8d857c', '', '#a39a90', '#b4aca2', '#c3bcb2'][i], 0.05 - i * 0.004, 0.245 + i * 0.014, k * (0.094 + i * 0.002), -0.1 + i * 0.03); g.add(o); } g.add(plume(0.05, 0.012, '#ffffff', -0.05, 0.238, k * 0.106, -0.08)); }); g.add(tube([[-0.16, 0.3, 0], [-0.185, 0.335, 0], [-0.165, 0.345, 0]], [0.01, 0.007, 0.002], '#1b1a1d', 10, 8)); eyes(g, 0.17, 0.432, 0.038, 0.0095);
  },
  rabbit(g) { // eastern cottontail
    const c = coatOf('#7d6248', '#b2977a', 34); g.add(loft([[-0.195, 0.14, 0, 0.02, 0.025], [-0.15, 0.165, 0, 0.1, 0.085], [-0.05, 0.18, 0, 0.118, 0.1], [0.04, 0.18, 0, 0.095, 0.082], [0.1, 0.215, 0, 0.066, 0.058], [0.125, 0.25, 0, 0.03, 0.03]], (x, y, z, u, a) => (Math.cos(a) < -0.72 ? '#efe7db' : u > 0.72 && Math.cos(a) > 0.3 ? '#9c7450' : c(x, y, z)), { n: 44, m: 28, ...F }), loft([[0.075, 0.262, 0, 0.03, 0.03], [0.11, 0.276, 0, 0.066, 0.056], [0.165, 0.272, 0, 0.06, 0.052], [0.21, 0.252, 0, 0.037, 0.036], [0.232, 0.244, 0, 0.012, 0.014]], (x, y, z, u, a) => (Math.cos(a) < -0.6 ? '#efe7db' : c(x, y, z)), { n: 30, m: 24, ...F }), ball(0.045, '#ffffff', -0.2, 0.17, 0, 1, 1.05, 1, 0, 'fur', 1), ball(0.0075, '#6b4038', 0.232, 0.25, 0, 0.7, 0.8, 1.2, 0, 'skin', 0.5, 10));
    two(g, (k) => { g.add(loft([[0.105, 0.315, k * 0.022, 0.012, 0.014], [0.085, 0.37, k * 0.036, 0.013, 0.026], [0.062, 0.435, k * 0.046, 0.011, 0.022], [0.05, 0.475, k * 0.05, 0.003, 0.005]], (x, y, z, u, a) => (Math.cos(a) < -0.45 ? '#dcb3a6' : u > 0.85 ? '#4a372a' : c(x, y, z)), { n: 24, m: 18, ...F }), ball(0.085, c, -0.09, 0.125, k * 0.062, 1.05, 1, 0.55, 0.2, 'fur', 1)); g.add(ball(0.019, '#e8dccb', 0.166, 0.285, k * 0.0435, 1, 1, 0.5, 0, 'fur', 1, 12)); }); eyes(g, 0.167, 0.285, 0.05, 0.0125);
  },
  dog(g) { // a yellow Labrador
    const c = coatOf('#cfa264', '#ecd09a', 14); g.add(loft([[-0.225, 0.31, 0, 0.03, 0.03], [-0.18, 0.31, 0, 0.082, 0.07], [-0.05, 0.305, 0, 0.082, 0.078], [0.07, 0.295, 0, 0.105, 0.088], [0.15, 0.33, 0, 0.088, 0.074], [0.2, 0.41, 0, 0.062, 0.056], [0.22, 0.46, 0, 0.03, 0.03]], (x, y, z, u, a) => (Math.cos(a) < -0.75 ? '#f0dcb4' : c(x, y, z)), { n: 60, m: 28, ...F }), loft([[0.135, 0.455, 0, 0.03, 0.035], [0.18, 0.475, 0, 0.074, 0.066], [0.24, 0.472, 0, 0.066, 0.06], [0.285, 0.448, 0, 0.042, 0.04], [0.34, 0.438, 0, 0.035, 0.034], [0.366, 0.436, 0, 0.012, 0.015]], (x, y, z, u, a) => (x > 0.29 && Math.cos(a) < -0.05 && Math.cos(a) > -0.2 ? '#6b4a32' : x > 0.29 ? '#ecd5a8' : c(x, y, z)), { n: 40, m: 28, ...F }), ball(0.0155, '#1d1718', 0.366, 0.458, 0, 0.9, 0.8, 1.15, 0, 'skin', 0.35, 14));
    g.add(tube([[-0.205, 0.345, 0], [-0.27, 0.36, 0], [-0.33, 0.41, 0], [-0.355, 0.455, 0]], [0.032, 0.027, 0.018, 0.005], c, 20, 14, 'fur', 1)); const col = part(new THREE.TorusGeometry(0.068, 0.0095, 10, 36), '#d33a3a', 0.19, 0.39, 0, 'cloth', 0.7); col.rotation.set(Math.PI / 2, 0.62, 0); g.add(col, ball(0.016, '#e8b93a', 0.248, 0.352, 0, 0.5, 1, 1, 0, 'paint', 0.3, 14)); two(g, (k) => { const e = loft([[0.17, 0.527, k * 0.045, 0.012, 0.03], [0.178, 0.49, k * 0.078, 0.01, 0.036], [0.192, 0.445, k * 0.084, 0.007, 0.024], [0.2, 0.42, k * 0.08, 0.002, 0.004]], '#c4904f', { n: 18, m: 14, ...F, side: [1, 0, 0] }); g.add(e); }); eyes(g, 0.272, 0.49, 0.041, 0.0115, '#6d4323');
  },
  deer(g) { // a white-tailed buck
    const c = coatOf('#8f5a34', '#b88053', 14); g.add(loft([[-0.225, 0.43, 0, 0.03, 0.03], [-0.18, 0.44, 0, 0.085, 0.07], [-0.04, 0.42, 0, 0.092, 0.08], [0.08, 0.42, 0, 0.1, 0.076], [0.15, 0.47, 0, 0.078, 0.056], [0.2, 0.56, 0, 0.05, 0.04], [0.235, 0.645, 0, 0.038, 0.034], [0.25, 0.68, 0, 0.02, 0.02]], (x, y, z, u, a) => (Math.cos(a) < -0.68 && (u < 0.55 || u > 0.84) ? '#f3ebdc' : c(x, y, z)), { n: 70, m: 28, ...F }), loft([[0.195, 0.672, 0, 0.026, 0.026], [0.235, 0.69, 0, 0.046, 0.04], [0.285, 0.675, 0, 0.038, 0.034], [0.335, 0.652, 0, 0.024, 0.023], [0.365, 0.642, 0, 0.018, 0.02], [0.374, 0.64, 0, 0.004, 0.005]], (x, y, z, u, a) => (Math.cos(a) < -0.6 ? '#f3ebdc' : x > 0.335 && x < 0.35 ? '#e8dcc6' : x > 0.35 ? '#2a2020' : c(x, y, z)), { n: 40, m: 26, ...F }));
    g.add(loft([[-0.215, 0.49, 0, 0.012, 0.026], [-0.25, 0.45, 0, 0.012, 0.032], [-0.265, 0.37, 0, 0.008, 0.024], [-0.265, 0.33, 0, 0.002, 0.006]], (x, y, z, u, a) => (Math.cos(a) < 0.35 ? c(x, y, z) : '#ffffff'), { n: 18, m: 16, ...F })); two(g, (k) => { g.add(loft([[0.215, 0.715, k * 0.028, 0.008, 0.012], [0.195, 0.742, k * 0.065, 0.008, 0.024], [0.18, 0.765, k * 0.105, 0.003, 0.005]], (x, y, z, u, a) => (Math.cos(a) > 0.2 ? '#e9d8c4' : c(x, y, z)), { n: 16, m: 14, ...F, side: [0.6, 0.75, 0] }), ball(0.017, '#f3ebdc', 0.273, 0.696, k * 0.029, 1, 0.9, 0.5, 0, 'fur', 1, 12));
      const bone = (p, r) => tube(p, r, (x, y) => mixed('#8a6a48', '#efe2c6', (y - 0.72) * 4.5), 18, 9, 'wood', 0.6, [0.5, 0.1, 0.8]); g.add(bone([[0.235, 0.72, k * 0.02], [0.18, 0.79, k * 0.055], [0.19, 0.87, k * 0.11], [0.265, 0.905, k * 0.12], [0.325, 0.9, k * 0.085]], [0.0115, 0.01, 0.009, 0.007, 0.002]), bone([[0.222, 0.735, k * 0.027], [0.25, 0.775, k * 0.032]], [0.007, 0.002]), bone([[0.187, 0.85, k * 0.098], [0.185, 0.905, k * 0.1], [0.2, 0.965, k * 0.1]], [0.008, 0.006, 0.002]), bone([[0.235, 0.897, k * 0.119], [0.24, 0.94, k * 0.115], [0.255, 0.975, k * 0.11]], [0.007, 0.005, 0.002])); }); eyes(g, 0.277, 0.697, 0.0345, 0.0115);
  },
  bear(g) { // an American black bear: no hump on the shoulders, tan muzzle
    const c = coatOf('#1d1817', '#453a36', 12); g.add(loft([[-0.29, 0.37, 0, 0.05, 0.05], [-0.23, 0.385, 0, 0.145, 0.13], [-0.09, 0.375, 0, 0.17, 0.16], [0.05, 0.36, 0, 0.158, 0.15], [0.16, 0.39, 0, 0.125, 0.115], [0.225, 0.43, 0, 0.09, 0.085], [0.26, 0.45, 0, 0.04, 0.04]], c, { n: 56, m: 30, ...F, rough3: 0.03 }), loft([[0.18, 0.46, 0, 0.05, 0.055], [0.235, 0.485, 0, 0.1, 0.098], [0.3, 0.475, 0, 0.082, 0.08], [0.345, 0.448, 0, 0.05, 0.048], [0.405, 0.434, 0, 0.038, 0.038], [0.426, 0.432, 0, 0.012, 0.016]], (x, y, z, u, a) => (x > 0.35 ? (Math.cos(a) < -0.05 && Math.cos(a) > -0.2 ? '#5a4028' : '#b48c5e') : c(x, y, z)), { n: 40, m: 28, ...F }), ball(0.02, '#1a1414', 0.424, 0.452, 0, 0.9, 0.75, 1.2, 0, 'skin', 0.35, 14), ball(0.032, c, -0.3, 0.42, 0, 1, 1, 1, 0, 'fur', 1, 14));
    two(g, (k) => g.add(ball(0.036, (x, y, z) => (x > 0.012 ? '#5b4a41' : '#241e1c'), 0.215, 0.575, k * 0.07, 0.55, 1, 1, 0, 'fur', 1, 16))); eyes(g, 0.325, 0.502, 0.052, 0.0105, '#6d4323');
  },
};
/* what stands in each print */
const FOOT = {
  duck(g) { const w = new THREE.Shape(); w.moveTo(-0.035, 0); w.lineTo(0.05, -0.058); w.quadraticCurveTo(0.05, -0.03, 0.082, 0); w.quadraticCurveTo(0.05, 0.03, 0.05, 0.058); w.lineTo(-0.035, 0); const sheet = part(new THREE.ExtrudeGeometry(w, { depth: 0.004, bevelEnabled: false }).rotateX(Math.PI / 2), '#f08a3c', 0, 0.007, 0, 'skin', 0.6); g.add(sheet); for (const z of [-0.055, 0, 0.055]) g.add(tube([[-0.035, 0.012, 0], [0.015, 0.012, z * 0.55], [z ? 0.05 : 0.084, 0.006, z]], [0.0095, 0.008, 0.004], '#e2701f', 8, 8)); g.add(tube([[-0.035, 0.014, 0], [-0.06, 0.01, 0]], [0.007, 0.003], '#e2701f', 4, 7)); },
  hoof(g) { two(g, (k) => g.add(loft([[-0.03, 0.02, k * 0.012, 0.022, 0.011], [0.01, 0.018, k * 0.013, 0.018, 0.0125], [0.044, 0.006, k * 0.009, 0.003, 0.003]], '#2b2220', { n: 12, m: 12, kind: 'skin', rough: 0.45 }), ball(0.007, '#2b2220', -0.036, 0.05, k * 0.012, 1, 1, 1, 0, 'skin', 0.45, 8))); },
  paw(g, c, long, wide, high, claw) { g.add(loft([[-long * 0.7, high * 0.9, 0, high * 0.7, wide * 0.7], [0, high, 0, high, wide], [long * 0.6, high * 0.75, 0, high * 0.7, wide * 0.9], [long * 0.95, high * 0.5, 0, high * 0.3, wide * 0.5]], c, { n: 14, m: 16, ...F })); const n = claw ? 5 : 4; for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * wide * (claw ? 0.42 : 0.52), x = long * 0.85 - Math.abs(z) * 0.35; g.add(ball(wide * 0.3, c, x, high * 0.55, z, 1.2, 0.9, 0.9, 0, 'fur', 1, 12), tube([[x + wide * 0.28, high * 0.6, z], [x + wide * (claw ? 0.62 : 0.45), high * 0.12, z]], [wide * 0.08, wide * 0.02], '#1a1514', 5, 6)); } },
};
/* the shape each foot presses: ovals [forward, out, long, wide, turn]; `web` is a path */
const FEET = {
  duck: { web: [[-0.05, 0], [0.05, -0.062], [0.058, -0.028], [0.086, 0], [0.058, 0.028], [0.05, 0.062]], o: [[0.018, 0, 0.076, 0.011, 0], [0.004, -0.034, 0.066, 0.0105, -0.55], [0.004, 0.034, 0.066, 0.0105, 0.55]] }, // three toes, and the skin between them pressed more lightly
  dog: { o: [[-0.016, 0, 0.027, 0.034, 0], [0.024, -0.042, 0.018, 0.012, -0.3], [0.046, -0.016, 0.02, 0.012, 0], [0.046, 0.016, 0.02, 0.012, 0], [0.024, 0.042, 0.018, 0.012, 0.3], [0.05, -0.05, 0.005, 0.004, 0], [0.076, -0.018, 0.006, 0.004, 0], [0.076, 0.018, 0.006, 0.004, 0], [0.05, 0.05, 0.005, 0.004, 0]] },
  deer: { hoof: 1, o: [] },
  rabbitF: { o: [[0, 0, 0.026, 0.018, 0], [0.026, 0, 0.009, 0.013, 0]] }, rabbitB: { o: [[-0.01, 0, 0.072, 0.024, 0], [0.056, 0, 0.018, 0.026, 0]] },
  bearF: { o: [[-0.012, 0, 0.036, 0.07, 0], ...[-2, -1, 0, 1, 2].flatMap((i) => [[0.052 - i * i * 0.006, i * 0.031, 0.017, 0.014, 0], [0.086 - i * i * 0.007, i * 0.033, 0.01, 0.004, 0]])] },
  bearB: { o: [[-0.085, 0, 0.055, 0.045, 0], [-0.03, 0, 0.06, 0.064, 0], ...[-2, -1, 0, 1, 2].flatMap((i) => [[0.054 - i * i * 0.006, i * 0.029, 0.017, 0.014, 0], [0.085 - i * i * 0.007, i * 0.03, 0.009, 0.004, 0]])] },
};
/* legs: [forward, side, when in the step it lands (0 to 1), foot]; `stay` is the part of a step a foot is on the ground.
   Dogs, deer and bears walk back left, front left, back right, front right. A deer's back foot steps right into the front foot's print, a dog's lands almost there;
   a bear's back foot swings past it. */
const walk = (x, z, f, b = f) => [[-x, -z, 0, b], [x, -z, 0.25, f], [-x, z, 0.5, b], [x, z, 0.75, f]];
const KINDS = [
  { id: 'duck', name: 'Mallard duck', legs: [[0, -0.055, 0, 'duck'], [0, 0.055, 0.5, 'duck']], hip: 0.17, step: 0.25, stay: 0.6, speed: 0.34, deep: 0.4, thick: 0.0095, skin: '#e8772a', foot: 0.02, make: (g) => FOOT.duck(g), line: 'Wide duck feet! There is skin between the toes, for paddling.' },
  { id: 'rabbit', name: 'Cottontail rabbit', legs: [[0.1, -0.03, 0, 'rabbitF'], [0.1, 0.03, 0.1, 'rabbitF'], [-0.07, -0.06, 0.5, 'rabbitB'], [-0.07, 0.06, 0.5, 'rabbitB']], hip: 0.13, step: 0.62, stay: 0.26, speed: 0.72, deep: 0.45, hop: 0.13, thick: 0.015, skin: '#a08467', foot: 0.02, make: (g, k) => FOOT.paw(g, '#b89d80', k === 'rabbitB' ? 0.066 : 0.028, 0.02, 0.014), line: 'Surprise! The big back feet land in front of the little ones!' },
  { id: 'dog', name: 'Labrador dog', legs: walk(0.15, 0.06, 'dog').map((l, i) => (i % 2 ? l : [-0.133, l[1] * 0.9, l[2], l[3]])), hip: 0.27, step: 0.4, stay: 0.62, speed: 0.46, deep: 0.65, thick: 0.021, skin: '#dcb677', foot: 0.03, make: (g) => FOOT.paw(g, '#ecd5a8', 0.045, 0.034, 0.024), line: 'Four round toes, and little dots from the claws!' },
  { id: 'deer', name: 'White-tailed deer', legs: walk(0.15, 0.05, 'deer'), hip: 0.4, step: 0.4, stay: 0.62, speed: 0.46, deep: 0.8, thick: 0.0145, skin: '#a06a40', foot: 0.045, make: (g) => FOOT.hoof(g), line: 'A deer walks on two hard toes. Together they are called a hoof!' },
  { id: 'bear', name: 'Black bear', legs: walk(0.16, 0.095, 'bearF', 'bearB'), hip: 0.3, step: 0.66, stay: 0.62, speed: 0.4, deep: 1, thick: 0.046, skin: '#2e2624', foot: 0.05, make: (g, k) => FOOT.paw(g, '#2e2624', k === 'bearB' ? 0.1 : 0.07, 0.06, 0.035, true), line: 'Heavy bear! It has five toes, and its feet press deep.' },
];

const tagAt = new THREE.Vector3();
export function createTracks({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say), rail = wood('#c98f55', 0.7); root.add(table(3.7, 2.2, TOP, 0.15), box(3.6, 0.22, 0.56, wood('#b9824e', 0.75), 0, TOP + 0.1, BACK, 0.03), box(3.6, 0.05, 0.58, matte('#5c8a40', 1, 'soil'), 0, TOP + 0.218, BACK, 0.02));
  { const tufts = new THREE.Group(); for (let i = 0; i < 90; i++) { const o = part(new THREE.ConeGeometry(0.008, 0.07 + (i % 4) * 0.015, 4).translate(0, 0.03, 0), ['#5f9440', '#77ab50', '#4d8035'][i % 3], (((i * 0.618) % 1) - 0.5) * 3.5, SHELF, BACK - 0.25 + ((i * 0.37) % 1) * 0.12, 'leaf', 0.9); o.rotation.set(Math.sin(i) * 0.3, 0, Math.cos(i * 3) * 0.35); tufts.add(o); } root.add(fuse(tufts)); for (const [x, z, r, k] of [[-1.62, 1.16, 0.05, 3], [1.6, 1.17, 0.045, 5], [1.45, 1.18, 0.03, 8]]) { const m = rock(r, '#8f877b', k); m.position.set(x, TOP + r * 0.4, z); root.add(m); } }
  for (const [w, d, x, z] of [[W + 0.12, 0.06, 0, Z - D / 2 - 0.03], [W + 0.12, 0.06, 0, Z + D / 2 + 0.03], [0.06, D, -W / 2 - 0.03, Z], [0.06, D, W / 2 + 0.03, Z]]) root.add(box(w, 0.13, d, rail, x, TOP + 0.06, z, 0.015));
  /* the sand is one picture used twice: as its color and as its height, so a dark print is also a dent */
  const cv = document.createElement('canvas'); cv.width = W * PX; cv.height = Math.round(D * PX); const pen = cv.getContext('2d'), clean = document.createElement('canvas'); clean.width = cv.width; clean.height = cv.height;
  { const c = clean.getContext('2d'), img = c.createImageData(cv.width, cv.height); for (let i = 0; i < cv.width * cv.height; i++) { const x = i % cv.width, y = (i / cv.width) | 0, k = Math.sin(x * 0.011 + Math.sin(y * 0.02) * 2) * 4 + (Math.random() - 0.5) * 11; img.data.set([222 + k, 184 + k, 128 + k, 255], i * 4); } c.putImageData(img, 0, 0); } pen.drawImage(clean, 0, 0);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const bump = new THREE.CanvasTexture(cv); bump.anisotropy = 4;
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, bumpMap: bump, bumpScale: 5, roughness: 0.85 })); sand.position.set(0, SAND, Z); sand.receiveShadow = true; root.add(sand);
  let wetNow = false; const oval = (o, grow, k) => { pen.beginPath(); pen.ellipse(o[0] * PX, o[1] * k * PX, Math.max(0.5, o[2] * PX + grow), Math.max(0.5, o[3] * PX + grow), o[4] * k, 0, TAU); };
  function outline(f, grow, k) { // trace a foot, a little larger or smaller, and fill it
    if (f.web && grow >= 0) { pen.beginPath(); f.web.forEach(([x, y]) => pen.lineTo(x * PX, y * k * PX)); pen.closePath(); pen.lineJoin = 'round'; pen.lineWidth = Math.max(0.1, 3 + grow * 2); pen.fill(); pen.stroke(); }
    if (f.hoof) for (const s of [-1, 1]) { pen.beginPath(); const y = (v) => s * v * PX; pen.moveTo(-0.045 * PX, y(0.008)); pen.quadraticCurveTo(-0.055 * PX, y(0.04), 0.0, y(0.037)); pen.quadraticCurveTo(0.045 * PX, y(0.03), 0.062 * PX, y(0.009)); pen.lineTo(-0.045 * PX, y(0.007)); pen.closePath(); pen.lineWidth = Math.max(0.1, 1 + grow * 2); pen.lineJoin = 'round'; pen.fill(); pen.stroke(); }
    for (const o of f.o) { oval(o, grow, k); pen.fill(); }
  }
  function press(foot, x, z, side, deep) {
    const px = (x + W / 2) * PX, py = (z - Z + D / 2) * PX; if (px < 10 || px > cv.width - 10) return; const f = FEET[foot]; pen.save(); pen.translate(px, py); pen.rotate(side * (foot === 'duck' ? -0.22 : 0.07));
    const paint = (c, grow) => { pen.fillStyle = pen.strokeStyle = c; outline(f, grow, side); }; paint(`rgba(248,224,176,${0.35 + deep * 0.3})`, 2 + deep * 2.5); paint(`rgb(${188 - deep * 42},${146 - deep * 46},${92 - deep * 40})`, 0); paint(`rgba(${120 - deep * 40},${84 - deep * 34},${48 - deep * 20},${0.4 + deep * 0.35})`, -2.5 - deep); pen.restore(); wetNow = true;
  }
  /* animals */
  const footX = (k, n, l) => k.step * (n + l[2] + k.stay / 2) + l[0], limb = (pts, k) => { const c = k.id === 'duck' ? k.skin : coatOf(k.skin, new THREE.Color(k.skin).multiplyScalar(1.25), 20), g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r * k.thick, y)), 14); return part(g, c, 0, 0, 0, k.id === 'duck' ? 'skin' : 'fur', k.id === 'duck' ? 0.6 : 1); };
  const herd = KINDS.map((k, i) => {
    const g = new THREE.Group(), body = new THREE.Group(), made = new THREE.Group(), fat = k.id === 'duck' ? 1 : 1.5; BODY[k.id](made); body.add(fuse(made)); g.add(body); g.rotation.order = 'YXZ';
    const legs = k.legs.map((l) => { const shoe = new THREE.Group(); k.make(shoe, l[3]); const hind = k.legs.length > 2 && l[0] < 0, leg = limb([[0.001, -0.02], [0.95, 0], [1.05 * fat ** 0.5, 0.35], [1.25 * fat * (hind ? 1.25 : 1), 0.8], [1.2 * fat * (hind ? 1.3 : 1), 1.05], [0.001, 1.15]], k), shin = limb([[0.001, -0.02], [0.85, 0], [0.75, 0.3], [0.82, 0.75], [0.95, 1], [0.001, 1.03]], k), foot = fuse(shoe); g.add(leg, shin, foot); return { l, leg, shin, foot, n: null, bend: hind || k.id === 'duck' ? -1 : 1 }; });
    const x = (i - 2) * 0.71 - (i === 4 ? 0.02 : 0), hit = touchBox(0.7, 0.95, 0.75, x, SHELF + 0.4, BACK + 0.1); root.add(g, hit); return { ...k, i, g, body, legs, x, hit, mode: 'home', t: 0, u: 0, lane: 0, yaw: -0.55, seen: false, from: new THREE.Vector3(), to: new THREE.Vector3() };
  });
  const place = (m, a, b, len) => { way.copy(b).sub(a); const d = way.length() || 1; m.position.copy(a); m.scale.set(1, d, 1); m.quaternion.setFromUnitVectors(up, way.multiplyScalar(1 / d)); };
  let next = 0, asked = null, guess = null, wipe = 0, tries = 0, after = null, walked = 0, solved = 0; const LANES = [Z - 0.33, Z + 0.02, Z + 0.35], hip = new THREE.Vector3(), foot = new THREE.Vector3(), knee = new THREE.Vector3(), way = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const rub = (z, d) => { const y = (z - Z + D / 2 - d / 2) * PX; pen.drawImage(clean, 0, y, cv.width, d * PX, 0, y, cv.width, d * PX); wetNow = true; };
  function smooth(then) { wipe = 0.001; after = then; sound.brush(); }
  function trail(k, z) { const all = []; for (const { l } of k.legs) for (let n = -2; n < 16; n++) all.push([n + l[2], l, n]); all.sort((a, b) => a[0] - b[0]).forEach(([, l, n]) => press(l[3], footX(k, n, l) - EDGE, z + l[1], Math.sign(l[1]), k.deep)); } // in the order the feet came down
  function go(a) {
    if (a.mode !== 'home') { sound.pop(0.8); return; } if (asked && (guess || wipe)) return;
    if (asked) { guess = a; tries++; a.lane = Z + 0.27; rub(a.lane, 0.52); }
    else { const free = [0, 1, 2].map((i) => (next + i) % 3).find((i) => !herd.some((b) => b.mode !== 'home' && b.lane === LANES[i])); if (free === undefined) return; a.lane = LANES[free]; next = free + 1; rub(a.lane, 0.3); }
    a.seen = true; a.mode = 'out'; a.t = 0; a.u = 0; a.from.copy(a.g.position); a.to.set(-EDGE, SAND, a.lane); a.legs.forEach((l) => (l.n = null)); sound.pop(1.3 - a.i * 0.12); if (!asked) { talk.hurry(); talk.speak(a.id === 'rabbit' ? 'Hop, hop! Watch where the feet land!' : `Here comes the ${a.id}! Watch its feet!`); }
  }
  function reset() { asked = guess = null; walked = 0; next = 0; herd.forEach((a) => { a.mode = 'home'; a.seen = false; a.body.rotation.set(0, 0, 0); }); smooth(null); talk.reset(); }
  const someone = () => herd.find((a) => a.mode === 'home' && !a.seen) ?? herd.find((a) => a.mode === 'home');
  function ask() { if (herd.some((a) => a.mode !== 'home')) { talk.hurry(); talk.speak('Wait for the animals to come home first!'); return; } const pool = herd.filter((a) => a !== asked); asked = pool[Math.floor(Math.random() * pool.length)]; guess = null; tries = 0; herd.forEach((a) => (a.seen = false)); const k = asked; smooth(() => trail(k, LANES[0] + 0.02)); talk.hurry(); talk.speak('Somebody walked here! Who was it? Tap the animal!'); }
  return {
    root, name: 'Whose footprints?', color: '#86c8f7', rugColor: '#f5cf8e', hello: 'Every animal leaves its own footprints! Press Next animal and watch.',
    ask: ['How many toes can you see?', 'Which animal pressed the deepest? Why?', 'What do your own footprints look like?'],
    home: 'Step on dry pavement with wet bare feet and look at your prints. Then look for bird and dog prints in mud, sand or snow. Look, and leave wild animals in peace.',
    show: () => { const a = herd.find((b) => b.mode === 'home' && (asked ? b === asked : b.i >= walked % 5)) ?? herd[0]; return [new THREE.Vector3(a.x, SHELF + 0.32, BACK + 0.2)]; },
    view: { at: [0, 1.0, 0.1], w: 3.7, h: 2.0, pitch: 0.62 },
    science: 'Each print is pressed where and when a foot of that kind really lands. A duck\'s three front toes are joined by webs. A rabbit\'s front feet land first and its long back feet swing past them, so the big prints are in front. A deer walks on two toes tipped with hooves and often sets its back foot in the front print. Dogs show four toes and usually claws. Bears have five toes, and a walking bear\'s back foot often lands ahead of the front print. Heavier animals press deeper in the same sand. The animals are not to scale.',
    names: herd.map((a, i) => [a.name, () => (a.mode === 'home' && (innerWidth >= 600 || a === (someone() ?? null)) ? tagAt.set(a.x, i % 2 ? TOP + 0.05 : SHELF - 0.02, BACK + 0.33) : null)]),
    next: () => (wipe || guess || herd.some((a) => a.mode !== 'home') ? null : asked ? null : herd.some((a) => !a.seen) ? 'walk' : 'guess'),
    story: [
      { say: 'Early in the morning, the sand by the pond is smooth and wet.', do: reset, hold: 1.5, see: { at: [0, 0.75, 0.4], w: 3.2, h: 1.5, pitch: 0.7 } },
      { say: 'A mallard duck waddles by. Each wide foot has skin between the toes, for paddling.', do: () => go(herd[0]), hold: 6 },
      { say: 'Hop, hop! Here is a cottontail rabbit. Its front feet touch first, and then its big back feet land ahead.', do: () => go(herd[1]), hold: 5.5 },
      { say: 'A white-tailed deer steps softly. It puts each back foot right where the front foot was.', do: () => go(herd[3]), hold: 7 },
      { say: 'Then comes a black bear, looking for berries. It is so heavy that its feet sink deep.', do: () => go(herd[4]), hold: 8, see: null },
      { say: 'Now everyone is gone. But look, the sand still tells us who was here!', hold: 2, see: { at: [0, 0.6, 0.5], w: 2.9, h: 1.2, pitch: 0.95 } },
      { say: 'People have read animal tracks for thousands and thousands of years.', hold: 1 },
      { say: 'In Africa, footprints of our very early relatives turned to stone. They are more than three million years old!', hold: 1.5, see: null },
    ],
    facts: ['Footprints tell us who was here, even when nobody is there!', 'A heavy animal presses deeper than a light one.', 'A hopping rabbit puts its front feet down first. Then the back feet swing past them!', 'Dogs leave claw marks. Cats pull their claws in when they walk.'],
    actions: [
      { id: 'walk', label: 'Next animal', icon: '<ellipse cx="20" cy="26" rx="9" ry="8" fill="#c98f55"/><ellipse cx="8" cy="17" rx="3.500" ry="5" fill="#c98f55"/><ellipse cx="16" cy="10" rx="3.500" ry="5" fill="#c98f55"/><ellipse cx="25" cy="10" rx="3.500" ry="5" fill="#c98f55"/><ellipse cx="32" cy="17" rx="3.500" ry="5" fill="#c98f55"/>', run() { const a = someone(); if (a) go(a); } },
      { id: 'guess', label: 'Guess who', icon: '<path d="M13 14c0-5 3-8 7.500-8S28 9 28 13c0 5-7 5-7 11" stroke-width="5"/><path d="M21 33h.1" stroke-width="6"/>', run: ask },
      { id: 'smooth', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { reset(); talk.hurry(); talk.speak('All smooth again! Who will walk here?'); } },
    ],
    leave() { asked = guess = null; },
    get state() { return { asked: asked?.id, guess: guess?.id, tries, solved, walked, modes: herd.map((a) => a.mode) }; },
    tap(ray) { const h = ray.intersectObjects(herd.map((a) => a.hit))[0]; if (h) go(herd.find((a) => a.hit === h.object)); },
    update(dt, t, active) {
      talk.tick(dt);
      if (wipe) { const a = Math.floor(wipe * cv.width); wipe = Math.min(1, wipe + dt * 1.7); const b = Math.ceil(wipe * cv.width); pen.drawImage(clean, a, 0, Math.max(1, b - a), cv.height, a, 0, Math.max(1, b - a), cv.height); wetNow = true; if (wipe >= 1) { wipe = 0; after?.(); after = null; } }
      for (const a of herd) {
        let bob = 0, tilt = 0;
        if (a.mode === 'home') { a.g.position.set(a.x, SHELF, BACK); a.yaw = -0.55; a.body.scale.y = 1 + Math.sin(t * 2 + a.i) * 0.008; }
        else if (a.mode === 'walk') {
          a.u += (a.speed / a.step) * dt; const x = a.u * a.step - EDGE; a.g.position.set(x, SAND, a.lane); const beat = a.hop ? Math.max(0, Math.sin((a.u - 0.72) * TAU)) + Math.max(0, Math.sin((a.u - 0.3) * TAU)) * 0.25 : 0; bob = a.hop ? a.hop * beat : Math.abs(Math.sin(a.u * TAU)) * 0.012; tilt = a.hop ? Math.sin((a.u - 0.68) * TAU) * 0.16 : 0; if (a.id === 'duck') a.body.rotation.x = Math.sin(a.u * TAU) * 0.12;
          if (x > EDGE) { a.mode = 'back'; a.t = 0; a.from.copy(a.g.position); a.to.set(a.x, SHELF, BACK); a.body.rotation.x = 0; walked++; if (active) { talk.hurry(); if (asked && guess === a) { if (a === asked) { sound.chime(); talk.speak(`Yes! The prints are the same. It was the ${a.id}!`); asked = null; solved++; } else talk.speak(`The ${a.id} made the front ones. Are they the same? Try another!`); } else if (!asked) talk.speak(a.line); } guess = null; }
        } else { a.t += dt / 0.75; const e = S(a.t, 0, 1); a.g.position.lerpVectors(a.from, a.to, e); a.g.position.y += Math.sin(Math.min(1, a.t) * Math.PI) * 0.4; a.yaw = -0.55 * (a.mode === 'out' ? 1 - e : e); if (a.t >= 1) { a.mode = a.mode === 'out' ? 'walk' : 'home'; if (active) sound.click(); } }
        a.g.rotation.y = a.yaw; a.body.position.y = bob; a.body.rotation.z = tilt;
        const moving = a.mode === 'walk'; for (const q of a.legs) {
          const [hx, hz, ph, kind] = q.l; let fx = hx, fy = 0, pitch = 0;
          if (moving) {
            const c = a.u - ph, n = Math.floor(c), f = c - n, bx = a.u * a.step, on = f < a.stay, here = footX(a, n, q.l); // on the ground the foot stays put; then it swings to its next place
            if (n !== q.n) { q.n = n; if (on) { press(kind, here - EDGE, a.lane + hz, Math.sign(hz), a.deep); if (active) a.deep > 0.9 ? sound.thud() : sound.roll(); } }
            if (on) fx = here - bx; else { const e = S(f, a.stay, 1); fx = here + a.step * e - bx; fy = Math.sin(((f - a.stay) / (1 - a.stay)) * Math.PI) * (a.hop ? 0.11 : a.hip * 0.26); pitch = -Math.sin(((f - a.stay) / (1 - a.stay)) * TAU) * 0.5; }
            fx = THREE.MathUtils.clamp(fx, hx - a.step * 0.62, hx + a.step * 0.62);
          } else 
          hip.set(hx, a.hip + bob + tilt * hx, hz * 0.9); foot.set(fx, fy + a.foot, hz); way.copy(hip).sub(foot); const len = way.length(), L = a.hip * 0.49, bow = Math.sqrt(Math.max(0, L * L - (len * len) / 4)) * q.bend; knee.addVectors(hip, foot).multiplyScalar(0.5); knee.x += (way.y / len) * bow; knee.y -= (way.x / len) * bow; place(q.leg, knee, hip); place(q.shin, foot, knee); q.foot.position.set(fx, fy, hz); q.foot.rotation.z = pitch;
        }
      }
      if (wetNow) { tex.needsUpdate = bump.needsUpdate = true; wetNow = false; }
    },
  };
}
