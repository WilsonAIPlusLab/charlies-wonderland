import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, bumps, matte, mesh, narrator, rock, surface, table, touchBox, wood } from './things.js';

// What goes back to the soil? Five things are buried side by side under five zinnias. Things that were once alive
// rot away, each at its own speed (soft peel first, dry leaf last), and feed only the flower above them.
// The bottle and the can feed nobody: however long you wait, they are still there.
const TOP = 0.36, LOW = TOP + 0.04, GRASS = LOW + 1.02, W = 3.36, FACE = 0.3, SLOT = 0.41, PANE = 0.56, GAP = 0.655, TAU = Math.PI * 2, S = THREE.MathUtils.smoothstep, YEAR = 3; // months that go by with one press
const c3 = new THREE.Color(), V2 = (l) => l.map(([x, y]) => new THREE.Vector2(x, y));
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
const P = 'skin', R8 = 0.8; // every part of a thing that rots shares one surface
/* a sugar maple leaf: five pointed lobes with a few big teeth */
const LEAF = [[0, -0.13], [0.05, -0.135], [0.1, -0.15], [0.115, -0.12], [0.17, -0.105], [0.125, -0.06], [0.12, -0.035], [0.17, -0.02], [0.18, 0.015], [0.235, 0.035], [0.195, 0.06], [0.185, 0.1], [0.14, 0.075], [0.085, 0.045], [0.062, 0.06], [0.075, 0.11], [0.11, 0.135], [0.07, 0.155], [0.05, 0.195], [0.02, 0.2], [0, 0.25]], EDGE = [...LEAF, ...LEAF.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
function leafBlade(color, bend) {
  const pts = [], pos = [], idx = [], rings = 12; EDGE.forEach((a, i) => { const b = EDGE[(i + 1) % EDGE.length]; for (let k = 0; k < 4; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / 4, a[1] + ((b[1] - a[1]) * k) / 4]); });
  const n = pts.length; for (let r = 0; r <= rings; r++) for (const [x, y] of pts) { const k = r / rings, u = x * k, v = -0.06 + (y + 0.06) * k; pos.push(u, v, bend(u, v)); }
  for (let r = 0; r < rings; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n); idx.push(a, a + n, b, b, a + n, b + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx.reverse()); g.computeVertexNormals(); return part(g, color, 0, 0, 0, P, R8);
}
const THINGS = [
  { id: 'peel', name: 'banana peel', life: 1.6, half: 0.17, make: (g) => { // four strips hang from the stem: yellow outside, cream inside
    [[-1.2, 0], [-0.42, 1], [0.4, 1], [1.2, 0]].forEach(([a, front], i) => { const q = Math.sin(a), curl = front ? 0.05 : 0.02; g.add(loft([[q * 0.012, 0.18, 0, 0.018, 0.016], [q * 0.06, 0.135, 0.025, 0.036, 0.013], [q * 0.15, 0.045, 0.045 * (front ? 1 : -0.2), 0.05, 0.01], [q * 0.215, -0.06, 0.05 * (front ? 1 : -0.2), 0.046, 0.009], [q * 0.25, -0.13, curl, 0.03, 0.009], [q * (front ? 0.3 : 0.29), -0.158, curl + 0.03, 0.008, 0.006]], (x, y, z, u, c) => { const out = front ? Math.sin(c) > -0.1 : Math.sin(c) < 0.1; if (!out) return mixed('#f6e7b4', '#e3c884', 0.4 + 0.6 * Math.sin(Math.cos(c) * 22)); const f = bumps(x * 34, y * 26, i * 7, 2); return u > 0.95 ? '#4a3318' : f > 0.42 ? '#7a4f1e' : mixed('#ffd22e', '#f0b920', 0.5 + f + (Math.abs(Math.cos(c)) < 0.1 ? 0.4 : 0)); }, { n: 44, m: 26, kind: P, rough: R8 })); });
    g.add(loft([[0.012, 0.27, 0.0, 0.0135, 0.0135], [0.004, 0.235, 0, 0.0125, 0.0125], [0, 0.185, 0, 0.022, 0.02], [0, 0.15, 0, 0.018, 0.014]], (x, y) => (y > 0.26 ? '#4a3318' : mixed('#e8b92a', '#a2a13a', (y - 0.18) * 11)), { n: 16, m: 16, kind: P, rough: R8 })); } },
  { id: 'apple', name: 'apple core', life: 2.8, half: 0.17, make: (g) => {
    const l = new THREE.LatheGeometry(new THREE.SplineCurve(V2([[0.001, -0.142], [0.03, -0.15], [0.075, -0.168], [0.118, -0.14], [0.112, -0.105], [0.066, -0.07], [0.047, 0], [0.066, 0.068], [0.122, 0.1], [0.132, 0.13], [0.09, 0.162], [0.035, 0.148], [0.001, 0.128]])).getPoints(60), 56), p = l.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.abs(y) < 0.105 ? 1 + 0.17 * bumps(x * 20, y * 20, z * 20 + 3, 2) : 1; p.setXYZ(i, x * k, y, z * k); } l.computeVertexNormals();
    g.add(part(l, (x, y, z) => { const a = Math.atan2(z, x), e = Math.abs(y) - 0.108 - 0.007 * Math.sin(a * 7) - 0.004 * Math.sin(a * 13); return e > 0 ? mixed('#b8202b', '#e9a24a', 0.25 + 0.9 * bumps(a * 7, y * 5, 2, 3) + (Math.hypot(x, z) < 0.05 ? 0.5 : 0)) : e > -0.007 ? '#f3d9a4' : mixed('#fbf0c9', '#d9b071', 0.25 + bumps(x * 22, y * 22, z * 22, 3)); }, 0, 0, 0, P, R8), loft([[0, 0.12, 0, 0.007, 0.007], [0.008, 0.18, 0, 0.0055, 0.0055], [0.026, 0.235, 0, 0.0085, 0.0085]], '#5b3a22', { n: 12, m: 10, kind: P, rough: R8 }));
    for (const [x, y, r] of [[0.017, 0.014, 0.25], [-0.02, -0.012, -0.3]]) g.add(ball(0.02, '#3d2114', x, y, 0.043, 0.52, 1, 0.4, r, P, R8, 14)); } },
  { id: 'leaf', name: 'maple leaf', life: 8.4, half: 0.18, make: (g) => {
    const bend = (x, y) => 0.03 * Math.sin(x * 11 + 1) * Math.abs(x) * 5 + 0.05 * y * y * 6 - 0.012; g.add(leafBlade((x, y) => mixed('#e8541e', '#f6b02c', 0.35 + 1.1 * bumps(x * 9, y * 9, 4, 3) - (Math.hypot(x, y + 0.06) - 0.13) * 1.6), bend));
    const vein = (x, y, r = 0.0042) => g.add(loft([0, 0.5, 1].map((k) => { const u = x * k, v = -0.06 + (y + 0.06) * k; return [u, v, bend(u, v) + 0.002, r * (1 - k * 0.7), r * (1 - k * 0.7)]; }), '#9c3512', { n: 10, m: 6, kind: P, rough: R8 })); vein(0, 0.24); for (const k of [-1, 1]) { vein(k * 0.215, 0.036); vein(k * 0.15, -0.1); const twig = (a, b, c, d) => g.add(loft([[a, b, bend(a, b) + 0.002, 0.0026, 0.0026], [c, d, bend(c, d) + 0.002, 0.001, 0.001]].flatMap((v) => [v, v]).slice(0, 4), '#9c3512', { n: 4, m: 5, kind: P, rough: R8 })); twig(0, 0.06, k * 0.085, 0.128); twig(0, 0.13, k * 0.045, 0.18); twig(k * 0.11, -0.01, k * 0.165, 0.075); twig(k * 0.12, -0.008, k * 0.165, -0.012); }
    g.add(loft([[0, -0.06, -0.01, 0.0055, 0.0055], [0.006, -0.17, 0.004, 0.005, 0.005], [0.03, -0.26, 0.01, 0.0075, 0.0075]], '#9c3512', { n: 14, m: 8, kind: P, rough: R8 })); } },
  { id: 'bottle', name: 'plastic bottle', half: 0.23, make: (g) => { // a clear water bottle
    const ribs = []; for (let i = 0; i <= 70; i++) { const y = -0.205 + (i / 70) * 0.25; ribs.push([0.0835 - (y < -0.06 ? 0.005 * (0.5 - 0.5 * Math.cos((y + 0.205) * 175)) : 0), y]); } const shell = new THREE.LatheGeometry(V2([[0.001, -0.205], [0.045, -0.222], [0.072, -0.222], ...ribs, [0.0825, 0.06], [0.074, 0.095], [0.05, 0.13], [0.031, 0.15], [0.029, 0.175]]), 44); g.add(mesh(shell, CLEAR), mesh(new THREE.CylinderGeometry(0.0785, 0.076, 0.1, 40), WET, 0, -0.158, 0));
    g.add(part(new THREE.CylinderGeometry(0.0855, 0.0855, 0.085, 60, 24, true), (x, y, z) => { const a = Math.atan2(x, z); return Math.abs(y) > 0.036 ? '#ffffff' : y < -0.004 + 0.011 * Math.sin(a * 5) ? '#1f6fd0' : mixed('#8fd0f5', '#d9f0fd', (y + 0.02) * 16); }, 0, 0.0, 0, 'paint', 0.4), part(new THREE.TorusGeometry(0.032, 0.0045, 8, 30).rotateX(Math.PI / 2), '#eaf6fc', 0, 0.166, 0, 'paint', 0.4)); const cap = new THREE.CylinderGeometry(0.034, 0.0345, 0.038, 72, 1), q = cap.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); if (Math.hypot(x, z) > 0.03 && i % 2) q.setXYZ(i, x * 0.955, q.getY(i), z * 0.955); } cap.computeVertexNormals(); g.add(part(cap, '#2f7fe0', 0, 0.193, 0, 'paint', 0.4)); } },
  { id: 'can', name: 'aluminum can', half: 0.16, make: (g) => {
    g.add(mesh(dye(new THREE.LatheGeometry(new THREE.SplineCurve(V2([[0.001, -0.142], [0.05, -0.148], [0.077, -0.166], [0.088, -0.156], [0.107, -0.128], [0.109, -0.1], [0.109, 0], [0.109, 0.1], [0.106, 0.125], [0.09, 0.15], [0.088, 0.158]])).getPoints(80), 56), (x, y, z) => { if (y < -0.128 || y > 0.122) return '#e4e8ed'; const w = 0; return Math.abs(y - w) < 0.026 ? '#fdf3df' : Math.abs(y - w) < 0.034 ? '#f0b53c' : '#c9202f'; }), TIN), mesh(dye(new THREE.LatheGeometry(V2([[0.088, 0.156], [0.0915, 0.164], [0.088, 0.168], [0.082, 0.158], [0.079, 0.15], [0.001, 0.15]]), 44), '#dfe4ea'), TIN), mesh(dye(new THREE.CircleGeometry(0.021, 20).rotateX(-Math.PI / 2).scale(1, 1, 1.25).translate(0, 0.1512, 0.042), '#17181b'), TIN), mesh(dye(new THREE.TorusGeometry(0.0145, 0.0045, 8, 20).rotateX(Math.PI / 2).scale(1, 0.6, 1.3).translate(0, 0.156, -0.012), '#eef1f5'), TIN));
  } },
];
const CLEAR = new THREE.MeshPhysicalMaterial({ color: '#cdeaf7', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.8, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }), WET = new THREE.MeshPhysicalMaterial({ color: '#8fd3f2', roughness: 0.05, transparent: true, opacity: 0.5 }), TIN = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.3, envMapIntensity: 1.5, side: THREE.DoubleSide });
/* rotting: the thing browns, softens, and holes eat into it until nothing is left */
function decaying(rot) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.uniforms.rot = rot; s.vertexShader = 'varying vec3 vAt;\nuniform float rot;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAt=position; transformed*=1.-.22*rot; transformed.y-=.05*rot; transformed+=.012*rot*sin(position.yzx*60.);');
    s.fragmentShader = 'varying vec3 vAt;\nuniform float rot;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n float eat=.5+.25*sin(vAt.x*47.+sin(vAt.y*39.)*1.7)*sin(vAt.y*53.+vAt.z*31.)+.25*sin(vAt.x*23.-vAt.y*29.+2.); if(rot>.12 && eat<(rot-.12)*1.14) discard; float edge=1.-smoothstep(0.,.16,eat-(rot-.12)*1.14); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.065,.03),clamp(rot*1.05+edge*step(.12,rot)*.6,0.,.92));'); };
  return m;
}

