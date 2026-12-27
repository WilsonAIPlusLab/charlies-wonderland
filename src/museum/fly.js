import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bakeAll, box, bumps, matte, mesh, metal, narrator, table, touchBox, wood } from './things.js';

// Four ways a seed leaves home. Each one falls through moving air with its own real drag: hairs hold a dandelion seed back so
// much that it goes where the air goes, a maple key falls fast until it spins, a burr waits for fur, a coconut floats on the waves.
// Where they land is not decided anywhere; how well they grow there depends on the light that the big plants leave them.
const TOP = 0.42, G = TOP + 0.13, SEA = G - 0.045, GRAV = 2.4, S = THREE.MathUtils.smoothstep, V = (x, y, z) => new THREE.Vector3(x, y, z), telling = () => document.body.classList.contains('telling');
const X1 = 1.75, ZB = -0.78, ZF = 0.5; // the piece of land
let seed = 21; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const shore = (x) => 0.17 + 0.02 * Math.sin(x * 3.1) + 0.42 * S(x, 1.15, 1.62);
const land = (x, z) => { const u = shore(x) - z; return G + 0.012 * bumps(x * 4, 2, z * 4, 2) * S(u, 0, 0.2) + 0.03 * S(u, 0.1, 0.7) + (u < 0.1 ? -0.045 * (1 - S(u, -0.02, 0.1)) + Math.max(-0.06, Math.min(0, u) * 0.6) : 0); };
const KINDS = ['dandelion', 'maple', 'burr', 'coconut'];
const HOME = { dandelion: [-0.02, 0.02], maple: [-0.8, -0.48], burr: [-0.44, 0.03], coconut: [-1.55, 0.02] };
const WIDE = { dandelion: 0.17, maple: 0.52, burr: 0.21, coconut: 0.2 }; // how far each big plant shades the ground
const FALL = { dandelion: 0.11, maple: 0.34, burr: 4, coconut: 9 }; // steady falling speeds; dandelion to maple is 1 to 3, as measured on real ones

/* shapes with their colors painted on, joined into one */
const paint = (g, col) => { const o = g.index ? g.toNonIndexed() : g, n = o.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(), p = o.attributes.position; for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal') o.deleteAttribute(k); if (typeof col === 'string') c.set(col); for (let i = 0; i < n; i++) { if (typeof col !== 'string') col(c, p.getX(i), p.getY(i), p.getZ(i)); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } o.setAttribute('color', new THREE.BufferAttribute(a, 3)); return o; };
const join = (list) => mergeGeometries(list);
const painted = (rough = 0.8, kind = 'leaf', two = true) => { const m = matte('#ffffff', Math.max(0.55, rough), kind); m.vertexColors = true; if (two) m.side = THREE.DoubleSide; return m; };
const sheet = (N, M, at) => { const p = [], idx = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { p.push(...at(i / N, (j / M) * 2 - 1)); if (i < N && j < M) { const a = i * (M + 1) + j; idx.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
const tube = (pts, r0, r1, n = 14, m = 8, ring = 0) => { const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), g = new THREE.TubeGeometry(curve, n, 1, m), a = g.attributes.position, c = V(0, 0, 0); for (let i = 0; i <= n; i++) { curve.getPointAt(i / n, c); const r = (r0 + (r1 - r0) * (i / n)) * (1 + ring * (i % 3 === 0 ? 1 : 0)); for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j; a.setXYZ(k, c.x + (a.getX(k) - c.x) * r, c.y + (a.getY(k) - c.y) * r, c.z + (a.getZ(k) - c.z) * r); } } g.computeVertexNormals(); return g; };
const loft = (list, m = 18) => { const c = [0, 1, 2, 3].map((k) => new THREE.CatmullRomCurve3(list.map((p, i) => V(i, p[k], 0)))), n = list.length * 5, p = [], idx = []; for (let i = 0; i <= n; i++) { const [x, y, h, w] = c.map((q) => q.getPoint(i / n).y); for (let j = 0; j < m; j++) { const a = (j / m) * Math.PI * 2; p.push(x, y + Math.max(0.0004, h) * Math.cos(a), Math.max(0.0004, w) * Math.sin(a)); if (i < n) { const u = i * m + j, v = i * m + ((j + 1) % m); idx.push(u, u + m, v, v, u + m, v + m); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
const ball = (r, col, x, y, z, a = 1, b = 1, c = 1, n = 14) => paint(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(a, b, c).translate(x, y, z), col);

const thin = (l) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.0008, 0, 0, 0.0008, 0, 0, 0, l, 0, 0, 0, -0.0008, 0, 0, 0.0008, 0, l, 0], 3)); g.computeVertexNormals(); return g; }; // one hair, seen from any side
/* the four seeds; each hangs from its own middle, about 0.12 long */
function dandelionSeed(hairs, fine) { // a ribbed brown fruit, a thin stalk, and a wheel of white hairs
  const list = [paint(!fine ? new THREE.LatheGeometry([[0, 0], [0.0042, 0.016], [0.0032, 0.025], [0, 0.03]].map(([x, y]) => new THREE.Vector2(x, y)), 5) : loft([[0, 0, 0.0002, 0.0002], [0.006, 0, 0.0034, 0.0026], [0.018, 0, 0.0046, 0.0034], [0.026, 0, 0.003, 0.0024], [0.03, 0, 0.0008, 0.0008]], 12).rotateZ(Math.PI / 2), '#8a6238'), paint(new THREE.CylinderGeometry(0.0007, 0.0009, 0.05, fine ? 8 : 3, 1).translate(0, 0.054, 0), '#e9e2cf')];
  for (let i = 0; i < hairs; i++) { const a = i * 2.39996, up = 0.12 + 0.45 * ((i * 0.618) % 1), len = 0.04 * (0.92 + 0.12 * ((i * 0.37) % 1)); list.push(paint((fine ? new THREE.CylinderGeometry(0.00025, 0.0005, len, 4, 1).translate(0, len / 2, 0) : thin(len)).rotateZ(-(Math.PI / 2 - up)).rotateY(a).translate(0, 0.079, 0), '#ffffff')); }
  return join(list).translate(0, -0.05, 0);
}
function mapleKey() { // the nut at the middle, one papery wing along +X with a stiff front edge
  const wing = sheet(16, 6, (u, v) => { const front = 0.012 + 0.006 * Math.sin(u * 2.4), back = 0.008 + 0.03 * Math.sin(Math.PI * Math.min(1, u * 0.78 + 0.1)) ** 1.2, round = Math.sqrt(Math.max(0, 1 - S(u, 0.72, 1) ** 2)); return [0.012 + u * 0.115 - 0.004 * v * v, 0.0025 * Math.sin(u * 9 + v * 5) * Math.abs(v) + 0.004 * u, v < 0 ? v * front * round - 0.003 : v * back * round - 0.003]; });
  return join([paint(wing, (c, x, y, z) => { const vein = Math.abs((((x * 95 - z * 130) % 1) + 1) % 1 - 0.5) > 0.4 ? 0.8 : 1; c.set('#d9a860').lerp(new THREE.Color('#b9803e'), z < -0.008 ? 0.75 : S(0.05 - x, 0, 0.04) * 0.5).multiplyScalar(vein); }), paint(tube([[0.004, 0.001, -0.007], [0.05, 0.003, -0.017], [0.1, 0.006, -0.017], [0.122, 0.006, -0.006]], 0.0028, 0.0007, 10, 5), '#8f5f2e'), ball(0.0125, '#8c6a38', 0, 0.001, 0, 1.15, 0.72, 0.95)]);
}
function burr(hooks) { // a ball of bracts, every one ending in a hook, with a purple tuft on top
  const list = [ball(0.021, (c, x, y) => c.set('#7d7a3e').lerp(new THREE.Color('#8b5a34'), S(y, -0.02, 0.02)), 0, 0, 0, 1, 1, 1, 14)], q = new THREE.Quaternion(), up = V(0, 1, 0);
  const hook = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, 0.013, 0), V(0.0012, 0.0175, 0), V(0.0045, 0.0165, 0)]), 5, 0.00075, 3);
  for (let i = 0; i < hooks; i++) { const h = 1 - (2 * (i + 0.5)) / hooks, w = Math.sqrt(1 - h * h), g = i * 2.39996, d = V(w * Math.cos(g), h, w * Math.sin(g)); list.push(paint(hook.clone().rotateY(i * 1.9).applyQuaternion(q.setFromUnitVectors(up, d)).translate(d.x * 0.0195, d.y * 0.0195, d.z * 0.0195), i % 3 ? '#a58a4c' : '#8f6b3c')); }
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.007 * Math.sqrt(i / 16); list.push(paint(new THREE.CylinderGeometry(0.0006, 0.0012, 0.014, 4).translate(0, 0.027, 0).rotateZ(-r * 25).rotateY(a), '#b04bb0')); }
  return join(list);
}
function coconutFruit(color, dark) { // the whole fruit in its husk: three soft ridges, a cap at the stalk
  const g = new THREE.SphereGeometry(0.05, 30, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.075 * Math.cos(a * 3) * (1 - Math.abs(y / 0.05)) + 0.02 * Math.cos(a * 3); p.setXYZ(i, x * k, y * (y < 0 ? 1.35 : 1.18), z * k); } g.computeVertexNormals();
  return join([paint(g, (c, x, y, z) => c.set(color).lerp(new THREE.Color(dark), Math.min(1, Math.max(0, 0.45 + bumps(Math.atan2(z, x) * 9, y * 22, 3, 2) * 0.7 - y * 6)))), paint(new THREE.CylinderGeometry(0.012, 0.022, 0.012, 9).translate(0, 0.058, 0), '#6d5a34'), paint(new THREE.CylinderGeometry(0.005, 0.006, 0.016, 7).translate(0, 0.068, 0), '#8a7a48')]);
}

