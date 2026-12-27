import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { bakeAll, box, bumps, card, matte, mesh, narrator, table, touchBox, wood } from './things.js';

// A bat finds things in the dark with sound. Each call is a ring that grows at one speed; what it meets sends an echo back
// at the same speed, so far things answer later. The hunting bat knows only where the last echo came from, never where the
// moth really is: it catches it because it calls faster and faster as it gets close.
const TOP = 0.42, SPEED = 1.5, GLOW = 4.5, S = THREE.MathUtils.smoothstep, V = (x, y, z) => new THREE.Vector3(x, y, z), telling = () => document.body.classList.contains('telling');
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rough = (g, by, f) => { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + by * bumps(x * f, y * f, z * f, 2); a.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; };
const tube = (pts, r0, r1, n = 16, m = 10) => { // a branch that gets thinner
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), g = new THREE.TubeGeometry(curve, n, 1, m), a = g.attributes.position, c = V(0, 0, 0);
  for (let i = 0; i <= n; i++) { curve.getPointAt(i / n, c); const r = r0 + (r1 - r0) * (i / n); for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j; a.setXYZ(k, c.x + (a.getX(k) - c.x) * r, c.y + (a.getY(k) - c.y) * r, c.z + (a.getZ(k) - c.z) * r); } } g.computeVertexNormals(); return g;
};

/* a little brown bat. Its head is at +Y and its belly at +Z; the wings are its hands: a thumb, and four long fingers with thin skin between them */
function makeBat() {
  const root = new THREE.Group(), fur = matte('#7a5333', 0.95, 'fur'), pale = matte('#a98360', 0.95, 'fur'), dark = matte('#2c211d', 0.7), shine = matte('#0c0908', 0.1), pink = matte('#d9727a', 0.6), body = new THREE.Group();
  const part = (r, m, x, y, z, a = 1, b = 1, c = 1) => { const o = mesh(new THREE.SphereGeometry(r, 26, 18), m, x, y, z); o.scale.set(a, b, c); body.add(o); return o; };
  part(0.05, fur, 0, 0, -0.004, 1, 1.75, 0.92); part(0.044, pale, 0, -0.004, 0.009, 0.92, 1.65, 0.9); part(0.037, fur, 0, 0.106, 0.004, 1, 0.98, 0.95); part(0.018, fur, 0, 0.136, 0.014, 1.1, 0.95, 0.8);
  for (const s of [-1, 1]) {
    const ear = new THREE.SphereGeometry(0.019, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.62).scale(0.82, 1.75, 0.45); const e = mesh(ear, dark, s * 0.027, 0.139, -0.006); e.rotation.z = -s * 0.32; body.add(e);
    const inner = mesh(new THREE.SphereGeometry(0.013, 14, 10).scale(0.8, 1.7, 0.3), matte('#7d5a4d', 0.8), s * 0.028, 0.144, 0.0035); inner.rotation.z = -s * 0.32; body.add(inner);
    const tragus = mesh(new THREE.ConeGeometry(0.0032, 0.017, 7), pale, s * 0.024, 0.14, 0.0095); tragus.rotation.z = -s * 0.2; body.add(tragus);
    part(0.0068, shine, s * 0.0185, 0.121, 0.0315); part(0.0028, dark, s * 0.006, 0.1515, 0.021);
  }
  root.add(bakeAll(body)); const mouth = mesh(new THREE.SphereGeometry(0.0095, 14, 10), pink, 0, 0.1465, 0.0255); root.add(mouth);
  const P = { sh: [[0.03, 0.05, 0], [0.026, 0.05, 0.004]], el: [[0.105, 0.012, 0], [0.05, -0.042, 0.012]], wr: [[0.175, 0.09, 0], [0.05, 0.052, 0.03]], th: [[0.185, 0.12, 0.006], [0.052, 0.074, 0.036]], f2: [[0.315, 0.128, 0], [0.066, -0.045, 0.026]], k3: [[0.3, 0.108, 0], [0.064, -0.025, 0.03]], f3: [[0.415, 0.04, 0], [0.05, -0.1, 0.026]], f4: [[0.315, -0.09, 0], [0.056, -0.085, 0.03]], f5: [[0.2, -0.122, 0], [0.05, -0.07, 0.034]], hip: [[0.02, -0.068, 0], [0.02, -0.068, 0]], an: [[0.046, -0.128, 0], [0.024, -0.118, 0]], ft: [[0.05, -0.147, 0.006], [0.025, -0.143, 0.004]], tl: [[0, -0.172, 0], [0, -0.12, 0.03]], ne: [[0.016, 0.082, 0], [0.016, 0.078, 0]] };
  const BONES = [['sh', 'el', 5.5], ['el', 'wr', 4.6], ['wr', 'th', 3], ['wr', 'f2', 2.3], ['wr', 'k3', 2.6], ['k3', 'f3', 2], ['wr', 'f4', 2.3], ['wr', 'f5', 2.3], ['hip', 'an', 4], ['an', 'ft', 3.4]], bones = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 1, 1, 8).translate(0, 0.5, 0), matte('#4b3428', 0.7), BONES.length * 2 + 1); bones.castShadow = true; bones.frustumCulled = false; root.add(bones);
  const NU = 6, NV = 4, STR = (NU + 1) * (NV + 1), count = STR * 6 * 2, pos = new Float32Array(count * 3), idx = [], skin = new THREE.BufferGeometry();
  for (let g = 0; g < 12; g++) for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = g * STR + i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  skin.setIndex(idx); skin.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const sheet = mesh(skin, new THREE.MeshStandardMaterial({ color: '#8a6353', roughness: 0.62, side: THREE.DoubleSide, emissive: '#5a3527', emissiveIntensity: 0.3 })); sheet.frustumCulled = false; root.add(sheet);
  const J = [-1, 1].map(() => Object.fromEntries(Object.keys(P).map((k) => [k, V(0, 0, 0)]))), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), d = V(0, 0, 0), t = V(0, 0, 0), b = V(0, 0, 0);
  function pose(open, beat, call, scoop = 0) { // open 0..1, beat = the wing beat's angle in its circle
    let n = 0, o = 0;
    [-1, 1].forEach((s, w) => {
      const j = J[w]; for (const k in P) {
        const [a, f] = P[k]; let x = f[0] + (a[0] - f[0]) * open, y = f[1] + (a[1] - f[1]) * open, z = f[2] + (a[2] - f[2]) * open;
        const out = Math.max(0, x - 0.03), an = open * (0.12 + 0.75 * Math.sin(beat - out * 3.2)); if (out && !['an', 'ft', 'hip', 'tl'].includes(k)) { x = 0.03 + out * Math.cos(an); z -= out * Math.sin(an); }
        if (k === 'tl' || k === 'an' || k === 'ft') { z += scoop * (k === 'tl' ? 0.09 : 0.05); y += scoop * (k === 'tl' ? 0.06 : 0.02); } j[k].set(x * s, y, z);
      }
      for (const [k, l, r] of BONES) { d.subVectors(j[l], j[k]); const len = d.length(); bones.setMatrixAt(o++, m4.compose(j[k], q.setFromUnitVectors(up, d.divideScalar(len)), t.set(r * 0.001, len, r * 0.001))); }
      const put = (p) => { pos[n++] = p.x; pos[n++] = p.y; pos[n++] = p.z; };
      const fan = (c, a, e, deep) => { for (let i = 0; i <= NU; i++) { const u = i / NU; b.lerpVectors(a, e, u).sub(c).multiplyScalar(1 - deep * Math.sin(Math.PI * u)); for (let k = 0; k <= NV; k++) put(t.copy(c).addScaledVector(b, k / NV)); } };
      fan(j.wr, j.f2, j.f3, 0.03); fan(j.wr, j.f3, j.f4, 0.17); fan(j.wr, j.f4, j.f5, 0.13); fan(j.hip, j.an, j.tl, 0.1); fan(j.el, j.wr, j.ne, 0.12);
      for (let i = 0; i <= NU; i++) { const u = i / NU; u < 0.5 ? d.lerpVectors(j.wr, j.el, u * 2) : d.lerpVectors(j.el, j.hip, u * 2 - 1); b.lerpVectors(j.f5, j.an, u).lerp(d, 0.2 * Math.sin(Math.PI * u)); for (let k = 0; k <= NV; k++) put(t.lerpVectors(d, b, k / NV)); }
    });
    d.subVectors(J[1].tl, t.set(0, -0.07, 0)); const len = d.length(); bones.setMatrixAt(o, m4.compose(t.set(0, -0.07, 0), q.setFromUnitVectors(up, d.divideScalar(len)), b.set(0.0022, len, 0.0022)));
    bones.instanceMatrix.needsUpdate = skin.attributes.position.needsUpdate = true; skin.computeVertexNormals(); mouth.scale.set(0.5 + 0.6 * call, 0.35 + 0.95 * call, 0.6);
  }
  pose(0, 0, 0); return { root, pose };
}