export function createRot({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.7, 1.5, TOP, 0));
  root.add(box(W, GRASS - LOW, 0.8, matte('#5d3f2a', 1, 'soil'), 0, (GRASS + LOW) / 2, FACE - 0.47, 0.02));
  { // dark soil on top, paler soil and stones below, and roots
    const H = GRASS - LOW, g = new THREE.PlaneGeometry(W, H, 118, 34), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -0.03 + 0.045 * Math.min(0.6, bumps(p.getX(i) * 9, p.getY(i) * 9, 1, 3))); g.computeVertexNormals(); root.add(part(g, (x, y) => mixed(mixed('#a9805a', '#7a5236', (y + H / 2) * 1.5 + bumps(x * 2, y * 5, 3, 2) * 0.5), '#4a3020', S(y + bumps(x * 3, 1, 1, 2) * 0.12, 0.12, 0.42)), 0, (GRASS + LOW) / 2, FACE, 'soil', 1));
    const bits = new THREE.Group(); for (let i = 0; i < 15; i++) { const r = rock(0.022 + (i % 4) * 0.009, ['#a79f94', '#8f877c', '#bdb4a6'][i % 3], i), q = r.geometry; q.translate(((i * 0.618 + 0.05) % 1 - 0.5) * W * 0.95, LOW + 0.09 + ((i * 0.37) % 0.24), FACE - 0.01); bits.add(part(q, ['#a79f94', '#8f877c', '#bdb4a6'][i % 3], 0, 0, 0, 'stone', 0.92)); }
    for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) { const x = (i - 2) * GAP + (k - 2) * 0.02, a = (k - 2) * 0.075, l = 0.13 + ((k * 7 + i * 3) % 5) * 0.022; bits.add(loft([[x, GRASS, FACE, 0.0055, 0.0055], [x + a * 0.5, GRASS - l * 0.45, FACE + 0.012, 0.0036, 0.0036], [x + a * 1.1 + 0.012 * Math.sin(k * 9 + i), GRASS - l, FACE + 0.004, 0.001, 0.001]], '#d8c49a', { n: 10, m: 6, kind: 'wood', rough: 0.9 })); } root.add(fuse(bits));
  }
  const lawn = box(W + 0.02, 0.07, 0.88, matte('#5c8f3e', 1, 'soil'), 0, GRASS, FACE - 0.44, 0.02); root.add(lawn);
  const m4 = new THREE.Matrix4(), blades = new THREE.InstancedMesh(new THREE.ConeGeometry(0.007, 0.095, 4).translate(0, 0.045, 0), new THREE.MeshStandardMaterial({ roughness: 0.9 }), 520), e3 = new THREE.Euler(), q4 = new THREE.Quaternion(), p3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1); for (let i = 0; i < 520; i++) { blades.setMatrixAt(i, m4.compose(p3.set(((i * 0.618034) % 1 - 0.5) * W * 0.985, GRASS + 0.025, FACE - 0.01 - ((i * 0.754877) % 1) ** 1.6 * 0.83), q4.setFromEuler(e3.set(Math.sin(i) * 0.35, i, Math.cos(i * 3) * 0.4)), one.setScalar(0.7 + ((i * 0.37) % 1) * 0.6))); blades.setColorAt(i, c3.set(['#5f9d3c', '#78b24c', '#4b8432', '#8cbf5a'][i % 4])); } root.add(blades);
  const glassy = new THREE.MeshStandardMaterial({ color: '#dff4ff', roughness: 0.05, transparent: true, opacity: 0.05, depthWrite: false }), pane = new THREE.Mesh(new THREE.PlaneGeometry(W, GRASS - LOW + 0.05), glassy); pane.position.set(0, (GRASS + LOW) / 2 + 0.02, PANE); pane.renderOrder = 4; root.add(pane);
  for (const s of [-1, 1]) root.add(box(0.07, GRASS - LOW + 0.1, 1.14, wood('#d2a066'), s * (W / 2 + 0.035), (GRASS + LOW) / 2 + 0.03, 0.03, 0.02)); root.add(box(W + 0.14, 0.07, 0.3, wood('#d2a066'), 0, LOW, 0.46, 0.02));
  /* days pass: sun and moon wheel round behind the garden */
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.13, 28, 20), new THREE.MeshStandardMaterial({ color: '#ffc91f', emissive: '#ffa800', emissiveIntensity: 0.45 })), moon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 28, 20), new THREE.MeshStandardMaterial({ color: '#f4f1e2', emissive: '#c9c6e0', emissiveIntensity: 0.35 })); root.add(sun, moon);

  const dark = matte('#2e1a0e', 1, 'soil'), HUES = ['#e8407f', '#f5b81f', '#b04fc4', '#f2702c', '#d8303c'], stage = new THREE.Vector3();
  const items = THINGS.map((spec, i) => {
    const x = (i - 2) * GAP, body = new THREE.Group(), rot = { value: 0 }, raw = new THREE.Group(); spec.make(raw); const look = spec.life ? mesh(fuse(raw).children[0].geometry, decaying(rot)) : raw; body.add(look); if (spec.id === 'can') look.rotation.set(0.32, 0.25, 0.12); if (spec.id === 'bottle') look.rotation.z = 0.12; body.scale.setScalar(1.12); root.add(body);
    const blot = new THREE.Shape(); for (let k = 0; k <= 40; k++) { const a = (k / 40) * TAU, r = 0.27 * (1 + 0.13 * Math.sin(a * 3 + i) + 0.09 * Math.sin(a * 7 + i * 2)); k ? blot.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.9) : blot.moveTo(r, 0); }
    const humus = new THREE.Mesh(new THREE.ShapeGeometry(blot), dark); humus.position.set(x, LOW + 0.5, FACE + 0.006); humus.scale.setScalar(0.001); root.add(humus);
    /* its flower */
    const g = new THREE.Group(), head = new THREE.Group(), stem = new THREE.Group(), bloom = new THREE.Group(); g.position.set(x, GRASS + 0.02, -0.12); head.position.y = 0.44;
    stem.add(loft([[0, 0, 0, 0.016, 0.016], [0.006, 0.2, 0, 0.0125, 0.0125], [0, 0.44, 0, 0.0115, 0.0115]], '#4f8f36', { n: 14, m: 10, kind: 'leaf' })); for (const k of [-1, 1]) for (const [y, w] of [[0.1, 1], [0.24, 0.75]]) stem.add(loft([[0, y, 0, 0.004, 0.01], [k * 0.05 * w, y + 0.035, 0.012, 0.004, 0.032 * w], [k * 0.11 * w, y + 0.05, 0.02, 0.003, 0.026 * w], [k * 0.165 * w, y + 0.035, 0.026, 0.001, 0.002]], (px, py, pz, u, a) => (Math.abs(Math.sin(a)) < 0.12 ? '#8dbb62' : mixed('#3f7d2c', '#5f9d3e', 0.5 + bumps(px * 30, py * 30, pz * 30, 2))), { n: 14, m: 14, kind: 'leaf' }));
    for (const [n, r, l, z, tone] of [[15, 0.095, 0.05, 0, 0], [13, 0.07, 0.042, 0.014, 0.14], [10, 0.046, 0.032, 0.027, 0.28]]) for (let k = 0; k < n; k++) { const a = (k / n) * TAU + z * 40, q = part(new THREE.SphereGeometry(1, 10, 7).scale(l, l * 0.42, 0.007), (px) => mixed(HUES[i], '#fff2e0', tone + (px < -l * 0.4 ? -0.05 : 0.08)), Math.cos(a) * r, Math.sin(a) * r, z, 'leaf', 0.7); q.rotation.set(0, 0, a); bloom.add(q); } bloom.add(ball(0.03, '#8a4a1e', 0, 0, 0.03, 1, 1, 0.6, 0, 'leaf', 0.8, 14)); for (let k = 0; k < 14; k++) { const a = k * 2.4, r = 0.0075 * Math.sqrt(k + 0.5); bloom.add(ball(0.0065, k % 2 ? '#ffd23a' : '#f0a51e', Math.cos(a) * r, Math.sin(a) * r, 0.049 - r * 0.25, 1, 1, 1, 0, 'leaf', 0.8, 7)); } head.add(fuse(bloom)); head.rotation.x = -0.12; g.add(fuse(stem), head); root.add(g);
    const hit = touchBox(GAP, 1.62, 0.5, x, TOP + 0.85, 0.35); root.add(hit);
    return { ...spec, i, x, body, rot, humus, g, head, hit, lawn: new THREE.Vector3(x, GRASS + 0.03 + spec.half * 1.1, 0.14), hole: new THREE.Vector3(x, LOW + 0.5, SLOT), mode: 'up', t: 0, gone: 0, fed: 0, told: false };
  });
  /* crumbs of new soil, and worms made of rings that follow their head */
  const crumbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), dark, 60); crumbs.frustumCulled = false; root.add(crumbs);
  const NW = 5, NS = 30, rings = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25 }), NW * NS), worms = Array.from({ length: NW }, (_, i) => ({ p: Array.from({ length: NS }, (_, k) => new THREE.Vector2(-1.35 + i * 0.67 - k * 0.014, LOW + 0.2 + (i % 2) * 0.12)), a: i, goal: new THREE.Vector2(-1.3 + i * 0.65, LOW + 0.2), rest: 0, k: i })); rings.frustumCulled = false; rings.castShadow = true; root.add(rings);
  for (let w = 0; w < NW; w++) for (let k = 0; k < NS; k++) rings.setColorAt(w * NS + k, c3.set(k > 6 && k < 11 ? '#e3a287' : mixed(k % 2 ? '#c4796c' : '#b0665c', '#7d4640', k < 5 ? 0.45 : 0)));
  let left = 0, wheel = 0, months = 0, waits = 0, hush = 0, shake = 0, lure = null; const maple = items[2], slim = () => innerWidth < 600, tagAt = new THREE.Vector3(); const buried = () => items.filter((i) => i.mode === 'in'), food = () => items.filter((i) => i.mode === 'in' && i.life && i.gone < 1);
  function bury(it) { if (it.mode !== 'up') return false; it.mode = 'down'; it.t = 0; sound.pop(1 + it.i * 0.06); return true; }
  const pass = () => { left += YEAR; waits++; sound.whoosh(0.6); };
  function wait() { if (!items.some((i) => i.mode !== 'up')) { talk.hurry(); talk.speak('Nothing is buried yet. Press Bury all first!'); sound.pop(0.7); return; } if (left > YEAR * 0.5) return; pass(); talk.hurry(); talk.speak(waits === 1 ? 'Three months go by. Watch the earthworms!' : waits === 4 ? 'Now a whole year has gone by!' : 'Three more months go by.'); }
  function again() { left = 0; months = 0; waits = 0; hush = shake = 0; lure = null; items.forEach((i) => { if (i.mode !== 'up') { i.mode = 'lift'; i.t = 0; i.body.rotation.set(0, 0, 0); } i.gone = 0; i.told = false; }); talk.reset(); talk.hurry(); talk.speak('New things on top! What do you want to bury?'); sound.pop(0.8); }
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  return {
    root, name: 'What do worms eat?', color: '#c3a5ea', rugColor: '#a97b52', hello: 'What turns back into soil? Press Bury all, then wait and see!',
    ask: ['Which one went away first?', 'Which flowers grew big? Why?', 'What can we do with a bottle, so it does not stay in the ground?'],
    home: 'Bury a leaf, a slice of apple and a bottle cap in a pot of damp soil. Dig them up every two weeks and look. Wash hands afterward.',
    leave() { hush = shake = 0; lure = null; }, show: () => { const i = items.find((k) => k.mode === 'up') ?? items[3]; return [new THREE.Vector3(i.x, i.body.position.y, 0.5)]; },
    view: { at: [0, 1.2, 0], w: 3.7, h: 2.05, pitch: 0.2 },
    science: 'Bacteria and fungi do most of the rotting. Earthworms help by pulling down dead leaves, eating them together with soil and microbes, and leaving castings that plants can use. Each press is about three months. In damp, warm soil a banana peel lasts a few weeks, an apple core a couple of months, and a leaf most of a year; cold or dry ground is slower. Estimates for an aluminum can are around 100 to 200 years, and for plastic bottles hundreds of years, breaking into smaller and smaller pieces. The worms are drawn larger than life.',
    names: items.map((it, i) => [cap(it.name), () => (it.mode === 'down' || it.mode === 'lift' || it.rot.value > 0.9 ? null : tagAt.set(it.x, LOW + (slim() && i % 2 ? 0.29 : 0.04), 0.62))]),
    next: () => (left || items.some((i) => i.mode === 'down' || i.mode === 'lift') ? null : items.some((i) => i.mode === 'up') && !months ? 'all' : food().length || !months ? 'wait' : 'again'),
    story: [
      { say: 'In fall, a maple tree lets go of a leaf. Down, down it floats.', do() { again(); talk.hurry(); maple.mode = 'fall'; maple.t = 0; }, hold: 2.5 },
      { say: 'Rain and wind cover it with soil. Now it is dark all around.', do() { maple.mode = 'up'; bury(maple); }, hold: 2 },
      { say: 'Here comes an earthworm! It has no eyes, but its skin can feel light and dark.', do() { lure = maple; worms.forEach((w) => (w.rest = 0)); }, hold: 3, see: { at: [0, 0.95, 0.3], w: 2, h: 1.1, pitch: 0.12 } },
      { say: 'Tiny fungi and bacteria make the leaf soft. Then the worms eat it, bit by bit.', do: pass, hold: 3 },
      { say: 'Long ago, a scientist named Charles Darwin loved worms. He watched them for about forty years!', do() { lure = null; }, hold: 1, see: null },
      { say: 'He even played music for them. The worms did not notice, because worms cannot hear.', do() { hush = 7; [1, 1.26, 1.5, 2].forEach((k, i) => setTimeout(() => sound.pop(k), i * 350)); }, hold: 1 },
      { say: 'Then he put their pots on top of the piano. They felt it shake, and hid in a flash!', do() { hush = 0; shake = 2.5; worms.forEach((w) => { w.goal.set((w.k - 2) * 0.62, LOW + 0.12); w.rest = 6; }); sound.thud(); }, hold: 2 },
      { say: 'Darwin found that worms mix the soil, all over the world. That helps plants grow.', do: pass, hold: 3 },
      { say: 'Now the leaf is gone. It turned into dark new soil, and the flower above it grew tall!', do: pass, hold: 5, see: { at: [0, 1.25, 0.1], w: 1.8, h: 1.7, pitch: 0.14 } },
      { say: 'One day new leaves will fall, and the worms will be ready.', hold: 1.5, see: null },
    ],
    facts: ['Leaves and peels were once part of a plant. They can turn back into soil!', 'Earthworms eat old leaves. Their poop is good food for plants!', 'Fungi and bacteria do most of the work. Most are too small to see.', 'Worms cannot turn plastic or metal into soil. Put those in the recycling!'],
    actions: [
      { id: 'all', label: 'Bury all', icon: '<path d="M24 16L35 5M31 3l6 6" stroke-width="4"/><path d="M25 21l-6-6-7 6c-5 5-6 10-6 14 4 0 9-1 14-6z" fill="#aab2bd"/>', run() { const n = items.filter((i) => i.mode === 'up'); n.forEach((it, k) => { bury(it); it.t = -k * 0.25; }); talk.hurry(); talk.speak(n.length ? 'Down they go! What will the worms eat?' : 'They are all buried. Can you wait?'); } },
      { id: 'wait', label: 'Wait 3 months', icon: '<path d="M10 5h20M10 35h20" stroke-width="4"/><path d="M12 5c0 9 7 10 7 15s-7 6-7 15h16c0-9-7-10-7-15s7-6 7-15z" fill="#fff"/><path d="M14 34c1-5 11-5 12 0z" fill="#e8b84a"/>', run: wait },
      { id: 'again', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run: again },
    ],
    get state() { return { months: +months.toFixed(1), left: +left.toFixed(1), items: items.map((i) => [i.id, i.mode, +i.gone.toFixed(2), +i.fed.toFixed(2)]) }; },
    tap(ray) { const h = ray.intersectObjects(items.map((i) => i.hit))[0]; if (!h) return; const it = items.find((i) => i.hit === h.object); if (bury(it)) return; if (it.mode !== 'in') return; sound.pop(0.9); talk.hurry(); talk.speak(!months ? `The ${it.name} is under the ground. Can you wait?` : it.life ? (it.gone >= 1 ? `The ${it.name} turned into soil!` : it.gone > 0.3 ? `The ${it.name} is full of holes!` : `The ${it.name} is turning brown.`) : `The ${it.name} did not change at all!`); },
    update(dt, t, active) {
      talk.tick(dt); const flow = left > 0 ? Math.min(left, dt * 0.62) : 0; left -= flow; if (left < 1e-4) left = 0; months += flow; wheel += flow * TAU * 0.67; const a = wheel + 0.55 * 1.6; // two days for each press stand for the many
      sun.position.set(-Math.cos(a) * 1.45, GRASS - 0.12 + Math.sin(a) * 0.62, -0.62); moon.position.set(Math.cos(a) * 1.45, GRASS - 0.12 - Math.sin(a) * 0.62, -0.62);
      let n = 0; for (const it of items) {
        if (it.mode === 'down' || it.mode === 'lift') { it.t += dt / 0.9; const k = S(it.t, 0, 1), u = it.mode === 'down' ? k : 1 - k, out = S(u, 0, 0.45), sink = S(u, 0.4, 1); it.body.position.set(it.x, it.lawn.y + Math.sin(out * Math.PI) * 0.14 + (it.hole.y - it.lawn.y) * sink, it.lawn.z + (SLOT - it.lawn.z) * out); if (it.t >= 1) { it.mode = it.mode === 'down' ? 'in' : 'up'; if (active) sound.thud(); } }
        else if (it.mode === 'fall') { it.t = Math.min(1, it.t + dt / 3.4); const u = 1 - it.t; it.body.position.set(it.x + Math.sin(it.t * 11) * 0.3 * u, it.lawn.y + u * 0.95 + Math.cos(it.t * 22) * 0.04 * u, it.lawn.z); it.body.rotation.set(Math.sin(it.t * 13) * 0.7 * u, 0, Math.cos(it.t * 11) * 0.8 * u); if (it.t >= 1) it.mode = 'up'; }
        else it.body.position.copy(it.mode === 'in' ? it.hole : it.lawn);
        if (it.mode !== 'fall') it.body.rotation.set(0, 0, 0); if (it.mode === 'up') it.body.position.y += Math.max(0, Math.sin(t * 1.6 - it.i * 0.7)) ** 12 * 0.03;
        if (it.mode === 'in' && it.life) it.gone = Math.min(1, it.gone + flow / it.life); const ease = 1 - Math.exp(-4 * dt); it.rot.value += (it.gone - it.rot.value) * ease; it.body.visible = it.rot.value < 0.985; it.fed += ((it.life ? it.gone : 0) - it.fed) * (1 - Math.exp(-1.5 * dt));
        const h = it.rot.value; it.humus.scale.setScalar(Math.max(0.001, S(h, 0.05, 0.9))); it.humus.visible = h > 0.05; const big = 0.42 + 0.62 * S(it.fed, 0.1, 1); it.g.scale.setScalar(big); it.head.scale.setScalar(0.45 + 0.65 * S(it.fed, 0.25, 1)); it.g.rotation.z = Math.sin(t * 1.4 + it.i) * 0.05;
        for (let k = 0; k < 12; k++) { const f = S(h, 0.15 + k * 0.05, 0.4 + k * 0.05), ang = k * 2.4, r = 0.05 + (k / 12) * 0.2, s = 0.026 * f * (0.7 + (k % 3) * 0.3); crumbs.setMatrixAt(n++, m4.makeScale(s, s * 0.8, s).setPosition(it.x + Math.cos(ang) * r, LOW + 0.47 + Math.sin(ang) * r * 0.75 - 0.03 * f, SLOT - 0.05)); }
      } crumbs.instanceMatrix.needsUpdate = true;
      if (hush > 0) hush -= dt; if (shake > 0) shake -= dt; const meal = food(); for (const w of worms) { // a worm goes where the food is; it never goes for the bottle or the can
        const head = w.p[0], dx = w.goal.x - head.x, dy = w.goal.y - head.y, far = Math.hypot(dx, dy), v = shake > 0 ? 0.75 : hush > 0 ? 0 : (left ? 0.34 : 0.1) * (0.6 + 0.4 * Math.sin(t * 5 + w.k)); if (far < 0.05 || (w.rest -= dt) < 0) { w.rest = 5; const it = lure ?? (meal.length ? meal[Math.floor(Math.random() * meal.length)] : null); if (it) w.goal.set(it.x + (Math.random() - 0.5) * 0.34, it.hole.y + (Math.random() - 0.5) * 0.34); else w.goal.set((Math.random() - 0.5) * W * 0.88, LOW + 0.12 + Math.random() * 0.7); }
        let d = Math.atan2(dy, dx) - w.a; d = Math.atan2(Math.sin(d), Math.cos(d)); w.a += d * Math.min(1, dt * (shake > 0 ? 9 : 3)) + Math.sin(t * 3 + w.k * 2) * dt * 0.7; head.x = THREE.MathUtils.clamp(head.x + Math.cos(w.a) * v * dt, -W / 2 + 0.06, W / 2 - 0.06); head.y = THREE.MathUtils.clamp(head.y + Math.sin(w.a) * v * dt, LOW + 0.08, GRASS - 0.08);
        const gap = 0.0125 + 0.003 * Math.sin(t * 5 + w.k); for (let k = 1; k < NS; k++) { const f = w.p[k - 1], b = w.p[k], l = Math.hypot(b.x - f.x, b.y - f.y) || 1; if (l > gap) { b.x = f.x + ((b.x - f.x) / l) * gap; b.y = f.y + ((b.y - f.y) / l) * gap; } }
        for (let k = 0; k < NS; k++) { const s = 0.0225 * (0.45 + 0.55 * S(k, -1, 5)) * (0.5 + 0.5 * S(NS - k, 0, 9)) * (k > 6 && k < 11 ? 1.13 : k % 2 ? 1 : 0.94) * (1 + 0.12 * Math.sin(k * 0.55 - t * 6)); rings.setMatrixAt(w.k * NS + k, m4.makeScale(s, s, s).setPosition(w.p[k].x, w.p[k].y, SLOT + 0.095)); }
      } rings.instanceMatrix.needsUpdate = true;
      if (!active) return; const down = buried(); if (!months && down.length && !left) { const it = down[0]; if (!items.some((i) => i.mode === 'down')) talk.remark('first', down.length > 1 ? 'Now let some time go by. What will change?' : `The ${it.name} is under the ground. Now wait and see!`); return; } if (left || !months) return;
      const gone = down.filter((i) => i.life && i.gone >= 1), stay = down.filter((i) => !i.life), eating = food();
      if (stay.length && gone.length && !eating.length) talk.remark('end', `The flowers got food! But the ${stay.map((i) => i.name).join(' and the ')} ${stay.length > 1 ? 'are' : 'is'} still here.`);
      else { const it = gone.find((i) => !i.told); if (it) { if (talk.remark('gone' + it.id, `${cap('the ' + it.name)} is gone! It turned into dark soil.`)) it.told = true; } else if (stay.length && !gone.length && !eating.length) talk.remark('stay' + waits, `The ${stay[0].name} is just the same. Worms cannot turn it into soil!`); else if (eating.length) talk.remark('eat', `The ${eating[0].name} is full of holes. Yum, say the worms! Wait some more?`); }
    },
  };
}