/* leaves */
const toothed = (len, w, col) => paint(sheet(18, 4, (u, v) => { const tooth = 0.45 + 0.55 * Math.abs((((u * 5.2) % 1) + 1) % 1 - 0.15), half = w * (0.12 + 0.88 * u ** 0.8) * (u > 0.86 ? Math.sqrt(Math.max(0, (1 - u) / 0.14)) : tooth); return [u * len, len * (0.34 * u - 0.36 * u * u) + Math.abs(v) * 0.006, v * half]; }), (c, x, y, z) => c.set(Math.abs(z) < w * 0.16 ? '#a9c26a' : col)); // a dandelion's: lion's teeth
const broad = (len, w, col) => paint(sheet(14, 6, (u, v) => { const half = w * Math.sin(Math.PI * Math.min(1, 0.09 + u * 0.93)) ** 0.62 * (1 + 0.05 * Math.sin(u * 23)); return [u * len, len * (0.75 * u - 0.72 * u * u) + v * v * 0.022 + 0.006 * Math.sin(u * 19) * v * v, v * half]; }), (c, x, y, z) => { const s = Math.abs((((x / len) * 6 - (Math.abs(z) / w) * 1.6) % 1 + 1) % 1 - 0.5); c.set(col); if (Math.abs(z) < w * 0.09 || s < 0.07) c.lerp(new THREE.Color('#c3cf8c'), 0.6); });
const mapleLeaf = (r, few) => { const pts = few ? [[0, -0.42], [0.52, -0.4], [0.46, -0.18], [0.98, 0.04], [0.4, 0.3], [0.34, 0.7], [0, 1.05]] : [[0, -0.42], [0.16, -0.3], [0.52, -0.42], [0.5, -0.2], [0.98, 0.02], [0.72, 0.14], [0.78, 0.44], [0.4, 0.3], [0.28, 0.42], [0.33, 0.72], [0.14, 0.7], [0, 1.05]], all = [...pts, ...pts.slice(1, -1).reverse().map(([x, y]) => [-x, y])], p = []; for (let i = 0; i < all.length; i++) { const a = all[i], b = all[(i + 1) % all.length]; p.push(0, 0, 0.02, b[0], b[1], -0.12 * Math.abs(b[0]), a[0], a[1], -0.12 * Math.abs(a[0])); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.map((v) => v * r), 3)); g.computeVertexNormals(); return g; };
const frond = (len, drop, n, w, col) => { // a feather of leaflets on an arching rib
  const list = [], rib = (u) => [u * len * (1 - 0.18 * u * u * drop), len * (0.42 * u - drop * u * u), 0], p = []; list.push(paint(tube([0, 0.33, 0.66, 1].map(rib), len * 0.016, len * 0.003, 9, 5), '#9aa04a'));
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const u = 0.13 + (0.87 * (i + 0.5)) / n, [x, y] = rib(u), l = w * Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.8)) ** 0.7, q = len * 0.021; p.push(x - q, y, 0, x + q, y, 0, x + l * 0.42, y + l * 0.02, s * l * 0.6, x + q, y, 0, x + l * 0.72, y - l * 0.3, s * l, x + l * 0.42, y + l * 0.02, s * l * 0.6, x - q, y, 0, x + l * 0.42, y + l * 0.02, s * l * 0.6, x + l * 0.72, y - l * 0.3, s * l); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); list.push(paint(g, (c, x) => c.set(col).lerp(new THREE.Color('#a9bd4e'), (x / len) * 0.4))); return join(list);
};
const flower = (r, n) => join(Array.from({ length: n }, (_, i) => { const k = i / n, l = r * (0.35 + 0.65 * Math.sqrt(k)); return paint(new THREE.BoxGeometry(l, r * 0.03, r * 0.11).translate(l / 2, 0, 0).rotateZ(1.25 - 1.2 * k).rotateY(i * 2.39996), k < 0.3 ? '#f2a90f' : '#ffd02a'); }));

/* a red fox, nose to +X, standing on y = 0 */
function makeFox() {
  const root = new THREE.Group(), all = new THREE.Group(), red = '#c9622a', white = '#f6eee2', dark = '#2c2322', fur = painted(0.95, 'fur', false); root.add(all);
  const belly = (top) => (c, x, y, z) => c.set(red).lerp(new THREE.Color(white), S(top - y, 0, 0.02));
  all.add(mesh(join([paint(loft([[-0.135, 0.15, 0.012, 0.012], [-0.12, 0.153, 0.036, 0.034], [-0.07, 0.152, 0.043, 0.038], [0, 0.148, 0.036, 0.033], [0.06, 0.15, 0.045, 0.036], [0.1, 0.163, 0.04, 0.031], [0.13, 0.19, 0.029, 0.024], [0.15, 0.21, 0.02, 0.019]]), belly(0.124)), ball(0.021, white, 0.128, 0.16, 0, 0.75, 1.3, 0.8)]), fur));
  const head = new THREE.Group(); head.position.set(0.148, 0.217, 0); const face = [paint(loft([[-0.032, 0, 0.012, 0.014], [-0.012, 0.004, 0.031, 0.033], [0.014, 0.001, 0.028, 0.032], [0.036, -0.007, 0.0165, 0.018], [0.062, -0.012, 0.0095, 0.0105], [0.075, -0.012, 0.002, 0.003]]), (c, x, y, z) => c.set(red).lerp(new THREE.Color(white), S(-0.006 - y + Math.abs(z) * 0.25, 0, 0.008))), ball(0.006, dark, 0.074, -0.009, 0, 0.9, 0.8, 1.1, 10)];
  for (const s of [-1, 1]) { const ear = (r, col, o) => paint(new THREE.ConeGeometry(r, r * 2.5, 14).scale(0.5, 1, 1).rotateX(s * 0.2).translate(-0.012 + o, 0.045, s * 0.0215), col); face.push(ear(0.0145, (c, x, y) => c.set(red).lerp(new THREE.Color(dark), S(y, 0.045, 0.058)), 0), ear(0.0095, white, 0.0045), ball(0.0046, '#14100d', 0.026, 0.0085, s * 0.0215, 1, 1, 0.7, 10), ball(0.0012, '#ffffff', 0.0288, 0.0105, s * 0.0238, 1, 1, 1, 6)); } head.add(mesh(join(face), fur)); all.add(head);
  const tail = new THREE.Group(); tail.position.set(-0.128, 0.158, 0); tail.add(mesh(paint(loft([[0.01, 0, 0.012, 0.012], [-0.03, -0.012, 0.02, 0.02], [-0.085, -0.035, 0.032, 0.031], [-0.135, -0.052, 0.027, 0.026], [-0.172, -0.06, 0.003, 0.003]]), (c, x) => c.set(red).lerp(new THREE.Color(white), S(-x, 0.128, 0.14))), fur)); all.add(tail);
  const legs = [[-0.098, 1], [-0.098, -1], [0.088, 1], [0.088, -1]].map(([x, s], i) => { const g = new THREE.Group(), hind = i < 2; g.position.set(x, 0.142, s * 0.021); g.add(mesh(join([paint(loft(hind ? [[0, 0, 0.026, 0.017], [-0.035, 0.002, 0.02, 0.013], [-0.07, -0.014, 0.0085, 0.008], [-0.115, -0.008, 0.007, 0.007], [-0.137, -0.006, 0.007, 0.007]] : [[0, 0, 0.018, 0.013], [-0.045, 0, 0.0115, 0.01], [-0.09, 0.001, 0.0075, 0.0075], [-0.137, 0.001, 0.007, 0.007]], 10).rotateZ(Math.PI / 2), (c, x2, y) => c.set(red).lerp(new THREE.Color(dark), S(-y, 0.055, 0.075))), ball(0.0095, dark, hind ? 0.012 : 0.006, -0.136, 0, 1.35, 0.62, 0.95, 10)]), fur)); all.add(g); return g; });
  return { root, all, head, tail, legs };
}