/* a moth: furry body, feathery feelers, four dusty wings */
function makeMoth(tiger) {
  const root = new THREE.Group(), fuzz = matte(tiger ? '#e98a2e' : '#a98a64', 0.95, 'fur'), dark = matte('#2a211c', 0.8), wings = [];
  const body = new THREE.Group(); for (const [r, y, k] of [[0.017, 0, 1.25], [0.0135, -0.03, 1.9], [0.0115, 0.022, 0.95]]) { const o = mesh(new THREE.SphereGeometry(r, 16, 12), fuzz, 0, y, 0); o.scale.y = k; body.add(o); }
  if (tiger) for (let i = 0; i < 4; i++) body.add(mesh(new THREE.TorusGeometry(0.0115 - i * 0.001, 0.0022, 6, 16).rotateX(Math.PI / 2), dark, 0, -0.018 - i * 0.0085, 0));
  for (const s of [-1, 1]) { body.add(mesh(new THREE.SphereGeometry(0.0042, 10, 8), dark, s * 0.008, 0.027, 0.006)); const f = mesh(new THREE.SphereGeometry(0.0045, 10, 8).scale(1, 4.6, 0.35), fuzz, s * 0.017, 0.047, 0); f.rotation.z = -s * 0.55; body.add(f); }
  root.add(bakeAll(body));
  const paint = (hind) => (c, W, H) => { // drawn once; the other side is its mirror
    c.fillStyle = tiger ? (hind ? '#ef7f2a' : '#2b211d') : hind ? '#c9b08a' : '#9d7f59'; c.fillRect(0, 0, W, H);
    if (tiger && !hind) { c.strokeStyle = '#f6ead0'; c.lineWidth = H * 0.075; for (const [a, b, d, e] of [[0, 0.75, 1, 0.55], [0.35, 1, 0.25, 0], [0.68, 1, 0.55, 0], [0.88, 1, 0.82, 0]]) { c.beginPath(); c.moveTo(a * W, b * H); c.lineTo(d * W, e * H); c.stroke(); } }
    else if (tiger) { c.fillStyle = '#2b211d'; for (const [x, y, r] of [[0.7, 0.35, 0.09], [0.85, 0.62, 0.08], [0.55, 0.7, 0.07], [0.42, 0.35, 0.05]]) { c.beginPath(); c.arc(x * W, y * H, r * W, 0, 7); c.fill(); } }
    else { c.strokeStyle = '#6b5238'; c.lineWidth = H * 0.035; for (const x of [0.38, 0.62, 0.86]) { c.beginPath(); for (let y = 0; y <= 10; y++) c.lineTo((x + 0.03 * Math.sin(y * 2.1)) * W, (y / 10) * H); c.stroke(); } if (!hind) { c.fillStyle = '#4c3825'; c.beginPath(); c.arc(0.52 * W, 0.6 * H, 0.05 * W, 0, 7); c.fill(); } }
  };
  for (const hind of [0, 1]) {
    const sh = new THREE.Shape(); if (hind) { sh.moveTo(0, 0.004); sh.bezierCurveTo(0.03, 0.012, 0.07, -0.004, 0.066, -0.036); sh.bezierCurveTo(0.058, -0.072, 0.016, -0.062, 0, -0.02); } else { sh.moveTo(0, 0.016); sh.bezierCurveTo(0.03, 0.036, 0.075, 0.056, 0.104, 0.05); sh.bezierCurveTo(0.108, 0.03, 0.09, 0.002, 0.068, -0.012); sh.bezierCurveTo(0.04, -0.016, 0.016, -0.01, 0, -0.004); }
    const g = new THREE.ShapeGeometry(sh, 10), a = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < a.count; i++) uv.setXY(i, a.getX(i) / 0.108, hind ? (a.getY(i) + 0.07) / 0.084 : (a.getY(i) + 0.016) / 0.074);
    const map = card(1, 0.8, paint(hind), 96).material.map; for (const s of [-1, 1]) { const w = mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.12 }), s * 0.006, 0, hind ? -0.002 : 0.002); w.scale.x = s; w.userData = { s, hind }; wings.push(w); root.add(w); }
  }
  root.scale.setScalar(1.25); root.userData.flap = (a) => wings.forEach((w) => (w.rotation.y = w.userData.s * -(0.15 + 0.85 * Math.sin(a - w.userData.hind * 0.5)))); return root;
}

export function createBat({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.8, 1.65, TOP, 0));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), a = V(0, 0, 0), b = V(0, 0, 0), sv = V(0, 0, 0), c = new THREE.Color();
  const inst = (geo, mat, n) => { const o = new THREE.InstancedMesh(geo, mat, n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o); return o; };
  /* the garden */
  root.add(box(3.6, 0.09, 1.42, matte('#5b3d28', 1, 'soil'), 0, TOP + 0.045, 0, 0.02), box(3.6, 0.03, 1.42, matte('#4c8038', 0.95, 'leaf'), 0, TOP + 0.095, 0, 0.012)); const G = TOP + 0.108;
  const sky = card(3.6, 1.98, (x, W, H) => {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b1238'); g.addColorStop(0.7, '#27386f'); g.addColorStop(1, '#40538a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,255,${220 + 35 * rnd()},${0.35 + 0.6 * rnd()})`; x.beginPath(); x.arc(rnd() * W, rnd() * H * 0.62, (0.6 + rnd() * 1.5) * (H / 512), 0, 7); x.fill(); }
    const glow = x.createRadialGradient(W * 0.61, H * 0.2, H * 0.03, W * 0.61, H * 0.2, H * 0.3); glow.addColorStop(0, 'rgba(255,246,214,.55)'); glow.addColorStop(1, 'rgba(255,246,214,0)'); x.fillStyle = glow; x.fillRect(0, 0, W, H);
    x.fillStyle = '#fbf1cf'; x.beginPath(); x.arc(W * 0.61, H * 0.2, H * 0.075, 0, 7); x.fill(); x.fillStyle = 'rgba(190,176,140,.5)'; for (const [u, v, r] of [[0.6, 0.18, 0.018], [0.625, 0.215, 0.013], [0.605, 0.235, 0.01]]) { x.beginPath(); x.arc(W * u, H * v, H * r, 0, 7); x.fill(); }
    x.fillStyle = '#1b2a4c'; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 60; i++) x.lineTo((i / 60) * W, H * (0.74 - 0.05 * Math.sin(i * 0.17) - 0.012 * Math.abs(Math.sin(i * 1.9)))); x.lineTo(W, H); x.fill();
    x.fillStyle = '#16233c'; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 120; i++) x.lineTo((i / 120) * W, H * (0.86 - 0.03 * Math.sin(i * 0.09 + 2) - 0.028 * Math.abs(Math.sin(i * 0.8)))); x.lineTo(W, H); x.fill();
  }, 512); sky.material.emissive.set('#ffffff'); sky.material.emissiveMap = sky.material.map; sky.material.emissiveIntensity = 0.5; sky.position.set(0, TOP + 1.05, -0.7); root.add(sky);
  const frame = wood('#7a5a3c'); root.add(bakeAll(new THREE.Group().add(box(3.72, 0.07, 0.07, frame, 0, TOP + 2.06, -0.71, 0.02), box(0.07, 2.05, 0.07, frame, -1.83, TOP + 1.03, -0.71, 0.02), box(0.07, 2.05, 0.07, frame, 1.83, TOP + 1.03, -0.71, 0.02))));
  /* an old oak with one long branch to hang from */
  const TX = -1.28, TZ = -0.22, bark = matte('#6d5342', 1, 'soil'), leafM = matte('#3f7a35', 0.9, 'leaf').clone();
  root.add(mesh(mergeGeometries([tube([[TX - 0.02, G - 0.02, TZ], [TX + 0.02, G + 0.4, TZ], [TX - 0.02, G + 0.8, TZ], [TX + 0.03, G + 1.3, TZ]], 0.12, 0.06, 20, 14), tube([[TX, G + 0.86, TZ], [TX + 0.22, G + 1.16, TZ + 0.1], [TX + 0.55, G + 1.26, TZ + 0.2], [TX + 0.95, G + 1.24, TZ + 0.26]], 0.055, 0.016, 22, 10), tube([[TX, G + 0.7, TZ], [TX - 0.2, G + 1, TZ + 0.05], [TX - 0.34, G + 1.2, TZ]], 0.04, 0.014), ...[0.4, 1.9, 3.3, 4.9].map((r) => tube([[TX, G + 0.16, TZ], [TX + 0.11 * Math.cos(r), G + 0.05, TZ + 0.11 * Math.sin(r)], [TX + 0.22 * Math.cos(r), G - 0.01, TZ + 0.22 * Math.sin(r)]], 0.05, 0.012, 8, 8))]), bark));
  const BL = [[-1.3, 1.55, -0.26, 0.3], [-1.55, 1.42, -0.2, 0.22], [-1.04, 1.6, -0.3, 0.25], [-1.44, 1.72, -0.3, 0.22], [-0.42, 1.36, 0.02, 0.1]], BU = [[0.02, 0.17, -0.3, 0.2], [-0.17, 0.12, -0.24, 0.14], [0.21, 0.13, -0.25, 0.15]];
  const blob = (list, m) => mesh(mergeGeometries(list.map(([x, y, z, r]) => rough(mergeVertices(new THREE.IcosahedronGeometry(r, 7).deleteAttribute('uv').deleteAttribute('normal')), 0.22, 14).translate(x, G + y, z))), m);
  root.add(blob(BL, matte('#2f6330', 0.95, 'leaf')), blob(BU, matte('#3a7040', 0.95, 'leaf')));
  const leafG = new THREE.BufferGeometry(); leafG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.018, 0.028, 0.006, 0, 0.032, 0, -0.018, 0.028, 0.006, 0, 0.066, 0.004], 3)); leafG.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]); leafG.computeVertexNormals(); leafM.side = THREE.DoubleSide;
  const leaves = inst(leafG, leafM, 900); for (let i = 0; i < 900; i++) { const [x, y, z, r] = i < 640 ? BL[i % 16 === 0 ? 4 : i % 4] : BU[i % 3]; a.set(rnd() - 0.5, rnd() - 0.42, rnd() - 0.3).normalize(); b.copy(a).multiplyScalar(r * 1.0).add(sv.set(x, G + y, z)); leaves.setMatrixAt(i, m4.compose(b, q.setFromEuler(e.set(rnd() * 2 - 0.4, rnd() * 6.28, rnd() * 6.28)), sv.setScalar(0.9 + rnd() * 0.8))); leaves.setColorAt(i, c.setHSL(0.29 + rnd() * 0.05, 0.45, 0.4 + rnd() * 0.25)); }
  const tuft = mergeGeometries([[-0.5, 0], [-0.2, 1.4], [0.15, 2.6], [0.45, 4], [0.05, 5.2]].map(([r, y]) => new THREE.ConeGeometry(0.006, 0.075, 4).translate(0, 0.035, 0).rotateZ(r).rotateY(y).toNonIndexed())), grass = inst(tuft, matte('#5c9a45', 0.9, 'leaf'), 420); grass.castShadow = false;
  for (let i = 0; i < 420; i++) grass.setMatrixAt(i, m4.compose(a.set((rnd() - 0.5) * 3.54, G - 0.002, i < 90 ? 0.66 : (rnd() - 0.5) * 1.36), q.setFromEuler(e.set(0, rnd() * 6.28, 0)), sv.setScalar(0.6 + rnd() * 0.8)));
  const petal = mergeGeometries(Array.from({ length: 5 }, (_, i) => new THREE.SphereGeometry(0.02, 8, 6).scale(1, 0.4, 0.8).translate(0.021, 0, 0).rotateY(i * 1.2566))), blooms = inst(petal, matte('#fdfaf0', 0.7), 11), stalks = inst(new THREE.CylinderGeometry(0.004, 0.005, 0.13, 6).translate(0, 0.065, 0), matte('#4f8a3c'), 11);
  for (let i = 0; i < 11; i++) { const x = -0.75 + i * 0.105 + rnd() * 0.05, z = 0.32 + rnd() * 0.24, h = 0.75 + rnd() * 0.5; stalks.setMatrixAt(i, m4.compose(a.set(x, G, z), q.identity(), sv.set(1, h, 1))); blooms.setMatrixAt(i, m4.compose(a.set(x, G + 0.13 * h, z), q.setFromEuler(e.set(0.75, rnd() * 3, 0)), sv.setScalar(0.85 + rnd() * 0.4))); }
  /* a cottage with a lamp in the window, and a fence */
  const HX = 1.22, HZ = -0.28, cot = new THREE.Group(), wall = matte('#e2d3bb', 0.9, 'stone'), tile = matte('#8e4a3a', 0.85, 'stone'), trim = wood('#f0e6d4'), plank = wood('#8a5a34');
  cot.add(box(0.74, 0.56, 0.5, wall, HX, G + 0.28, HZ, 0.012)); const gable = new THREE.Shape([new THREE.Vector2(-0.37, 0), new THREE.Vector2(0.37, 0), new THREE.Vector2(0, 0.31)]); cot.add(mesh(new THREE.ExtrudeGeometry(gable, { depth: 0.48, bevelEnabled: false }), wall, HX, G + 0.555, HZ - 0.24));
  for (const s of [-1, 1]) for (let r = 0; r < 6; r++) { const t = (r + 0.5) / 6, o = box(0.105, 0.022, 0.62, tile, HX + s * (0.43 - 0.43 * t), G + 0.525 + 0.36 * t, HZ, 0.008); o.rotation.z = -s * 0.62; cot.add(o); }
  cot.add(box(0.11, 0.3, 0.11, matte('#a4604a', 0.95, 'stone'), HX + 0.2, G + 0.86, HZ - 0.08, 0.01), box(0.17, 0.34, 0.02, plank, HX + 0.17, G + 0.175, HZ + 0.255, 0.01), box(0.215, 0.025, 0.03, trim, HX + 0.17, G + 0.36, HZ + 0.258, 0.008), mesh(new THREE.SphereGeometry(0.012, 12, 8), matte('#e0b341', 0.3), HX + 0.115, G + 0.18, HZ + 0.275));
  for (const [x, y, w, h] of [[-0.16, 0.33, 0.24, 0.025], [-0.16, 0.13, 0.27, 0.03], [-0.27, 0.23, 0.022, 0.2], [-0.05, 0.23, 0.022, 0.2], [-0.16, 0.23, 0.014, 0.2], [-0.16, 0.23, 0.2, 0.014]]) cot.add(box(w, h, 0.03, trim, HX + x, G + y, HZ + 0.258, 0.006));
  for (let i = 0; i < 6; i++) cot.add(box(0.05, 0.27, 0.022, trim, 0.38 + i * 0.082, G + 0.135, -0.36, 0.01)); for (const y of [0.08, 0.2]) cot.add(box(0.5, 0.03, 0.02, trim, 0.585, G + y, -0.378, 0.008)); root.add(bakeAll(cot));
  root.add(mesh(new THREE.PlaneGeometry(0.21, 0.19), new THREE.MeshStandardMaterial({ color: '#ffcf70', emissive: '#ffb23c', emissiveIntensity: 1.1 }), HX - 0.16, G + 0.23, HZ + 0.253));
  const moon = new THREE.PointLight('#a9c2ff', 0, 0, 0); moon.position.set(0.9, 3.6, 2.6); root.add(moon);

  /* what can send an echo back: points on the front of each thing */
  const pts = [], add = (kind, x, y, z) => pts.push({ kind, p: V(x, y, z), hit: -1, back: -99, seen: -99, loud: pts.length % 7 === 0 });
  const dome = (kind, [x, y, z, r], n) => { for (let i = 0; i < n; i++) { const h = 1 - (2 * (i + 0.5)) / n, w = Math.sqrt(1 - h * h), g = i * 2.39996; if (Math.sin(g) * w < 0.05) continue; add(kind, x + r * 1.08 * w * Math.cos(g), G + y + r * 1.08 * h, z + r * 1.08 * w * Math.sin(g)); } };
  BL.slice(0, 4).forEach((o) => dome('tree', o, 60)); for (let i = 0; i < 14; i++) { add('tree', TX - 0.06 + (i % 2) * 0.1, G + 0.06 + i * 0.075, TZ + 0.12); } for (let i = 0; i < 8; i++) add('tree', TX + 0.2 + i * 0.09, G + 1.15 + 0.11 * Math.sin(i * 0.4), TZ + 0.14 + i * 0.015);
  BU.forEach((o) => dome('bush', o, 44)); for (let i = 0; i < 6; i++) for (const y of [0.05, 0.14, 0.24]) add('fence', 0.38 + i * 0.082, G + y, -0.34);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) add('house', HX - 0.35 + i * 0.0875, G + 0.04 + j * 0.1, HZ + 0.28); for (let r = 0; r < 6; r++) for (let i = 0; i <= 8 - r * 1.4; i++) add('house', HX + (i - (8 - r * 1.4) / 2) * 0.095, G + 0.6 + r * 0.055, HZ + 0.33);
  const FIX = pts.length; for (let i = 0; i < 7; i++) add('moth', 0, 0, 0); pts.slice(FIX).forEach((o, i) => (o.loud = i < 2));
  const dots = inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), pts.length), LOUD = pts.filter((o) => o.loud), fly = inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffe27a', toneMapped: false }), LOUD.length); dots.castShadow = dots.receiveShadow = fly.castShadow = fly.receiveShadow = false; dots.setColorAt(0, c);
  const ringG = new THREE.RingGeometry(0.955, 1, 72), rings = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: '#8fe3ff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.visible = false; m.userData = { age: 9, reach: 1 }; root.add(m); return m; });

  /* the bat and the two moths */
  const bat = makeBat(), HOME = V(-0.62, G + 1.055, 0.02), at = HOME.clone(), vel = V(0, 0, 0), target = V(0, 0, 0), heading = V(0, -1, 0), back = V(0, 0, -1), qGoal = new THREE.Quaternion(); bat.root.scale.setScalar(1.3); root.add(bat.root);
  const moths = [makeMoth(false), makeMoth(true)], mp = V(0.35, G + 0.85, 0.25), mv = V(0, 0, 0), way = V(0.4, G + 0.9, 0.25); moths.forEach((m) => root.add(m));
  let now = 0, kind = 0, mothOn = true, grow = 1, state = 'home', open = 0, beat = 0, shout = 0, scoop = 0, since = 0, calls = [], callsMade = 0, hunted = 0, gone = 0, known = false, jam = 0, misses = 0, free = true, hold = false, tease = 0, told = {}, click = 0, wait = 0, wander = 0;
  const bar = V(0, 0, 0), tag = V(0, 0, 0), M = new THREE.Matrix4(), X = V(0, 0, 0), Z = V(0, 0, 0);
  function ring(p, reach, color) { const m = rings.find((o) => !o.visible) ?? rings.reduce((x, y) => (x.userData.age > y.userData.age ? x : y)); m.position.copy(p); m.position.z += 0.02; m.userData = { age: 0, reach }; m.material.color.set(color); m.visible = true; }
  function call(reach = 3.1) { since = 0; shout = 1; mouthAt(bar); calls.push({ p: bar.clone(), t: now, r: 0, reach }); ring(bar, reach, '#8fe3ff'); if (calls.length > 12) calls.shift(); }
  function mouthAt(o) { return o.set(0, 0.15, 0.03).multiplyScalar(1.3).applyQuaternion(bat.root.quaternion).add(at); }
  function newMoth(k) { kind = k; mothOn = true; grow = 0; known = false; jam = misses = 0; mp.set(0.75, G + 0.95, 0.28); way.copy(mp); }
  const press = () => { talk.hurry(); wait = 0; };
  function doCall() { press(); callsMade++; call(); sound.clink(1.5); told = {}; if (state === 'home') talk.speak('The bat calls! Watch the sound fly away, and come back.'); }
  function hunt() { press(); if (state !== 'home') { talk.speak('She is hunting! Listen, her calls get faster.'); return; } if (!mothOn) newMoth(kind); fly0(); talk.speak(kind ? 'Off she goes! But this moth has a trick.' : 'Off she goes! Her calls get faster, and faster!'); }
  function fly0() { state = 'hunt'; gone = 0; known = false; misses = 0; jam = 0; free = true; hold = false; vel.set(0.25, -0.5, 0.25); sound.whoosh(0.4); since = 9; }
  function swap() { press(); if (state !== 'home') state = 'back'; newMoth(kind ? 0 : 1); sound.pop(1.3); talk.speak(kind ? 'A tiger moth! It has a trick. Press Hunt!' : 'A plain brown moth. Press Hunt!'); }
  function reset(quiet) { state = 'home'; at.copy(HOME); vel.set(0, 0, 0); open = scoop = 0; calls = []; callsMade = hunted = 0; pts.forEach((o) => { o.hit = -1; o.back = o.seen = -99; }); rings.forEach((r) => (r.visible = false)); newMoth(0); grow = 1; free = true; hold = false; told = {}; talk.reset(); if (!quiet) { press(); sound.pop(0.8); talk.speak('The bat is back on her branch. Press Call!'); } }
  const hitBat = touchBox(0.5, 0.5, 0.4, 0, 0, 0), hitMoth = touchBox(0.34, 0.34, 0.34, 0, 0, 0), hitAll = touchBox(3.6, 2, 0.05, 0, TOP + 1.05, -0.6); root.add(hitBat, hitMoth, hitAll);
  const tagAt = (x, y, z) => () => tag.set(x, y, z);
  reset(true);

  return {
    root, name: 'Listening bat', color: '#2b3566', dark: true, hello: 'How does a bat find a moth in the dark? Press Call, and watch the sound!',
    facts: ['A call bounces off things and comes back. That is an echo!', 'A far away thing sends its echo back later than a near one.', 'Bats are not blind. They can see, but in the dark they listen too.', 'Real bat calls are too high for our ears. We made these ones low, so that you can hear them.', 'A bat wing is a hand! It has a thumb and four very long fingers.', 'Some tiger moths click back at the bat. The clicks mix up the echoes!'],
    ask: ['Which echo came back first, the tree or the house?', 'Why does the bat call faster near the moth?', 'Can you find the fingers in the wing?'],
    home: 'Stand far from a big wall outside, and clap once. Do you hear a second clap? That is an echo. Then play bat and moth: with eyes closed, one calls “bat”, the other answers “moth”.',
    science: 'Finding things by their echoes is called echolocation. A little brown bat’s calls sweep from about 80 down to 40 kilohertz, well above the 20 kilohertz that people can hear at best. It makes about 20 calls a second while cruising, and up to about 200 a second just before it grabs an insect (the “feeding buzz”). Here sound is slowed down about 200 times, each call is lowered, and there are far fewer of them; but the bat really knows only what the echoes tell it. Bats can see too. Their wings are hands: a short thumb and four long fingers joined by thin skin. They often scoop up insects with a wing or the tail skin. Some tiger moths make their own clicks. In a 2009 experiment, one kind (Bertholdia trigona) jammed the sonar of big brown bats this way. The bat and the moths are drawn far too big for the house.',
    view: { at: [0, 1.4, 0], w: 3.75, h: 2.2, pitch: 0.16 },
    show: () => [V(HOME.x, HOME.y, HOME.z + 0.2)],
    names: [['Little brown bat', () => (state === 'home' ? tag.set(HOME.x + 0.12, HOME.y - 0.36, 0.3) : null)], ['Oak tree', tagAt(TX, G + 0.36, 0.2)], ['House', tagAt(HX, G - 0.02, 0.35)], ['Moth', () => (mothOn && !kind && state === 'home' ? tag.set(mp.x, mp.y - 0.17, mp.z) : null)], ['Tiger moth', () => (mothOn && kind && state === 'home' ? tag.set(mp.x, mp.y - 0.17, mp.z) : null)]],
    next: () => (state !== 'home' || (callsMade && now - calls.at(-1)?.t < 3.5) ? null : !callsMade ? 'call' : hunted === 0 ? 'hunt' : hunted === 1 && !kind ? 'moth' : hunted === 1 ? 'hunt' : 'again'),
    get state() { return { state, known, d: +at.distanceTo(mp).toFixed(2), hunted, misses, calls: calls.length }; },
    story: [
      { say: 'It is night in the garden. A little brown bat wakes up, hanging upside down.', do() { reset(true); hold = true; mothOn = false; tease = 1; }, hold: 0.6, see: { at: [-0.6, 1.5, 0], w: 1.7, h: 1.15, pitch: 0.1 } },
      { say: 'She is hungry. But it is so dark! How can she find her dinner?', hold: 1, see: null },
      { say: 'Bats are not blind. They can see. But at night, they use their ears, too.', do() { tease = 2; }, hold: 1, see: { at: [-0.6, 1.42, 0], w: 0.95, h: 0.68, pitch: 0.06 } },
      { say: 'She calls! The sound flies out in a ring, like a ring on a pond.', do() { call(); sound.clink(1.5); }, hold: 2, see: null },
      { say: 'It hits the tree and bounces back. That is an echo! The house is far away, so its echo comes later.', do() { call(); sound.clink(1.5); }, hold: 2.6 },
      { say: 'Now she flies! Her wings are hands, with very long fingers and thin skin between them.', do() { state = 'show'; sound.whoosh(0.4); }, hold: 2, see: { at: [0, 1.5, 0.3], w: 1.75, h: 1.2, pitch: 0.12 } },
      { say: 'An echo from something small! It is a moth. She calls faster, and faster, and faster!', do() { newMoth(0); state = 'hunt'; hold = false; gone = 0; free = false; }, hold: 3, see: null },
      { say: 'Got it! She scoops it up with the skin of her tail. Yum!', do() { free = true; }, hold: 2 },
      { say: 'Real bat calls are too high for our ears. We made these low, so that you can hear them.', hold: 0.8 },
      { say: 'All night long she hunts. When the sun comes up, she goes to sleep.', do() { if (state === 'hunt') { mothOn = false; } state = 'back'; }, hold: 2, see: { at: [-0.6, 1.5, 0], w: 1.7, h: 1.15, pitch: 0.1 } },
    ],
    actions: [
      { id: 'call', label: 'Call', icon: '<circle cx="9" cy="20" r="4" fill="#8a5a34"/><path d="M17 13a10 10 0 0 1 0 14M23 9a16 16 0 0 1 0 22M29 5a22 22 0 0 1 0 30" stroke="#2f8fe0" stroke-width="3.500"/>', run: doCall },
      { id: 'hunt', label: 'Hunt', icon: '<path d="M20 15c-2-3-5-4-8-3-4 0-7 3-9 7 3-1 5 0 6 2 2-2 4-1 5 1 2 0 4 2 6 6 2-4 4-6 6-6 1-2 3-3 5-1 1-2 3-3 6-2-2-4-5-7-9-7-3-1-6 0-8 3z" fill="#7a5333"/><path d="M17 14l-1-5 4 3 4-3-1 5" fill="#7a5333"/>', run: hunt },
      { id: 'moth', label: 'New moth', icon: '<path d="M20 18C15 8 5 7 4 13c0 7 8 10 15 9M20 18C25 8 35 7 36 13c0 7-8 10-15 9" fill="#f08a34"/><path d="M19 22c-7 2-10 6-8 10 4 3 8-3 9-8 1 5 5 11 9 8 2-4-1-8-8-10" fill="#ffc46b"/><path d="M20 14v14M20 14l-4-7M20 14l4-7" stroke-width="3"/>', run: swap },
      { id: 'again', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 11" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run: () => reset(false) },
    ],
    leave() { reset(true); talk.reset(); },
    tap(ray) { if (ray.intersectObject(hitMoth)[0] && mothOn && state === 'home' && callsMade) hunt(); else if (ray.intersectObjects([hitBat, hitAll])[0]) doCall(); },
    update(dt, t, active, dim) {
      now += dt; since += dt; talk.tick(dt); const loud = active; if (hold && !telling()) { hold = false; reset(true); } if (!free && !telling()) free = true;
      moon.intensity = 2.6 * dim; sky.material.emissiveIntensity = 0.25 + 0.35 * dim; shout = Math.max(0, shout - dt * 3.2); jam = Math.max(0, jam - dt);
      /* the moth flutters about, never in a straight line */
      if ((wander -= dt) < 0) { wander = 0.5 + Math.random() * 0.7; const near = state === 'home' || state === 'back'; way.set((near ? 0.2 : -0.35) + Math.random() * (near ? 0.6 : 1.25), G + 0.72 + Math.random() * 0.55, 0.15 + Math.random() * 0.25); }
      const tired = gone > 10 && !kind ? 0.3 : 1; a.subVectors(way, mp); a.setLength(Math.min(0.32 * tired, a.length())); mv.lerp(a, 1 - Math.exp(-3 * dt)); mp.addScaledVector(mv, dt); grow = Math.min(1, grow + dt * 1.6);
      moths.forEach((m, i) => { m.visible = mothOn && i === kind; if (!m.visible) return; m.position.set(mp.x, mp.y + 0.022 * Math.sin(t * 8.3), mp.z); m.rotation.set(-0.15, 0, -mv.x * 1.6 + 0.2 * Math.sin(t * 2.7)); m.scale.setScalar(1.25 * Math.max(0.01, grow)); m.userData.flap(t * 21); });
      hitMoth.position.copy(mp); for (let i = 0; i < 7; i++) pts[FIX + i].p.set(mp.x + [0, 0, 0.07, -0.07, 0.045, -0.045, 0][i], mp.y + [0, 0.03, 0.03, 0.03, -0.04, -0.04, -0.05][i], mp.z + 0.03);
      /* sound: out at one speed, and back at the same speed */
      calls = calls.filter((o) => {
        const r0 = o.r; o.r = (now - o.t) * SPEED; for (const p of pts) { if (p.hit >= 0 || (p.kind === 'moth' && !mothOn)) continue; const d = p.p.distanceTo(o.p); if (d > r0 && d <= o.r && d < o.reach) { p.hit = now; p.seen = now; p.was = p.kind === 'moth' ? p.p.clone() : p.p; if (kind && p === pts[FIX] && state === 'hunt') answer(); } } return o.r < o.reach;
      });
      function answer() { if (at.distanceTo(mp) > 0.75) return; if (jam < 0.2) misses++; jam = 1.1; ring(mp, 0.55, '#ffb35c'); if (loud) sound.click(); }
      const ear = mouthAt(bar); let near = 0;
      pts.forEach((p, i) => {
        if (p.hit >= 0 && (now - p.hit) * SPEED >= p.was.distanceTo(ear)) {
          p.hit = -1; p.back = now;
          if (p.kind === 'moth') { if (i === FIX) { known = true; target.copy(p.was); if (jam > 0) target.add(a.set((Math.random() - 0.5) * 1.3, 0.25 + Math.random() * 0.5, (Math.random() - 0.5) * 0.3)); if (!told.moth) { told.moth = now; if (loud && state === 'home') sound.pop(1.9); } } }
          else if (!told[p.kind]) { told[p.kind] = now; if (loud && state === 'home') sound.pop(p.kind === 'tree' ? 1.5 : p.kind === 'house' ? 0.8 : 1.1); }
        }
        const heard = Math.max(0, 1 - (now - p.back) / (p.kind === 'moth' ? 1.2 : GLOW)), flash = Math.max(0, 1 - (now - p.seen) / 0.25), k = Math.max(heard, flash); near += k;
        dots.setMatrixAt(i, m4.makeScale(1, 1, 1).scale(sv.setScalar(k > 0.01 ? 0.0065 + 0.0075 * k : 0.00001)).setPosition(p.p.x, p.p.y, p.p.z)); dots.setColorAt(i, c.set(p.kind === 'moth' ? '#ffd23f' : '#58d8ff').multiplyScalar(0.25 + 0.95 * Math.max(heard, flash * 0.8)));
      });
      dots.visible = near > 0; dots.instanceMatrix.needsUpdate = dots.instanceColor.needsUpdate = true;
      LOUD.forEach((p, i) => { if (p.hit < 0) { fly.setMatrixAt(i, m4.makeScale(1e-5, 1e-5, 1e-5)); return; } a.copy(p.was); const d = a.distanceTo(ear), k = Math.min(1, ((now - p.hit) * SPEED) / Math.max(0.01, d)); a.lerp(ear, k); fly.setMatrixAt(i, m4.makeScale(0.013, 0.013, 0.013).setPosition(a.x, a.y, a.z + 0.03)); }); fly.instanceMatrix.needsUpdate = true;
      for (const m of rings) if (m.visible) { const u = m.userData; u.age += dt; const r = u.age * SPEED; m.scale.setScalar(r + 0.02); m.material.opacity = 0.75 * Math.max(0, 1 - r / u.reach) ** 1.3; if (r > u.reach) m.visible = false; }
      /* the bat */
      const flying = state !== 'home'; open += ((flying ? 1 : tease === 2 && hold ? 0.18 : 0) - open) * (1 - Math.exp(-(flying ? 7 : 5) * dt));
      if (state === 'hunt') {
        gone += dt; const d = known ? at.distanceTo(target) : 1.2; if (since > Math.max(0.085, Math.min(0.62, d * 0.5))) { call(Math.max(0.7, d + 1.1)); if (loud) sound.click(); }
        a.copy(known ? target : way); if (!free) a.add(b.subVectors(at, mp).setLength(0.24)); a.sub(at); const far = a.length(); a.setLength(Math.min(0.85, 0.25 + far * 2.2)); vel.lerp(a, 1 - Math.exp(-5.5 * dt));
        const gap = at.distanceTo(mp); if (free && !kind && gap < 0.13) { state = 'caught'; click = 0; mothOn = false; known = false; if (loud) { sound.pop(0.7); sound.brush(); } if (!telling()) { hunted = Math.max(hunted, 1); talk.hurry(); talk.speak('Got it! She scooped up the moth with her tail.'); } }
        else if (kind && misses > 3 && !jam) { state = 'back'; if (!telling()) { hunted = 2; talk.hurry(); talk.speak('Click, click! The tiger moth mixed up her echoes, and got away!'); } }
        else if (kind && gone > 16) misses = 9;
      } else if (state === 'caught') { click += dt; vel.multiplyScalar(Math.exp(-2 * dt)); vel.y += 0.5 * dt; if (click > 0.9) state = telling() ? 'show' : 'back'; }
      else if (state === 'show') { a.set(0.05 + 0.42 * Math.cos(t * 0.85), G + 1.02 + 0.1 * Math.sin(t * 1.7), 0.32 + 0.12 * Math.sin(t * 0.85)).sub(at).multiplyScalar(2.2); a.setLength(Math.min(0.8, a.length())); vel.lerp(a, 1 - Math.exp(-4 * dt)); }
      else if (state === 'back') { a.copy(HOME); a.y += at.distanceTo(HOME) > 0.5 ? 0.02 : 0; a.sub(at); const far = a.length(); a.setLength(Math.min(0.9, far * 3)); vel.lerp(a, 1 - Math.exp(-6 * dt)); if (far < 0.05) { state = 'home'; at.copy(HOME); vel.set(0, 0, 0); if (loud) sound.click(); if (!telling()) tease = 0; } }
      at.addScaledVector(vel, dt); at.z = Math.min(0.45, Math.max(0.02, at.z)); at.y = Math.max(G + 0.25, at.y);
      const landing = state === 'back' ? S(at.distanceTo(HOME), 0.12, 0.4) : 1; if (flying && landing > 0.5) { heading.copy(vel).setLength(1); heading.y = heading.y * 0.6 + 0.28; heading.normalize(); back.set(0, 0.8, 0.62); } else { heading.set(0, -1, 0); back.set(0, 0, -1); }
      if (heading.lengthSq() < 0.5) heading.set(1, 0, 0); Z.copy(back).addScaledVector(heading, -back.dot(heading)).normalize().negate(); X.crossVectors(heading, Z).normalize(); M.makeBasis(X, heading, Z); qGoal.setFromRotationMatrix(M); if (state === 'home') qGoal.premultiply(q.setFromEuler(e.set(0, 0.22 * Math.sin(t * 0.7) + (tease === 2 ? 0.4 * Math.sin(t * 1.6) : 0), 0.03 * Math.sin(t * 1.1)))); bat.root.quaternion.slerp(qGoal, 1 - Math.exp(-9 * dt));
      beat += dt * (flying ? 17 : 0); scoop += ((state === 'caught' ? 1 : 0) - scoop) * (1 - Math.exp(-12 * dt)); bat.root.position.copy(at); if (flying) bat.root.position.y += 0.012 * Math.cos(beat); hitBat.position.copy(at); bat.pose(open, beat, shout, scoop);
      /* what there is to say */
      if (!active || telling() || state !== 'home' || !callsMade) return; wait += dt;
      if (callsMade === 1 && hunted === 0) { if (told.house && now - told.house > 0.4 && talk.remark('late', 'The tree is near, so its echo came first. The house is far, so its echo came last!')) wait = 0; else if (wait > 6 && talk.remark('hunt', 'The yellow dots are a moth! Press Hunt.')) wait = 0; }
      if (hunted === 1 && wait > 7 && mothOn === false) talk.remark('trick', 'Some moths have a trick. Press New moth!');
    },
  };
}