export function createFly({ sound, say, spray }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.72, 1.86, TOP, 0.04));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), a = V(0, 0, 0), b = V(0, 0, 0), sv = V(0, 0, 0), tag = V(0, 0, 0), wind = V(0, 0, 0), c = new THREE.Color(), UP = V(0, 1, 0), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const inst = (geo, mat, n, to = root) => { const o = new THREE.InstancedMesh(geo, mat, n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; for (let i = 0; i < n; i++) o.setMatrixAt(i, ZERO); to.add(o); return o; };

  /* a piece of land: meadow, beach, sea */
  { const NX = 130, NZ = 48, g = new THREE.PlaneGeometry(2 * X1, ZF - ZB, NX, NZ).rotateX(-Math.PI / 2).translate(0, 0, (ZF + ZB) / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, land(p.getX(i), p.getZ(i))); g.computeVertexNormals();
    const col = (k, x, y, z) => { const u = shore(x) - z + 0.03 * bumps(x * 7, 1, z * 7, 2); k.set('#e9cf98').lerp(c.set('#5f9a40'), S(u, 0.1, 0.17)); k.multiplyScalar(0.92 + 0.16 * bumps(x * 9, 5, z * 9, 2)); if (u < 0.03) k.lerp(c.set('#b99a63'), 0.5); if (Math.hypot((x - HOME.maple[0]) / 0.5, (z - HOME.maple[1]) / 0.36) < 1) k.lerp(c.set('#5d5a30'), 0.35); };
    const parts = [paint(g, col)], wall = (x0, z0, x1, z1) => { const pos = [], n = 80; for (let i = 0; i < n; i++) { const [xa, za, xb, zb] = [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n, z0 + ((z1 - z0) * (i + 1)) / n], ya = land(xa, za), yb = land(xb, zb); pos.push(xa, TOP, za, xb, TOP, zb, xb, yb, zb, xa, TOP, za, xb, yb, zb, xa, ya, za); } const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); w.computeVertexNormals(); return paint(w, (k, x, y) => k.set('#7a5636').lerp(c.set('#a98755'), S(y, TOP + 0.02, TOP + 0.12))); };
    parts.push(wall(-X1, ZF, X1, ZF), wall(X1, ZF, X1, ZB), wall(-X1, ZB, -X1, ZF)); root.add(mesh(join(parts), painted(0.97, 'soil'))); }
  const WX = 100, WZ = 12, wg = new THREE.PlaneGeometry(2 * X1, 1, WX, WZ).rotateX(-Math.PI / 2), wp = wg.attributes.position, wy = new Float32Array(wp.count * 2); for (let i = 0; i < wp.count; i++) { const x = wp.getX(i), t = wp.getZ(i) + 0.5, z0 = shore(x) - 0.05; wy[i * 2] = x; wy[i * 2 + 1] = Math.min(ZF, z0) + (ZF - Math.min(ZF, z0)) * t; wp.setZ(i, wy[i * 2 + 1]); }
  const seaM = new THREE.MeshPhysicalMaterial({ color: '#0a84b8', roughness: 0.16, clearcoat: 0.35, clearcoatRoughness: 0.08, transparent: true, opacity: 0.8, envMapIntensity: 0.6 }), sea = new THREE.Mesh(wg, seaM); sea.receiveShadow = true; root.add(sea);
  const fg = new THREE.PlaneGeometry(2 * X1, 1, WX, 1), fp = fg.attributes.position, front = new THREE.Mesh(fg, seaM); front.position.z = ZF + 0.001; root.add(front);
  let now = 0, gust = 0, blow = 0, gustLeft = 0;
  const wave = (x, z) => SEA + (0.006 + 0.008 * gust) * (Math.sin(x * 9 - now * 1.9 + z * 3) + 0.6 * Math.sin(x * 15 - now * 2.7 - z * 9));
  function moveSea() { for (let i = 0; i < wp.count; i++) wp.setY(i, wave(wy[i * 2], wy[i * 2 + 1])); wp.needsUpdate = true; wg.computeVertexNormals(); for (let i = 0; i <= WX; i++) { const x = fp.getX(i), y = land(x, ZF), h = wave(x, ZF); fp.setY(i, Math.max(y, h)); fp.setY(i + WX + 1, Math.min(y, h)); } fp.needsUpdate = true; }

  /* moving air: faster higher up, with eddies that lift and drop. It is the only thing that carries the light seeds */
  function air(p, o) { const h = Math.min(1.25, 0.5 + 0.7 * Math.max(0, p.y - G)), u = 0.05 + 0.03 * Math.sin(now * 0.7), g = gust; return o.set((u + 0.88 * g * (1 + 0.25 * Math.sin(now * 3.1 + p.x * 2))) * h, g * (0.035 + 0.19 * Math.sin(p.x * 3.3 - now * 2.3 + p.z * 5)) + 0.01 * Math.sin(now * 1.3 + p.x * 4), 0.02 * Math.sin(now * 0.9 + p.x * 3) + g * 0.08 * Math.sin(p.x * 2.1 + now * 1.7 + p.z * 4)); }

  /* maple tree */
  const maple = new THREE.Group(), [MX, MZ] = HOME.maple; maple.position.set(MX, land(MX, MZ), MZ); root.add(maple); const crown = new THREE.Group(); maple.add(crown);
  maple.add(mesh(join([tube([[0, -0.02, 0], [0.015, 0.25, 0], [-0.01, 0.55, 0], [0.01, 0.95, 0]], 0.06, 0.028, 18, 12), tube([[0, 0.5, 0], [0.13, 0.72, 0.05], [0.26, 0.84, 0.08]], 0.03, 0.01), tube([[0, 0.46, 0], [-0.14, 0.7, 0.03], [-0.26, 0.85, 0.06]], 0.03, 0.01), tube([[0, 0.6, 0], [0.03, 0.8, 0.12], [0.05, 0.92, 0.22]], 0.024, 0.009), ...[0.3, 1.5, 2.8, 4, 5.3].map((r) => tube([[0, 0.09, 0], [0.055 * Math.cos(r), 0.03, 0.055 * Math.sin(r)], [0.13 * Math.cos(r), -0.012, 0.13 * Math.sin(r)]], 0.03, 0.007, 7, 7))].map((g) => paint(g, '#75604e'))), painted(1, 'soil', false)));
  // the crown is leaves all the way in: a big outer coat in the light, a darker coat behind it, and only then a dark heart
  const LOBES = [[0, 0.98, 0, 0.28], [0.25, 0.88, 0.05, 0.21], [-0.25, 0.89, 0.03, 0.21], [0.15, 1.11, -0.02, 0.2], [-0.16, 1.1, 0, 0.2], [0.03, 0.88, 0.17, 0.2], [0, 0.9, -0.16, 0.2], [0.01, 1.2, 0, 0.19]], inside = (p, me, k) => LOBES.some(([x, y, z, r], i) => i !== me && Math.hypot(p.x - x, p.y - y, p.z - z) < r * k);
  crown.add(mesh(join(LOBES.map(([x, y, z, r], n) => { const g = new THREE.IcosahedronGeometry(r * 0.72, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.35 * bumps(p.getX(i) * 14 + n, p.getY(i) * 14, p.getZ(i) * 14, 2); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return paint(g.translate(x, y, z), '#33451a'); })), painted(1, 'leaf', false)));
  const LN = 1500, leafM = matte('#ffffff', 0.85, 'leaf'); leafM.side = THREE.DoubleSide; const leaves = inst(mapleLeaf(0.044, true), leafM, LN, crown);
  for (let i = 0; i < LN; i++) { const n = i % 8, [x, y, z, r] = LOBES[n], deep = i % 3 === 0; let t = 0; do { a.set(rnd() - 0.5, rnd() - 0.45, rnd() - 0.38).normalize(); b.set(x, y, z).addScaledVector(a, r * (deep ? 0.78 + 0.1 * rnd() : 0.92 + 0.24 * rnd())); } while (inside(b, n, deep ? 0.7 : 0.86) && t++ < 12);
    q.setFromUnitVectors(sv.set(0, 0, 1), a); leaves.setMatrixAt(i, m4.compose(b, q.multiply(q2.setFromEuler(e.set(rnd() * 1.1 - 0.85, rnd() * 1.1 - 0.55, rnd() * 6.28))), sv.setScalar(deep ? 1.25 : 0.72 + 0.5 * rnd()))); const h = rnd(); c.setHSL(0.25 - 0.13 * h ** 4, 0.55, (deep ? 0.15 : 0.27 + 0.1 * rnd()) + 0.07 * S(b.y, 0.75, 1.3)); leaves.setColorAt(i, c); }
  const PAIRS = []; for (let i = 0; PAIRS.length < 15 && i < 900; i++) { const n = i % 8, [x, y, z, r] = LOBES[n]; a.set(rnd() - 0.5, rnd() - 0.6, 0.12 + 0.5 * rnd()).normalize(); b.set(x, y, z).addScaledVector(a, r * 1.17); if (!inside(b, n, 1.12) && PAIRS.every((o) => o.distanceTo(b) > 0.13)) PAIRS.push(b.clone()); }

  /* coconut palm, leaning out over the water */
  const [PX, PZ] = HOME.coconut, PTOP = V(PX + 0.3, land(PX, PZ) + 0.86, 0.26), palm = new THREE.Group(); palm.position.copy(PTOP); root.add(palm);
  root.add(mesh(paint(tube([[PX, land(PX, PZ) - 0.02, PZ], [PX + 0.04, land(PX, PZ) + 0.22, PZ + 0.04], [PX + 0.14, land(PX, PZ) + 0.52, PZ + 0.12], [PTOP.x, PTOP.y, PTOP.z]], 0.044, 0.023, 54, 12, 0.09), (k, x, y) => k.set('#a08a6c').multiplyScalar(0.86 + 0.2 * bumps(x * 20, y * 60, 2, 2))), painted(0.95, 'soil', false)));
  const fr = []; for (let i = 0; i < 12; i++) fr.push(frond(0.4 + 0.05 * (i % 3), 0.62 + 0.28 * ((i * 0.618) % 1), 15, 0.12, i % 2 ? '#4f8f3a' : '#5d9c3f').rotateZ(0.32 - 0.12 * (i % 3)).rotateY(i * 2.39996)); palm.add(mesh(join([...fr, ball(0.034, '#8a7a4a', 0, -0.004, 0)]), painted(0.75)));
  const NUTS = [V(0.05, -0.055, 0.04), V(-0.045, -0.06, 0.045), V(0.01, -0.07, -0.055), V(0.065, -0.05, -0.03)];

  /* burdock */
  const [BX, BZ] = HOME.burr, BY = land(BX, BZ), dock = new THREE.Group(); dock.position.set(BX, BY, BZ); root.add(dock);
  const BUR = [[0, 0.44, 0], [0.07, 0.39, -0.03], [-0.075, 0.375, 0.02], [0.1, 0.29, -0.09], [-0.105, 0.27, -0.07], [0.055, 0.25, -0.115], [-0.045, 0.31, -0.1], [0.115, 0.24, 0.03], [-0.02, 0.215, -0.125]], stem = (y) => [0.006 * Math.sin(y * 9), y, 0];
  dock.add(mesh(join([tube([[0, -0.01, 0], [0.005, 0.15, 0], [-0.004, 0.3, 0], [0, 0.425, 0]], 0.0095, 0.0045, 12, 7), ...BUR.slice(1).map(([x, y, z]) => tube([stem(y - 0.13), [x * 0.6, y - 0.07, z * 0.6], [x, y - 0.018, z]], 0.0045, 0.0028, 7, 5))].map((g) => paint(g, '#8a6a4e')).concat([0, 1.1, 2.3, 3.4, 4.4, 5.4].map((r, i) => broad(0.17 + 0.03 * (i % 2), 0.06, i % 2 ? '#6b9a45' : '#5d8c3c').rotateY(r).translate(0.01 * Math.cos(r), 0.012, -0.01 * Math.sin(r))), [0.7, 3.9].map((r) => broad(0.1, 0.034, '#73a24b').rotateY(r).translate(0, 0.14, 0)))), painted(0.85)));

  /* dandelion: a clock ready to blow and a flower */
  const [DX, DZ] = HOME.dandelion, DY = land(DX, DZ), CY = 0.36, dand = new THREE.Group(), clock = new THREE.Group(); dand.position.set(DX, DY, DZ); root.add(dand); clock.position.set(0.012, CY, 0); dand.add(clock);
  const rosette = Array.from({ length: 11 }, (_, i) => toothed(0.15 + 0.03 * ((i * 0.618) % 1), 0.026, i % 2 ? '#4e8a34' : '#5c9a3e').rotateY(i * 2.39996).translate(0, 0.012, 0));
  dand.add(mesh(join([...rosette, ...[paint(tube([[0, 0, 0], [0.012, 0.16, 0], [0.012, CY - 0.012, 0]], 0.0068, 0.0055, 12, 8), '#b9c48a'), paint(tube([[0, 0, 0.01], [-0.045, 0.1, 0.03], [-0.06, 0.2, 0.04]], 0.0062, 0.005, 10, 8), '#b0bf80'), ball(0.013, '#7f9a4a', -0.06, 0.203, 0.04, 1.1, 0.9, 1.1)], flower(0.042, 80).translate(-0.06, 0.21, 0.04), ...[0, 1, 2, 3, 4, 5, 6].map((i) => paint(new THREE.ConeGeometry(0.0035, 0.03, 4).translate(0, -0.014, 0).rotateZ(0.7).rotateY(i * 0.9).translate(0.012, CY - 0.004, 0), '#7f9a4a'))]), painted(0.75)));
  clock.add(mesh(ball(0.0105, '#d9cfae', 0, 0, 0), painted(0.9, 'paint', false)));
  const CN = 96, dirs = Array.from({ length: CN }, (_, i) => { const h = 1 - (1.86 * (i + 0.5)) / CN, w = Math.sqrt(1 - h * h), g = i * 2.39996; return V(w * Math.cos(g), h, w * Math.sin(g)); }), seedGeo = dandelionSeed(26, false), white = painted(0.9, 'paint'); white.emissive.set('#ffffff'); white.emissiveIntensity = 0.12;
  const onClock = inst(seedGeo, white, CN, clock); let left = [];
  const setClock = (i, k) => { onClock.setMatrixAt(i, k ? m4.compose(a.copy(dirs[i]).multiplyScalar(0.01 + 0.05 * 0.88), q.setFromUnitVectors(UP, dirs[i]), sv.setScalar(0.88)) : ZERO); onClock.instanceMatrix.needsUpdate = true; };

  /* tufts of grass that bend with the same wind */
  const GN = 250, tuft = join([[-0.42, 0, 1], [-0.12, 1.5, 1.25], [0.2, 2.7, 0.9], [0.5, 4, 1.05], [0.1, 5.2, 1.3]].map(([r, y, h]) => paint(new THREE.ConeGeometry(0.0045, 0.06 * h, 4, 1).translate(0, 0.03 * h, 0).rotateZ(r).rotateY(y), (k, x, yy) => k.set('#5a8f3a').lerp(c.set('#94bb58'), yy / 0.07)))), grass = inst(tuft, painted(0.9), GN), blades = [];
  while (blades.length < GN) { const x = (rnd() - 0.5) * 3.44, z = ZB + 0.03 + rnd() * 0.95; if (shore(x) - z < 0.16 || Object.values(HOME).some(([u, v], i) => Math.hypot(x - u, z - v) < [0.12, 0.13, 0.13, 0.08][i])) continue; blades.push({ x, z, y: land(x, z) - 0.003, r: rnd() * 6.28, s: 0.55 + 0.7 * rnd() }); }

  /* the seeds on show, each on its own brass pin: tap one to choose it */
  const SX = [-1.2, -0.4, 0.4, 1.2], SZ = 0.74, SY = TOP + 0.17, brass = metal('#d8b058', 0.25), oak = wood('#c08a52'), show = [], hits = [], rings = []; const stand = new THREE.Group();
  SX.forEach((x) => stand.add(mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.028, 44), oak, x, TOP + 0.014, SZ), mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.1, 10), brass, x, TOP + 0.075, SZ))); root.add(bakeAll(stand));
  const keyGeo = mapleKey(), keyM = painted(0.7), burrGeo = burr(52), burrM = painted(0.85, 'soil'), nutGeo = coconutFruit('#9b7a3f', '#6b4a28'), nutM = painted(0.8, 'wood', false), greenNut = coconutFruit('#7f9a3c', '#a58f3e');
  [[dandelionSeed(90, true).rotateZ(0.2), white, 1.75], [keyGeo.clone().translate(-0.045, 0, 0).rotateX(-1.1).rotateZ(0.35), keyM, 1.7], [burr(120), burrM, 1.9], [nutGeo.clone().rotateZ(0.5), nutM, 1.05]].forEach(([g, m, s], i) => { const o = mesh(g, m, SX[i], SY, SZ); o.scale.setScalar(s); root.add(o); show.push(o); hits.push(touchBox(0.56, 0.36, 0.34, SX[i], TOP + 0.15, SZ)); const r = mesh(new THREE.TorusGeometry(0.128, 0.0085, 10, 60).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffb52e', emissive: '#ff9d12', emissiveIntensity: 0.5, roughness: 0.4 }), SX[i], TOP + 0.01, SZ); r.castShadow = false; rings.push(r); root.add(r); }); root.add(...hits);
  show[0].position.y += 0.03;

  /* what hangs on the plants, and what flies */
  const pairs = inst(keyGeo, keyM, PAIRS.length * 2, crown), burrsOn = inst(burrGeo, burrM, BUR.length, dock), nutsOn = inst(greenNut, nutM, NUTS.length, palm);
  const HUNG = 0.56; for (let i = 0; i < PAIRS.length * 2; i++) pairs.setColorAt(i, c.setRGB(1.5, 1.35, 0.95));
  const SIZE = { dandelion: 1.35, maple: 1.05, burr: 0.92, coconut: 0.9 }, POOL = { dandelion: 40, maple: 12, burr: 8, coconut: 5 }, fly = { dandelion: inst(seedGeo, white, 40), maple: inst(keyGeo, keyM, 12), burr: inst(burrGeo, burrM, 8), coconut: inst(nutGeo, nutM, 5) };
  const seeds = Object.fromEntries(KINDS.map((k) => [k, Array.from({ length: POOL[k] }, () => ({ kind: k, at: 'none', p: V(0, 0, 0), v: V(0, 0, 0), q: new THREE.Quaternion(), from: V(0, 0, 0), spin: 0, turn: 0, tilt: 0, t: 0, size: 1, on: V(0, 0, 0) }))])); const turnOf = { dandelion: 0, maple: 0, burr: 0, coconut: 0 }; let hung = [], nuts = [], stuck = [];

  /* seedlings */
  const sprig = (h, col) => paint(new THREE.CylinderGeometry(0.0028, 0.004, h, 6).translate(0, h / 2, 0), col), leafy = (r, y, turn, tilt, col) => paint(mapleLeaf(r).translate(0, r * 0.6, 0).rotateX(tilt).rotateY(turn).translate(0, y, 0), col);
  const YOUNG = {
    dandelion: join([...Array.from({ length: 7 }, (_, i) => toothed(0.085, 0.016, i % 2 ? '#5fa03c' : '#74b24a').rotateY(i * 2.39996).translate(0, 0.004, 0)), paint(tube([[0, 0, 0], [0.004, 0.06, 0.004], [0.002, 0.12, 0.006]], 0.0035, 0.003, 6, 5), '#b7c784'), flower(0.03, 34).translate(0.002, 0.121, 0.006)]),
    maple: join([sprig(0.2, '#8f7a44'), ...[0, Math.PI].map((r) => paint(new THREE.SphereGeometry(0.02, 10, 6).scale(1.25, 0.12, 0.42).translate(0.026, 0, 0).rotateZ(0.2).rotateY(r + 0.7).translate(0, 0.05, 0), '#8cbc52')), ...[[0.052, 0.1, 0.3], [0.052, 0.1, 3.44], [0.056, 0.15, 1.87], [0.056, 0.15, 5.01], [0.042, 0.196, 0.5], [0.042, 0.196, 3.64]].map(([r, y, t], i) => leafy(r, y, t, 1.05, i < 4 ? '#6fae3e' : '#a9bf45'))]),
    burr: join(Array.from({ length: 6 }, (_, i) => broad(0.1 + 0.015 * (i % 2), 0.036, i % 2 ? '#6ba545' : '#7db651').rotateZ(0.12).rotateY(i * 1.05).translate(0, 0.004, 0))),
    coconut: join([paint(tube([[0, 0, 0], [0.004, 0.045, 0], [0.006, 0.09, 0]], 0.0085, 0.005, 6, 7), '#a9b55e'), ...Array.from({ length: 6 }, (_, i) => frond(0.17, 0.5, 9, 0.05, '#6fae45').rotateZ(0.75).rotateY(i * 1.047).translate(0.006, 0.08, 0))]),
  };
  const PLOT = 16, young = Object.fromEntries(KINDS.map((k) => [k, inst(YOUNG[k], painted(0.75), PLOT)])), plots = Object.fromEntries(KINDS.map((k) => [k, []]));
  const light = (x, z) => { let l = 1; for (const k of KINDS) { const [u, v] = HOME[k], d = Math.hypot(x - u, (z - v) * (k === 'maple' ? 1.25 : 1)) / WIDE[k]; l *= 1 - (k === 'maple' ? 0.92 : 0.8) * (1 - S(d, 0.7, 1.15)); } return l; };

  const fox = makeFox(), REST = V(-1.33, 0, -0.42), fp0 = REST.clone(); let route = [], yaw = 0, gait = 0, scratch = 0, foxOn = false, stops = 0; root.add(fox.root);
  let kind = 'dandelion', count = {}, gusts = 0, freed = 0, wait = 0, far = {}, tale = false, tease = 0, pop = 0, drawn = false, quick = 1;

  const press = () => { talk.hurry(); wait = 0; };
  function hang() { left = dirs.map((_, i) => i); left.forEach((i) => setClock(i, true)); hung = PAIRS.map((_, i) => i); nuts = NUTS.map((_, i) => i); stuck = BUR.map((_, i) => i); drawHung(); }
  function drawHung() {
    PAIRS.forEach((p, i) => { for (const s of [0, 1]) pairs.setMatrixAt(i * 2 + s, hung.includes(i) ? m4.compose(a.set(p.x + (s ? 0.006 : -0.006), p.y, p.z), q.setFromEuler(e.set(1.35, 0, s ? -0.75 : Math.PI + 0.75, 'ZYX')), sv.setScalar(HUNG)) : ZERO); }); pairs.instanceMatrix.needsUpdate = true;
    BUR.forEach(([x, y, z], i) => burrsOn.setMatrixAt(i, stuck.includes(i) ? m4.compose(a.set(x, y, z), q.setFromEuler(e.set(0, i, 0.1)), sv.setScalar(0.92)) : ZERO)); burrsOn.instanceMatrix.needsUpdate = true;
    NUTS.forEach((p, i) => nutsOn.setMatrixAt(i, nuts.includes(i) ? m4.compose(p, q.setFromEuler(e.set(0, i, 0.15)), sv.setScalar(0.85)) : ZERO)); nutsOn.instanceMatrix.needsUpdate = true;
  }
  function launch(k, p) { const s = seeds[k][turnOf[k]++ % POOL[k]]; Object.assign(s, { at: 'air', spin: 0, turn: Math.random() * 6.28, tilt: Math.random() * 0.6, t: 0, size: 1, told: false }); s.p.copy(p); s.from.copy(p); s.v.set(0, 0, 0); s.q.identity(); freed++; return s; }
  function blowSeeds(n) { if (left.length < n) { left = dirs.map((_, i) => i); left.forEach((i) => setClock(i, true)); } left.sort((i, j) => dirs[j].x + dirs[j].y * 0.5 - dirs[i].x - dirs[i].y * 0.5 + (Math.random() - 0.5) * 0.9); for (let i = 0; i < n; i++) { const d = left.shift(); setClock(d, false); clock.localToWorld(b.copy(dirs[d]).multiplyScalar(0.055)).sub(root.position); const s = launch('dandelion', b); s.v.copy(dirs[d]).multiplyScalar(0.12); s.q.setFromUnitVectors(UP, dirs[d]); } }
  function dropKey(height) { if (!hung.length) hung = PAIRS.map((_, i) => i); let i = Math.floor(Math.random() * hung.length); if (height !== undefined) hung.forEach((h, n) => { if (Math.abs(PAIRS[h].y - height) < Math.abs(PAIRS[hung[i]].y - height)) i = n; }); const p = PAIRS[hung.splice(i, 1)[0]]; for (const s of [-1, 1]) { b.copy(p).add(maple.position); b.x += s * 0.012; b.z += 0.03; const o = launch('maple', b); o.v.set(s * 0.06, 0, 0.05); o.side = Math.random() < 0.5 ? 1 : -1; } drawHung(); }
  function dropNut() { if (!nuts.length) nuts = NUTS.map((_, i) => i); b.copy(NUTS[nuts.shift()]).add(PTOP); b.z = Math.max(b.z, 0.29); launch('coconut', b); drawHung(); }
  function callFox() { if (foxOn) return false; foxOn = true; stops = 0; if (stuck.length < 3) { stuck = BUR.map((_, i) => i); drawHung(); } const side = -0.155; route = [[-0.95, side, 0], [BX, side, 1], [0.35 + Math.random() * 0.4, -0.16 - Math.random() * 0.1, 2], [0.95 + Math.random() * 0.35, -0.2 - Math.random() * 0.12, 2], [1.42, -0.42, 0], [1.05, -0.63, 0], [-0.6, -0.68, 0], [-1.12, -0.66, 0], [REST.x - 0.02, -0.5, 0], [REST.x, REST.z, 3]]; return true; }
  const LINE = { dandelion: 'A dandelion seed. It has a parachute of fine hairs.', maple: 'A maple key. It has one thin wing.', burr: 'A burr. It is covered with tiny hooks.', coconut: 'A coconut. Its thick husk helps it float.' };
  const GOES = { dandelion: 'Little parachutes! They fall so slowly.', maple: 'Look! It spins like a helicopter.', burr: 'The burr holds on tight. Here comes a fox!', coconut: 'Plop! A coconut can float.' };
  function choose(k, quiet) { kind = k; pop = 1; if (!quiet) { press(); sound.pop(0.9 + KINDS.indexOf(k) * 0.15); talk.speak(LINE[k]); } }
  function go(height) {
    press(); count[kind] = (count[kind] ?? 0) + 1; if (kind === 'burr') { if (callFox()) { sound.pop(0.8); talk.speak(GOES.burr); } else talk.speak('The fox is still walking. Watch it go!'); return; }
    if (kind === 'dandelion') { blowSeeds(5); sound.brush(); } else if (kind === 'maple') { dropKey(height); sound.click(); } else { dropNut(); sound.click(); } talk.speak(GOES[kind]);
  }
  function puff(quiet, long = 3.6) { gustLeft = long; blow = 1; gusts++; sound.whoosh(1); if (!quiet) { press(); const up = KINDS.some((k) => seeds[k].some((s) => s.at === 'air')); talk.speak(up ? 'Whoosh! See where the wind takes them.' : 'Here comes the wind! Quick, press Let go!'); } }
  function reset(quiet) { for (const k of KINDS) { seeds[k].forEach((s) => (s.at = 'none')); plots[k] = []; for (let i = 0; i < PLOT; i++) young[k].setMatrixAt(i, ZERO); young[k].instanceMatrix.needsUpdate = true; turnOf[k] = 0; } kind = 'dandelion'; count = {}; far = {}; gusts = freed = wait = gust = blow = gustLeft = tease = scratch = 0; quick = 1; route = []; foxOn = false; fp0.copy(REST); yaw = 0; hang(); talk.reset(); drawn = false; if (!quiet) { press(); sound.pop(0.8); talk.speak('All the seeds are back. Which one goes farthest?'); } }

  /* a seed has come to rest: with soil and light it grows */
  function settle(s) {
    s.at = 'ground'; s.t = 0; const [u, v] = HOME[s.kind], d = Math.hypot(s.p.x - u, s.p.z - v), l = light(s.p.x, s.p.z); far[s.kind] = Math.max(far[s.kind] ?? 0, d); let l2 = l; for (const o of plots[s.kind]) if (Math.hypot(o.x - s.p.x, o.z - s.p.z) < 0.06) l2 *= 0.8;
    if (plots[s.kind].length >= PLOT) plots[s.kind].shift(); plots[s.kind].push({ x: s.p.x, z: s.p.z, y: s.kind === 'coconut' ? s.p.y + 0.03 : land(s.p.x, s.p.z), l: l2, d, r: Math.random() * 6.28, g: -0.35 - Math.random() * 0.15 }); if (telling()) return;
    if (l < 0.5) talk.remark('near' + s.kind, s.kind === 'maple' ? 'It fell under its own tree. It is dark there! Try some wind.' : 'It fell close to a big plant. It is crowded there! Try some wind.'); else if (d > 0.7) talk.remark('far' + s.kind, 'It landed far away! There is light, and room to grow.');
  }

  const tmp = V(0, 0, 0); function fallStep(s, dt) { // gravity against drag; drag grows with the square of the speed through the air
    const k0 = FALL[s.kind]; let vt = k0; if (s.kind === 'maple') { s.spin += (Math.min(1, Math.max(0, -s.v.y) / 0.42) - s.spin) * (1 - Math.exp(-3.2 * dt)); vt = 1.5 + (k0 - 1.5) * Math.min(1, s.spin * 1.12); } // until it spins, the wing hardly holds it back
    air(s.p, wind); tmp.subVectors(s.v, wind); const k = (GRAV * Math.max(0.02, tmp.length())) / (vt * vt); s.v.addScaledVector(wind, k * dt); s.v.y -= GRAV * dt; s.v.multiplyScalar(1 / (1 + k * dt)); s.p.addScaledVector(s.v, dt); s.t += dt;
    if (s.kind === 'dandelion') { q.setFromUnitVectors(UP, tmp.set(-s.v.x * 0.5 + 0.12 * Math.sin(now * 2.3 + s.turn), 1, 0.12 * Math.sin(now * 1.9 + s.turn * 2)).normalize()); s.q.slerp(q, 1 - Math.exp(-5 * dt)); }
    else if (s.kind === 'maple') { s.turn += (s.side ?? 1) * dt * 27 * s.spin; q.setFromEuler(e.set(0, s.turn, 0.3 + (1 - s.spin) * 0.9, 'YXZ')); s.q.copy(q); }
    else { s.turn += dt * 5; s.q.setFromEuler(e.set(s.turn * 0.7, s.turn * 0.4, 0.2)); }
  }
  function moveSeed(s, dt) {
    if (s.at === 'air') {
      fallStep(s, dt); const over = Math.abs(s.p.x) < X1 && s.p.z > ZB && s.p.z < ZF; if (!over) { s.size = Math.min(s.size, 1 - S(Math.abs(s.p.x), X1 + 0.1, X1 + 0.55)); if (s.p.x > X1 && !s.told) { s.told = true; far[s.kind] = 9; if (!telling()) talk.remark('gone', 'It flew right off the table! Where will it land?'); } if (s.p.z < ZB - 0.3 || s.p.z > ZF + 0.25) s.size -= dt * 2; if (s.size <= 0.02 || s.p.y < TOP) s.at = 'none'; return; }
      const wet = shore(s.p.x) - s.p.z < 0.01, floor = wet ? wave(s.p.x, s.p.z) : land(s.p.x, s.p.z), low = s.kind === 'dandelion' ? 0.05 * SIZE.dandelion - 0.008 : s.kind === 'maple' ? 0.008 : s.kind === 'burr' ? 0.026 : 0.045;
      if (s.p.y - low < floor) { s.p.y = floor + low; if (wet) { s.at = 'water'; s.t = 0; if (s.kind === 'coconut') { sound.plop(0.7); spray(a.copy(s.p).add(root.position), { n: 14, color: '#8fd0f5', up: 1.2, out: 0.5 }); } else s.v.set(0, 0, 0); } else settle(s); }
    } else if (s.at === 'water') {
      s.t += dt; const h = wave(s.p.x, s.p.z);
      if (s.kind !== 'coconut') { s.p.y = h + 0.012; s.p.x += 0.05 * dt; if (s.t > 2) { s.size -= dt * 0.8; if (!telling()) talk.remark('wet', 'That one fell into the sea. It cannot grow there.'); } if (s.size <= 0.02) s.at = 'none'; return; }
      const under = Math.max(0, Math.min(1, (h - (s.p.y - 0.05)) / 0.1)); s.v.y += (-GRAV + (GRAV * under) / 0.62) * dt; s.v.multiplyScalar(1 / (1 + 3.5 * under * dt)); // it floats because the husk is lighter than water
      const run = quick * (0.27 + 0.38 * gust + 0.05 * Math.sin(now * 1.9 - s.p.x * 9)); s.v.x += (run - s.v.x) * Math.min(1, 1.6 * dt); s.v.z += (0.05 * Math.sin(now * 0.6 + s.turn) - s.v.z) * Math.min(1, 1.2 * dt); s.p.addScaledVector(s.v, dt); s.p.z = Math.min(ZF - 0.055, s.p.z); s.turn += dt * 0.6; q.setFromEuler(e.set(1.2 + 0.12 * Math.sin(now * 1.7), s.turn, 0.14 * Math.sin(now * 2.1))); s.q.slerp(q, 1 - Math.exp(-3 * dt));
      const deep = s.p.z - shore(s.p.x); if (deep < 0.045) { if (s.p.x > 1.05) { s.p.y = land(s.p.x, s.p.z) + 0.043; settle(s); if (!telling()) { talk.hurry(); talk.remark('beach', 'The sea carried it to a new beach! Now it can grow.'); } } else { s.p.z = shore(s.p.x) + 0.045; s.v.z = Math.abs(s.v.z); } }
    } else if (s.at === 'fur') { a.copy(s.on); fox.all.localToWorld(a).sub(root.position); s.p.copy(a); }
    else if (s.at === 'ground' && s.kind !== 'coconut') { s.t += dt; if (s.t > 2.2) s.size = Math.max(0, s.size - dt * 0.7); if (s.size <= 0) s.at = 'none'; }
  }
  function moveFox(dt) {
    let go2 = 0; if (scratch > 0) { scratch -= dt; if (scratch < 0.55) { const s = seeds.burr.find((o) => o.at === 'fur'); if (s && !s.shook) { s.shook = true; if (Math.random() < 0.6 || stops > 1) { s.at = 'air'; s.t = 0; s.v.set(-0.12, 0.35, 0.3); sound.pop(0.7); if (!telling()) { talk.hurry(); talk.remark('scratch', 'The fox scratched, and the burr fell off. A new home!'); } } } } if (scratch <= 0) seeds.burr.forEach((o) => (o.shook = false)); }
    else if (route.length) {
      const [x, z, what] = route[0], dx = x - fp0.x, dz = z - fp0.z, d = Math.hypot(dx, dz); go2 = 1; const want = Math.atan2(-dz, dx), da = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)); yaw += da * (1 - Math.exp(-6 * dt)); const v = 0.46 * quick * (0.35 + 0.65 * Math.max(0, Math.cos(da))); fp0.x += (dx / Math.max(0.001, d)) * v * dt; fp0.z += (dz / Math.max(0.001, d)) * v * dt;
      if (what === 1 && Math.abs(dx) < 0.07 && !seeds.burr.some((o) => o.at === 'fur')) { const near = stuck.filter((i) => BUR[i][2] < -0.05 && BUR[i][1] < 0.33), n = Math.min(near.length || 1, 1 + Math.floor(Math.random() * 2)); for (let i = 0; i < n; i++) { const pick = near[i] ?? stuck[0]; stuck = stuck.filter((o) => o !== pick); const s = launch('burr', b.set(BX, BY + 0.25, BZ)); s.at = 'fur'; s.shook = false; s.on.set(0.035 - i * 0.095, 0.191 - i * 0.006, 0.03); s.q.setFromEuler(e.set(1.1, 0.4, i)); } drawHung(); sound.brush(); }
      if (d < 0.035 + v * dt) { route.shift(); if (what === 2 && seeds.burr.some((o) => o.at === 'fur')) { scratch = 1.5; stops++; } if (what === 3) foxOn = false; }
    } else { const da = Math.atan2(Math.sin(-yaw), Math.cos(-yaw)); yaw += da * (1 - Math.exp(-4 * dt)); }
    gait += dt * 13 * quick * go2; const w = go2 * 0.5, kick = scratch > 0.3 ? 1 : 0; fox.root.position.set(fp0.x, land(fp0.x, fp0.z) - 0.001, fp0.z); fox.root.rotation.y = yaw; fox.legs.forEach((l, i) => (l.rotation.z = w * Math.sin(gait + [0, Math.PI, Math.PI, 0][i]))); fox.legs[0].rotation.z += kick * (1.1 + 0.35 * Math.sin(now * 38)); fox.all.position.y = go2 * 0.003 * Math.sin(gait * 2); fox.all.rotation.x = kick * 0.07 * Math.sin(now * 24);
    fox.tail.rotation.set(0, 0.16 * Math.sin(now * 1.7) + 0.1 * go2 * Math.sin(gait), 0.1 + go2 * 0.2); fox.head.rotation.set(0, go2 ? 0 : 0.35 * Math.sin(now * 0.5) - 0.2, -0.05 + 0.04 * Math.sin(now * 0.8) + kick * 0.25);
  }
  function draw() {
    for (const k of KINDS) { let n = 0; for (const s of seeds[k]) if (s.at !== 'none' && s.size > 0) fly[k].setMatrixAt(n++, m4.compose(s.p, s.q, sv.setScalar(k === 'maple' && s.t < 0.6 && s.at === 'air' ? HUNG + (SIZE.maple - HUNG) * S(s.t, 0, 0.6) : SIZE[k] * s.size))); fly[k].count = n; fly[k].visible = n > 0; young[k].count = plots[k].length; young[k].visible = plots[k].length > 0; fly[k].instanceMatrix.needsUpdate = true; plots[k].forEach((o, i) => { const g = S(o.g, 0, 1); young[k].setMatrixAt(i, g > 0 ? m4.compose(a.set(o.x, o.y - 0.003, o.z), q.setFromEuler(e.set(0, o.r, -gust * 0.18 * (0.6 + 0.4 * Math.sin(now * 5 + o.x * 6)), 'ZYX')), sv.setScalar(g * (0.26 + 0.86 * o.l))) : ZERO); }); young[k].instanceMatrix.needsUpdate = true; }
    blades.forEach((o, i) => grass.setMatrixAt(i, m4.compose(a.set(o.x, o.y, o.z), q.setFromEuler(e.set(0, o.r, -0.04 * Math.sin(now * 1.3 + o.x * 4) - gust * (0.55 + 0.25 * Math.sin(now * 7 - o.x * 5 + o.z * 3)), 'ZYX')), sv.setScalar(o.s)))); grass.instanceMatrix.needsUpdate = true;
    crown.rotation.z = -gust * (0.035 + 0.02 * Math.sin(now * 4)) - 0.004 * Math.sin(now * 1.1); palm.rotation.z = -gust * (0.09 + 0.05 * Math.sin(now * 4.6)) - 0.012 * Math.sin(now * 1.2); dand.rotation.z = -gust * (0.1 + 0.04 * Math.sin(now * 6)) - 0.01 * Math.sin(now * 1.4); dock.rotation.z = -gust * (0.05 + 0.02 * Math.sin(now * 5));
    KINDS.forEach((k, i) => { const on = k === kind; rings[i].visible = on; show[i].rotation.y = on ? show[i].rotation.y + 0.012 : show[i].rotation.y * 0.9; });
  }
  const touch = { maple: touchBox(0.95, 1.4, 0.7, MX, G + 0.75, MZ), dandelion: touchBox(0.28, 0.52, 0.34, DX, G + 0.26, DZ), burr: touchBox(0.3, 0.52, 0.3, BX, G + 0.26, BZ), coconut: touchBox(0.62, 0.6, 0.5, PTOP.x, PTOP.y - 0.06, PTOP.z) }; root.add(...Object.values(touch)); const plants = KINDS.map((k) => touch[k]);
  const pinTo = (x, y, z) => () => tag.set(x, y, z), youngest = (k, text) => [text, () => { const o = plots[k].filter((p) => p.g > 0.7 && p.d > 0.5).sort((x, y) => y.d - x.d)[0]; return o ? tag.set(o.x, o.y - 0.03, o.z + 0.1) : null; }];
  reset(true); moveSea(); moveFox(0.001); draw();

  return {
    root, name: 'Flying seeds', color: '#cfe6ee', hello: 'Plants cannot walk. So how do their seeds travel? Press Let go!',
    facts: ['A dandelion seed has a parachute of fine hairs. The hairs hold the air back, so it falls very slowly.', 'A maple key has one wing. It spins as it falls, and spinning slows it down.', 'A burr has tiny hooks. They hold on to fur, and to your socks!', 'A coconut floats, because its thick husk is full of air.', 'Under a big tree it is dark. A small plant grows better with more light.', 'Wind, water and animals all carry seeds. That is how plants move to new places.'],
    ask: ['Which seed will go farthest? What makes you think so?', 'What happens if you let go without any wind?', 'Why are some of the little plants so small?'],
    home: 'Look for seeds on a walk: dandelion clocks, maple keys, burrs on your socks. Drop a maple key and a small stone from the same height. Then cut a paper strip into a spinner and try that too.',
    science: 'Moving seeds away from the parent is called seed dispersal. Seeds that land farther away often survive better: there is more light, water and room, and fewer of the pests that gather around the parent. Many of these “seeds” are really fruits with the seed inside. The hairs of a dandelion (the pappus) hold a small ring of whirling air above them; real ones fall at about 0.4 meters a second. A maple key turns about 20 times a second and falls at about 1.2 meters a second. A burdock burr clings to fur with hooked bracts, the idea behind Velcro. Coconuts can float for weeks and still sprout; just how long is not certain. Here everything falls in slow motion with those two speeds in the right proportion, a few seconds stand for weeks of growth, and the spin is slowed so that it can be seen. The plants and seeds are not drawn to one scale, and they would not all grow in one place.',
    view: { at: [0, 1.12, 0.05], w: 3.75, h: 1.95, pitch: 0.3 },
    show: () => [V(SX[(KINDS.indexOf(kind) + 1) % 4], TOP + 0.15, SZ + 0.12)],
    names: [...['Dandelion', 'Maple key', 'Burr', 'Coconut'].map((t, i) => [t, pinTo(SX[i], TOP - 0.05, SZ + 0.2)]), youngest('maple', 'Young maple'), youngest('dandelion', 'Young dandelion'), youngest('burr', 'Young burdock'), youngest('coconut', 'Young palm')],
    next: () => { const busy = KINDS.some((k) => seeds[k].some((s) => s.at === 'air' || (k === 'coconut' && s.at === 'water'))) || foxOn; if (busy && wait < 9) return gusts ? null : freed && kind !== 'burr' && kind !== 'coconut' ? 'wind' : null; if (!count[kind]) return 'go'; if (!gusts) return 'wind'; if (gust > 0.3 && kind !== 'burr') return 'go'; if ((count[kind] ?? 0) < 2 && (kind === 'dandelion' || kind === 'maple')) return 'go'; return Object.keys(count).length < 4 ? 'seed' : 'again'; },
    get state() { return { kind, gust: +gust.toFixed(2), far, plots: KINDS.map((k) => plots[k].map((o) => [+o.x.toFixed(2), +o.z.toFixed(2), +o.l.toFixed(2)])), air: KINDS.map((k) => seeds[k].map((s) => s.at).filter((s) => s !== 'none').join()), fox: [+fp0.x.toFixed(2), foxOn] }; },
    story: [
      { say: 'Plants cannot walk. So how do their seeds find a new home?', do() { reset(true); tale = true; }, hold: 0.8, see: null },
      { say: 'These maple seeds fall right under the tree. It is dark there, so they stay small.', do() { choose('maple', true); dropKey(); dropKey(); }, hold: 3, see: { at: [MX, G + 0.6, 0], w: 1.7, h: 1.25, pitch: 0.24 } },
      { say: 'But look at the dandelion! Every seed has its own parachute of fine hairs.', do() { choose('dandelion', true); }, hold: 1.5, see: { at: [DX, G + 0.3, 0], w: 0.85, h: 0.62, pitch: 0.15 } },
      { say: 'Here comes the wind! Up they go, far, far away.', do() { puff(true, 1.5); tease = 0.6; }, hold: 3.5, see: { at: [0.5, G + 0.5, 0], w: 2.2, h: 1.4, pitch: 0.24 } },
      { say: 'A maple key has one wing. It spins like a helicopter, so the wind can carry it, too.', do() { choose('maple', true); puff(true, 4.5); tease = 0.8; }, hold: 4, see: null },
      { say: 'A burr has tiny hooks. It grabs the fur of a fox, and gets a free ride!', do() { choose('burr', true); quick = 1.5; callFox(); }, hold: 6.5, see: { at: [0, G + 0.3, 0], w: 2.3, h: 1.3, pitch: 0.28 } },
      { say: 'Plop! A coconut floats. The sea can carry it to a new beach.', do() { choose('coconut', true); quick = 2.3; dropNut(); sound.click(); }, hold: 6, see: null },
      { say: 'Now look! Far from the big plants there is light, and water, and room to grow.', hold: 2.5, see: { at: [0.75, G + 0.25, 0], w: 2, h: 1.1, pitch: 0.34 } },
      { say: 'Wind, water and animals carry seeds all over the world. Where could a seed go from here?', hold: 1, see: null },
    ],
    actions: [
      { id: 'go', label: 'Let go', icon: '<path d="M20 36V20" stroke-width="3"/><path d="M20 20L6 13M20 20L12 6M20 20V4M20 20l8-14M20 20l14-7" stroke-width="3"/><path d="M20 28c-3 3-3 6 0 9 3-3 3-6 0-9z" fill="#a8743c"/>', run: () => go() },
      { id: 'wind', label: 'Wind', icon: '<path d="M4 15h20a5 5 0 1 0-5-5M4 22h27a5 5 0 1 1-5 5M4 29h13a4 4 0 1 1-4 4" stroke="#2f8fe0" stroke-width="4"/>', run: () => puff(false) },
      { id: 'seed', label: 'Next seed', icon: '<ellipse cx="11" cy="24" rx="7" ry="6" fill="#a8743c"/><path d="M15 20C22 8 32 6 37 11c0 8-9 13-20 15z" fill="#e6b566"/>', run: () => choose(KINDS[(KINDS.indexOf(kind) + 1) % 4]) },
      { id: 'again', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 11" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run: () => reset(false) },
    ],
    leave() { tale = false; reset(true); moveSea(); moveFox(0.001); draw(); },
    tap(ray) { const h = ray.intersectObjects(hits)[0]; if (h) { choose(KINDS[hits.indexOf(h.object)]); return; } const p = ray.intersectObjects(plants)[0]; if (p) { kind = KINDS[plants.indexOf(p.object)]; pop = 1; go(kind === 'maple' ? p.point.y - root.position.y - maple.position.y : undefined); } },
    update(dt, t, active) {
      if (!active && drawn) return; drawn = true; talk.tick(dt); if (tale && !telling()) { tale = false; reset(true); drawn = true; }
      now += dt; wait += dt; gustLeft -= dt; if (gustLeft < 0) blow = 0; gust += (blow - gust) * (1 - Math.exp(-(blow ? 3 : 1.6) * dt));
      if (tease > 0 && (tease -= dt) <= 0) { if (kind === 'dandelion') { blowSeeds(9); sound.brush(); } else { dropKey(1.1); dropKey(1); sound.click(); } }
      for (const k of KINDS) { seeds[k].forEach((s) => moveSeed(s, dt)); plots[k].forEach((o) => (o.g = Math.min(1, o.g + dt * 0.28))); }
      if (pop > 0) pop -= dt * 2.2; show.forEach((o, i) => { const s = [1.75, 1.7, 1.9, 1.05][i]; o.scale.setScalar(s * (1 + (KINDS[i] === kind ? 0.1 + 0.14 * Math.sin(Math.max(0, pop) * Math.PI) : 0))); });
      moveFox(dt); moveSea(); draw(); if (!active || telling()) return;
      if (freed && wait > 7 && Object.keys(count).length === 1) talk.remark('guess', 'Which seed will go farthest? What do you think?');
      if (wait > 6) { const all = KINDS.flatMap((k) => plots[k]).filter((o) => o.g > 0.9); if (all.some((o) => o.l < 0.45) && all.some((o) => o.l > 0.85)) talk.remark('shade', 'Some plants stay small. The big ones take their light!'); }
    },
  };
}
