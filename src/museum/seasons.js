import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, bumps, card, glass, matte, mesh, metal, narrator, surface, table, touchBox, wood } from './things.js';

// One apple tree through the year. Two things drive it: `light` (how high the sun climbs and how long the day is) and
// `warmth`, which follows a few weeks later. Each leaf opens when it is warm enough for it, loses its green when the days
// get short, and lets go when it is too cold; no season is a fixed picture. The buds for spring are there all winter.
// Why it happens is shown by the Earth board: the axis always leans the same way, so our half leans to the sun in summer.
const TOP = 0.5, TAU = Math.PI * 2, S = THREE.MathUtils.smoothstep, BACK = -0.62, TX = -0.28, TZ = -0.02, GROUND = TOP + 0.1;
const STOPS = [0.02, 0.3, 0.55, 0.8], NL = 640, NF = 130, NA = 11, NS = 90, NT = 150;
const light = (y) => -Math.cos(TAU * y), warmth = (y) => -Math.cos(TAU * (y - 0.08));
const mod = (y) => y - Math.floor(y), telling = () => document.body.classList.contains('telling');
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function growTree() {
  const parts = [], tips = [], snow = [], up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  const limb = (from, dir, len, r, level) => {
    const to = from.clone().addScaledVector(dir, len), r2 = r * 0.68;
    parts.push(new THREE.CylinderGeometry(r2, r, len * 1.04, level < 2 ? 14 : 7, 1, true).applyMatrix4(new THREE.Matrix4().compose(from.clone().lerp(to, 0.5), q.setFromUnitVectors(up, dir), one)), new THREE.SphereGeometry(r2, 8, 6).translate(to.x, to.y, to.z));
    if (level > 0) for (const k of [0.3, 0.7]) snow.push({ p: from.clone().lerp(to, k).add(new THREE.Vector3(0, r * 0.8, 0)), s: r * 1.1 + 0.014 });
    if (level >= 2) for (let i = 0; i < 3; i++) tips.push(from.clone().lerp(to, 0.35 + i * 0.32));
    if (level === 4) return;
    const n = level === 0 ? 5 : level === 1 ? 3 : 2, turn = rnd() * TAU;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * TAU + rnd() * 0.5, lean = level === 0 ? 0.75 : 0.62, d = dir.clone().multiplyScalar(Math.cos(lean)).add(new THREE.Vector3(Math.cos(a) * 1.05, 0.1, Math.sin(a) * 0.75).multiplyScalar(Math.sin(lean))).normalize();
      limb(to.clone().addScaledVector(dir, level === 0 ? -0.05 * i : 0), d, len * (level === 0 ? 0.62 : 0.72) * (0.9 + rnd() * 0.2), r2 * (level === 0 ? 0.62 : 0.8), level + 1);
    }
  };
  limb(new THREE.Vector3(0, 0, 0), up.clone(), 0.62, 0.105, 0);
  return { geo: mergeGeometries(parts.map((g) => g.toNonIndexed())), tips, snow };
}
function leafShape(len, wide) { // folded a little along the middle, so it catches the light
  const n = 6, p = [], g = new THREE.BufferGeometry(), at = (i, s) => { const k = i / n; return [k * len, s ? Math.sin(k * Math.PI) ** 0.8 * wide * 0.28 : 0, s * Math.sin(k * Math.PI) ** 0.8 * wide]; };
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = at(i, 0), b = at(i + 1, 0), c = at(i, s), d = at(i + 1, s); s > 0 ? p.push(...a, ...c, ...b, ...b, ...c, ...d) : p.push(...a, ...b, ...c, ...b, ...d, ...c); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}

/* an apple with a dimple and a stalk */
function appleShape() {
  const pts = [[0, -0.05], [0.022, -0.06], [0.048, -0.045], [0.066, 0], [0.06, 0.036], [0.036, 0.055], [0.014, 0.05], [0, 0.034]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(18).map((v) => v.setX(Math.max(0, v.x))), 22);
}
/* the Earth: a simple map of the real continents, wrapped around a ball */
function globe(r) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#2f7fc4'; g.fillRect(0, 0, 1024, 512);
  const land = (color, list) => { g.fillStyle = color; for (const p of list) { g.beginPath(); p.forEach(([lon, lat], i) => { const x = ((lon + 180) / 360) * 1024, y = ((90 - lat) / 180) * 512; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fill(); g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = color; g.stroke(); } };
  land('#5f9e4c', [
    [[-165, 65], [-140, 69], [-95, 71], [-82, 68], [-93, 58], [-80, 52], [-65, 59], [-56, 51], [-70, 43], [-81, 31], [-81, 26], [-90, 30], [-97, 26], [-95, 18], [-87, 21], [-83, 10], [-105, 21], [-117, 33], [-124, 42], [-130, 54], [-150, 60]],
    [[-78, 8], [-62, 10], [-50, 0], [-35, -6], [-40, -20], [-57, -36], [-66, -46], [-70, -54], [-74, -45], [-71, -20], [-81, -5]],
    [[-9, 37], [-9, 43], [0, 48], [8, 55], [12, 64], [25, 70], [60, 69], [100, 76], [140, 72], [178, 66], [160, 60], [140, 54], [130, 42], [121, 31], [108, 19], [104, 2], [98, 14], [90, 22], [80, 9], [72, 20], [58, 25], [50, 30], [36, 36], [27, 38], [18, 41], [5, 43]],
    [[-6, 35], [10, 37], [32, 31], [43, 12], [51, 11], [40, -3], [40, -16], [32, -27], [19, -34], [12, -17], [9, 4], [-8, 5], [-17, 15]],
    [[114, -22], [131, -12], [142, -11], [153, -27], [146, -38], [130, -32], [115, -34]], [[36, 28], [48, 29], [58, 22], [45, 13]]]);
  land('#d9b878', [[[-12, 30], [30, 29], [34, 18], [-14, 17]], [[40, 27], [50, 26], [52, 19], [46, 17]], [[120, -20], [138, -20], [138, -29], [122, -29]]]);
  land('#ffffff', [[[-52, 82], [-22, 82], [-22, 71], [-42, 61], [-53, 68]], [[-180, -73], [-60, -70], [0, -70], [90, -67], [180, -73], [180, -90], [-180, -90]]]); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 1024, 26);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return mesh(new THREE.SphereGeometry(r, 48, 32), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
}

export function createSeasons({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.7, 1.75, TOP, 0.05));
  /* sky, hills and meadow */
  const skyM = matte('#ffffff', 1), sky = box(3.5, 2.25, 0.05, skyM, 0, TOP + 1.13, BACK - 0.05, 0.04); sky.castShadow = false; root.add(sky); const frame = wood('#c98f55'); for (const s of [-1, 1]) root.add(box(0.07, 2.31, 0.11, frame, s * 1.77, TOP + 1.155, BACK - 0.04, 0.02)); root.add(box(3.61, 0.07, 0.11, frame, 0, TOP + 2.28, BACK - 0.04, 0.02));
  const farM = matte('#7cc56a', 1, 'leaf'), far = mesh(new THREE.SphereGeometry(1, 48, 20, 0, TAU, 0, Math.PI / 2), farM, 0.5, GROUND - 0.03, BACK + 0.04); far.scale.set(1.15, 0.34, 0.05); const far2 = mesh(far.geometry, farM, -0.95, GROUND - 0.03, BACK + 0.03); far2.scale.set(0.78, 0.46, 0.04); root.add(far, far2);
  const groundM = matte('#7cc56a', 1, 'soil'), mound = mesh(new THREE.CylinderGeometry(1.62, 1.7, 0.1, 72), groundM, 0, TOP + 0.05, -0.02); mound.scale.set(1.05, 1, 0.4); root.add(mound);
  const sun = mesh(new THREE.SphereGeometry(0.17, 32, 24), new THREE.MeshStandardMaterial({ color: '#ffd02e', emissive: '#ffb300', emissiveIntensity: 0.4, envMapIntensity: 0.2 }), -1.35, 0, BACK + 0.08); sun.scale.z = 0.35; sun.castShadow = false; root.add(sun);
  /* the tree */
  const limbs = growTree(), bark = matte('#6f5443', 0.98, 'soil'), tree = new THREE.Group(); tree.position.set(TX, GROUND - 0.01, TZ); root.add(tree); tree.add(mesh(limbs.geo, bark)); for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4, r = mesh(new THREE.ConeGeometry(0.05, 0.24, 10), bark, Math.cos(a) * 0.12, 0.015, Math.sin(a) * 0.12); r.rotation.set(Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25); tree.add(r); }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), v4 = new THREE.Vector3(), s4 = new THREE.Vector3(), c4 = new THREE.Color();
  const inst = (geo, mat, n, on = tree) => { const o = new THREE.InstancedMesh(geo, mat, n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; on.add(o); return o; };
  const near = (i, spread) => limbs.tips[(i * 7) % limbs.tips.length].clone().add(new THREE.Vector3((rnd() - 0.5) * spread, (rnd() - 0.4) * spread, (rnd() - 0.5) * spread));
  const leafM = matte('#ffffff', 0.7, 'leaf'); leafM.side = THREE.DoubleSide; const leaves = inst(leafShape(0.185, 0.055), leafM, NL);
  const FALL = ['#ecc02c', '#e3a726', '#d98d2a', '#f0cf4a', '#c9a23a'].map((c) => new THREE.Color(c)), GREEN = ['#4fa53a', '#63b545', '#3f9436'].map((c) => new THREE.Color(c)), YOUNG = new THREE.Color('#a6dc5a');
  const L = Array.from({ length: NL }, (_, i) => { const p = near(i, 0.2); return { p, r: [rnd() * 1.6 - 0.8, rnd() * TAU, rnd() * 1.2 - 0.6], size: 0.75 + rnd() * 0.5, open: -0.42 + rnd() * 0.5, dim: -0.12 + rnd() * 0.34, cold: 0.55 - rnd() * 1.25, warm: FALL[Math.floor(rnd() * 5)], green: GREEN[i % 3], mode: 0, at: new THREE.Vector3(), t: 0, end: new THREE.Vector3((rnd() - 0.5) * 1.9, 0.02 + rnd() * 0.015, 0.02 + rnd() * 0.5 - (i % 3 ? 0 : 0.35)) }; });
  const petals = []; for (let i = 0; i < 5; i++) petals.push(new THREE.SphereGeometry(0.026, 6, 4).scale(1, 0.4, 0.8).translate(0.03, 0, 0).rotateY((i / 5) * TAU).toNonIndexed()); const heart = new THREE.SphereGeometry(0.016, 6, 4).toNonIndexed();
  const flowerGeo = mergeGeometries([...petals, heart]), fc = new Float32Array(flowerGeo.attributes.position.count * 3); for (let i = 0; i < fc.length / 3; i++) c4.set(i >= fc.length / 3 - heart.attributes.position.count ? '#ffd23f' : '#ffdbe6').toArray(fc, i * 3); flowerGeo.setAttribute('color', new THREE.BufferAttribute(fc, 3));
  const blossoms = inst(flowerGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), NF), F = Array.from({ length: NF }, (_, i) => ({ p: near(i * 3 + 1, 0.16), r: [0.6 + rnd(), rnd() * TAU, 0], w: -0.6 + rnd() * 0.25, out: 0.2 + rnd() * 0.35, drop: rnd() }));
  const fruit = inst(appleShape(), matte('#ffffff', 0.35, 'skin'), NA), stalks = inst(new THREE.CylinderGeometry(0.005, 0.004, 0.07, 6).translate(0, 0.065, 0), bark, NA), A = Array.from({ length: NA }, (_, i) => { const tip = F.filter((f) => f.p.z > 0.02 && f.p.y < 1.5 && Math.abs(f.p.x) < 0.62)[i * 2] ?? F[i]; return { p: tip.p.clone().add(new THREE.Vector3(0, -0.03, 0.07)), k: rnd() }; });
  const flakeM = matte('#ffffff', 1), caps = inst(new THREE.SphereGeometry(1, 8, 6), flakeM, limbs.snow.length), flakes = inst(new THREE.SphereGeometry(0.014, 6, 5), flakeM, NS, root); flakes.castShadow = false;
  const flake = Array.from({ length: NS }, () => ({ x: (rnd() - 0.5) * 2.9, y: rnd() * 2.0, z: BACK + 0.12 + rnd() * 1.1, v: 0.22 + rnd() * 0.16 }));
  const grassGeo = mergeGeometries([-0.35, 0, 0.35].map((a) => new THREE.ConeGeometry(0.01, 0.09, 4).translate(0, 0.04, 0).rotateZ(a).toNonIndexed())), grassM = matte('#5da53c', 0.9), grass = inst(grassGeo, grassM, NT, root), T = Array.from({ length: NT }, () => { const a = rnd() * TAU, r = Math.sqrt(rnd()); return [Math.cos(a) * r * 1.6, Math.sin(a) * r * 0.6 - 0.02, 0.7 + rnd() * 0.7]; }); grass.castShadow = false;
  const fence = new THREE.Group(), plank = wood('#d8c4a0', 0.8); for (let i = 0; i < 6; i++) fence.add(box(0.035, 0.24, 0.03, plank, 0.55 + i * 0.17, GROUND + 0.1, -0.43, 0.01)); for (const y of [0.09, 0.17]) fence.add(box(0.95, 0.028, 0.02, plank, 0.975, GROUND + y, -0.41, 0.008)); root.add(fence);
  /* a nest that is hidden by the leaves in summer, and a robin that comes back in spring */
  const nest = new THREE.Group(), straw = matte('#a67c4a', 1, 'fur'); nest.position.set(0.17, 0.72, 0.16); nest.add(mesh(new THREE.TorusGeometry(0.075, 0.032, 8, 24).rotateX(Math.PI / 2), straw), mesh(new THREE.SphereGeometry(0.075, 18, 10, 0, TAU, Math.PI / 2, Math.PI / 2), straw)); const bird = new THREE.Group(), blue = matte('#6b5d55', 0.85, 'fur'); bird.position.y = 0.05; const bb = (r, m, x, y, z) => { const o = mesh(new THREE.SphereGeometry(r, 18, 14), m, x, y, z); bird.add(o); return o; }; bb(0.062, blue, 0, 0.02, 0).scale.set(1.3, 1, 1); bb(0.056, matte('#d9622b', 0.85, 'fur'), 0.026, 0.008, 0).scale.set(1.05, 0.92, 1.02); const tail = bb(0.04, blue, -0.105, 0.035, 0); tail.scale.set(1.6, 0.3, 0.6); tail.rotation.z = -0.3; bb(0.045, matte('#3d3431', 0.85, 'fur'), 0.065, 0.075, 0); bb(0.008, matte('#1c1518', 0.2), 0.095, 0.085, 0.03); const beak = mesh(new THREE.ConeGeometry(0.013, 0.04, 8).rotateZ(-Math.PI / 2), matte('#f2a51d'), 0.122, 0.07, 0); bird.add(beak); nest.add(bird); tree.add(nest);
  /* the wheel of the year */
  const wheel = new THREE.Group(), WR = 0.42; wheel.position.set(-1.33, TOP + 0.47, 0.6); wheel.rotation.x = -0.25; const oak = wood('#d79a58'); root.add(wheel, box(0.1, 0.42, 0.08, oak, -1.33, TOP + 0.2, 0.5, 0.03), box(0.5, 0.05, 0.3, oak, -1.33, TOP + 0.02, 0.52, 0.02));
  const disc = card(WR * 2, WR * 2, (c, w) => {
    const h = w / 2; c.translate(h, h); // each picture stands upright when it reaches the pointer at the top
    [['#cfe6fb', (g) => { g.strokeStyle = '#4c8fd6'; g.lineWidth = 9; for (let i = 0; i < 3; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, -52); g.lineTo(0, 52); g.stroke(); } }], ['#ffd3e3', (g) => { g.fillStyle = '#ff5f98'; for (let i = 0; i < 5; i++) { g.rotate(TAU / 5); g.beginPath(); g.arc(0, -29, 21, 0, 7); g.fill(); } g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); }], ['#a8df8c', (g) => { g.fillStyle = '#ffc91f'; g.strokeStyle = '#ffc91f'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 27, 0, 7); g.fill(); for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.beginPath(); g.moveTo(0, -38); g.lineTo(0, -54); g.stroke(); } }], ['#ffd08a', (g) => { g.fillStyle = '#e8752a'; g.rotate(0.6); g.beginPath(); g.moveTo(0, -52); g.quadraticCurveTo(48, -8, 0, 44); g.quadraticCurveTo(-48, -8, 0, -52); g.fill(); g.strokeStyle = '#a34a12'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, -30); g.lineTo(0, 60); g.stroke(); }]].forEach(([bg, draw], i) => { const a = i * (TAU / 4); c.save(); c.rotate(a); c.fillStyle = bg; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, h * 0.97, -Math.PI / 2 - TAU / 8, -Math.PI / 2 + TAU / 8); c.fill(); c.translate(0, -h * 0.6); draw(c); c.restore(); });
  }, 512); disc.position.z = 0.03; wheel.add(disc, mesh(new THREE.TorusGeometry(WR, 0.035, 12, 56), oak), mesh(new THREE.CylinderGeometry(WR, WR, 0.03, 48).rotateX(Math.PI / 2), matte('#ffffff')), mesh(new THREE.SphereGeometry(0.045, 18, 14), metal('#d9b04a'), 0, 0, 0.04));
  const tick = mesh(new THREE.ConeGeometry(0.06, 0.13, 3).rotateZ(Math.PI), matte('#e2574c'), 0, WR + 0.045, 0.05); wheel.add(tick);
  /* the looking glass: one twig, much bigger */
  const lens = new THREE.Group(), LR = 0.44; lens.position.set(1.28, TOP + 1.12, 0.32); lens.rotation.x = -0.12; root.add(lens); const paneM = matte('#eaf6ff', 0.6), pane = mesh(new THREE.SphereGeometry(LR * 2.2, 40, 10, 0, TAU, 0, 0.46).rotateX(Math.PI / 2), glass('#f2fbff', 0.1), 0, 0, -LR * 1.62); pane.castShadow = false; pane.renderOrder = 6; lens.add(pane); lens.add(mesh(new THREE.CircleGeometry(LR, 48), paneM, 0, 0, -0.1), mesh(new THREE.TorusGeometry(LR, 0.036, 16, 64), metal('#d9b04a')), mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 20), metal('#d9b04a'), 0, -LR - 0.06, 0), mesh(new THREE.CapsuleGeometry(0.045, 0.46, 8, 16), wood('#8a4f2c', 0.45), 0, -LR - 0.36, 0)); root.add(box(0.5, 0.06, 0.4, wood('#8a4f2c', 0.45), 1.28, TOP + 0.03, 0.36, 0.03));
  const twigM = matte('#8a6248', 0.95, 'soil'), twig = mesh(new THREE.CylinderGeometry(0.036, 0.055, 0.42, 14), twigM, 0, -0.21, 0); lens.add(twig);
  const budPts = [[0, 0], [0.07, 0.02], [0.088, 0.07], [0.07, 0.15], [0.035, 0.215], [0, 0.24]].map(([x, y]) => new THREE.Vector2(x, y)), budGeo = (a, b) => new THREE.LatheGeometry(new THREE.SplineCurve(budPts).getPoints(20).map((v) => v.setX(Math.max(0, v.x))), 20, a, b);
  const husk = matte('#9a5f45', 0.7, 'leaf'); husk.side = THREE.DoubleSide; const bud = new THREE.Group(); lens.add(bud); const flaps = [-1, 1].map((s) => { const f = new THREE.Group(); f.add(mesh(budGeo(s > 0 ? 0 : Math.PI, Math.PI), husk)); bud.add(f); return { f, s }; });
  const smallBud = mesh(budGeo(0, TAU), husk, 0.075, -0.17, 0.02); smallBud.scale.setScalar(0.5); smallBud.rotation.z = -0.7; lens.add(smallBud);
  const bigLeafM = matte('#63b545', 0.65, 'leaf'); bigLeafM.side = THREE.DoubleSide; const bigGeo = leafShape(0.34, 0.105), big = [0.5, 2.64, 1.57].map((a, i) => { const g = new THREE.Group(); g.position.y = 0.02; const o = mesh(bigGeo, bigLeafM); o.rotation.x = Math.PI / 2; g.add(o); g.rotation.z = a; lens.add(g); return { g, a, o, i }; });
  const cap = mesh(new THREE.SphereGeometry(0.075, 20, 12, 0, TAU, 0, Math.PI / 2), flakeM, 0, 0.225, 0); lens.add(cap);
  /* why there are seasons: the Earth goes around the sun, and it always leans the same way */
  const board = new THREE.Group(), RX = 0.56, RY = 0.2, LEAN = 0.41, earth = new THREE.Group(), ball = globe(0.15), night = mesh(new THREE.SphereGeometry(0.1535, 40, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#050a24', transparent: true, opacity: 0.62, depthWrite: false })), axis = new THREE.Group();
  const spaceCard = card(1.72, 0.98, (g, w, h) => { const s = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.6); s.addColorStop(0, '#2c3a78'); s.addColorStop(1, '#111738'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { g.globalAlpha = 0.35 + (i % 5) * 0.13; g.beginPath(); g.arc(((i * 0.618) % 1) * w, ((i * i * 0.271 + 0.1) % 1) * h, 1 + (i % 3), 0, 7); g.fill(); } g.globalAlpha = 0.55; g.strokeStyle = '#a9c4ff'; g.lineWidth = 4; g.setLineDash([14, 12]); g.beginPath(); g.ellipse(w / 2, h / 2, (RX / 1.72) * w, (RY / 0.98) * h, 0, 0, 7); g.stroke(); }, 560); spaceCard.material.transparent = false;
  const star = mesh(new THREE.SphereGeometry(0.13, 32, 24), new THREE.MeshStandardMaterial({ color: '#ffc21f', emissive: '#ff9d00', emissiveIntensity: 0.75, roughness: 1, envMapIntensity: 0.1 }), 0, 0, 0.08), home = mesh(new THREE.SphereGeometry(0.02, 14, 10), matte('#e2281f', 0.35)); night.castShadow = star.castShadow = false; { const la = 0.72, lo = -1.6; home.position.set(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)).multiplyScalar(0.155); }
  ball.add(home); axis.add(ball, mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.42, 8), matte('#ffffff', 0.4))); axis.rotation.z = -LEAN; earth.add(axis, night); board.add(box(1.84, 1.1, 0.06, oak, 0, 0, -0.035, 0.03), spaceCard, star, earth); board.position.set(0.78, TOP + 0.66, 0.74); board.rotation.x = -0.16; board.visible = false; root.add(board); let boardGoal = 0, boardNow = 0, acting = false;

  const hits = { wheel: touchBox(1, 1.1, 0.4, -1.33, TOP + 0.5, 0.62), lens: touchBox(1.05, 1.5, 0.4, 1.28, TOP + 0.9, 0.36), tree: touchBox(1.7, 2.1, 0.8, TX, TOP + 1.05, 0) }; root.add(...Object.values(hits)); const hitList = Object.values(hits);
  const tagAt = new THREE.Vector3(); let year = STOPS[2], goal = STOPS[2], pace = 0.085, shown = -1, stop = 2, peek = 0, peekFor = 0, seen = false, pull = null, slid = false, falling = 0, asked = false, whole = false, rest = 0, sup = 9;
  const jump = (n) => { // on to the next season (or all the way around)
    if (goal - year > 0.9) return; const now = STOPS.findIndex((s) => Math.abs(mod(goal) - s) < 0.02), base = Math.floor(goal); let k = now < 0 ? STOPS.findIndex((s) => s > mod(goal)) - 1 : now; if (now < 0 && k < -1) k = 3;
    const next = k + n; goal = base + Math.floor(next / 4) + STOPS[((next % 4) + 4) % 4]; if (goal <= year) goal += 1; pace = n > 1 ? 0.1 : 0.085; whole = n > 1; peekFor = 0; talk.reset(); sound.pop(0.9 + (stop % 4) * 0.12); };
  function look() { peekFor = 4.5; sound.pop(1.3); talk.hurry(); talk.speak(warmth(year) < -0.55 ? 'Little buds! Tiny new leaves are folded up inside. The tree is only resting!' : warmth(year + 0.001) > warmth(year) && warmth(year) < 0.3 ? 'Pop! The bud is opening. Out come the leaves!' : light(year) < 0 ? 'The leaf lets go. But look, a new bud is already there!' : 'A big green leaf! It catches the sunshine to make food.'); seen = true; }
  const angle = (ray) => { const h = ray.ray.intersectPlane(world.copy(plane).applyMatrix4(root.matrixWorld), v4); if (!h) return null; root.worldToLocal(v4); return Math.atan2(v4.x - wheel.position.x, v4.y - wheel.position.y); }, plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.62), world = new THREE.Plane();
  const put = (o, i, p, r, s, sy = s) => o.setMatrixAt(i, m4.compose(p, q4.setFromEuler(e4.set(r[0], r[1], r[2])), s4.set(s, sy, s)));
  const SKY = [['#c9d6e6', -1], ['#9fd6f7', 0], ['#63bdf2', 1]].map(([c]) => new THREE.Color(c)), LAWN = ['#c8b98a', '#78c25f'].map((c) => new THREE.Color(c)), WHITE = new THREE.Color('#ffffff');

  function dress(dt) { // everything the year does to the tree
    const y = mod(year), l = light(y), w = warmth(y), rising = y > 0.08 && y < 0.58, snow = S(-w, 0.62, 0.9); falling = 0;
    for (let i = 0; i < NL; i++) {
      const f = L[i], open = rising ? S(w, f.open, f.open + 0.45) : y < 0.08 ? 0 : 1, on = rising || (y >= 0.58 && w > f.cold), green = y > 0.5 ? S(l, f.dim - 0.3, f.dim) : 1;
      if (on) f.mode = 0; else if (f.mode === 0) { if (dt === 0 || y < 0.08) f.mode = 2; else { f.mode = 1; f.t = 0; f.at.copy(f.p); } }
      if (f.mode === 0) { put(leaves, i, f.p, f.r, f.size * open); c4.copy(f.warm).lerp(f.green, green); if (rising) c4.lerp(YOUNG, 0.75 * (1 - S(w, 0.1, 0.8))); leaves.setColorAt(i, c4); }
      else if (f.mode === 1) { falling++; f.t += dt; const k = Math.min(1, f.t / (1.6 + f.p.y * 0.8)); f.at.set(f.p.x + (f.end.x - f.p.x) * k + Math.sin(f.t * 4 + i) * 0.09 * (1 - k), f.p.y + (f.end.y - f.p.y) * k, f.p.z + (f.end.z - f.p.z) * k); e4.set(0, 0, 0); put(leaves, i, f.at, [f.r[0] * (1 - k), f.r[1] + f.t * 1.5 * (1 - k), Math.sin(f.t * 4 + i) * 0.7 * (1 - k)], f.size); leaves.setColorAt(i, f.warm); if (k >= 1) f.mode = 2; }
      else { put(leaves, i, f.end, [0, f.r[1], 0], rising ? 0 : f.size * (1 - S(snow, 0.25, 0.8))); leaves.setColorAt(i, f.warm); }
    }
    for (let i = 0; i < NF; i++) { const f = F[i]; put(blossoms, i, f.p, f.r, rising ? S(w, f.w, f.w + 0.3) * (1 - S(w, f.out, f.out + 0.2)) * 1.15 : 0); }
    for (let i = 0; i < NA; i++) { const a = A[i], size = y > 0.2 && y < 0.95 ? S(y, 0.4, 0.56) * (0.8 + 0.35 * S(y, 0.5, 0.7)) * (1 - S(y, 0.82 + a.k * 0.03, 0.85 + a.k * 0.03)) : 0; put(fruit, i, a.p, ZERO, size); put(stalks, i, a.p, ZERO, size); fruit.setColorAt(i, c4.set('#a9d14b').lerp(RED, S(y, 0.5 + a.k * 0.03, 0.6 + a.k * 0.04))); }
    for (let i = 0; i < limbs.snow.length; i++) { const k = limbs.snow[i]; put(caps, i, k.p, ZERO, k.s * snow, k.s * snow * 0.6); }
    for (const o of [leaves, blossoms, fruit, stalks, caps]) o.instanceMatrix.needsUpdate = true; leaves.instanceColor.needsUpdate = fruit.instanceColor.needsUpdate = true; caps.visible = snow > 0.01; blossoms.visible = rising; fruit.visible = stalks.visible = y > 0.38 && y < 0.9;
    skyM.color.copy(SKY[0]).lerp(SKY[1], S(l, -1, 0)).lerp(SKY[2], S(l, 0, 1)); groundM.color.copy(LAWN[0]).lerp(LAWN[1], S(w, -0.8, 0)).lerp(WHITE, snow); farM.color.copy(groundM.color).multiplyScalar(0.93); grassM.color.copy(LAWN[0]).lerp(c4.set('#5da53c'), S(w, -0.8, 0));
    for (let i = 0; i < NT; i++) { const t = T[i], h = t[2] * (0.55 + 0.6 * S(w, -0.5, 0.7)) * (1 - 0.8 * snow); grass.setMatrixAt(i, m4.makeScale(h, h, h).setPosition(t[0], GROUND - 0.01, t[1])); } grass.instanceMatrix.needsUpdate = true;
    sun.position.y = TOP + 1.28 + 0.62 * l; wheel.children[0].rotation.z = 0; disc.rotation.z = wheelTurn(y); bird.visible = y > 0.2 && y < 0.74; bird.scale.setScalar(Math.max(0.01, S(y, 0.2, 0.25) * (1 - S(y, 0.7, 0.74))));
    /* the same rules for the big twig */
    const open = rising ? S(w, -0.62, 0.02) : y < 0.08 ? 0 : 1, gone = rising || y < 0.08 ? 0 : S(-w, -0.1, 0.35); twig.scale.y = 1; bigLeafM.color.copy(FALL[1]).lerp(GREEN[1], y > 0.5 ? S(l, -0.25, 0.1) : 1); if (rising) bigLeafM.color.lerp(YOUNG, 0.7 * (1 - open));
    lensState.open = open; lensState.gone = gone; lensState.snow = snow; lensState.rising = rising;
  }
  const lensState = { open: 1, gone: 0, snow: 0, rising: false }, ZERO = [0, 0, 0], RED = new THREE.Color('#e0323c');
  // the four pictures sit a quarter apart, but the seasons' best moments are not exactly a quarter apart
  function wheelTurn(y) { for (let i = 0; i < 4; i++) { const a = STOPS[i], b = i < 3 ? STOPS[i + 1] : STOPS[0] + 1, v = y < STOPS[0] ? y + 1 : y; if (v >= a && v <= b) return (i + (v - a) / (b - a)) * (TAU / 4); } return 0; }
  dress(0);
  return {
    root, name: 'A tree all year', color: '#b7a4f2', hello: 'This is an apple tree in summer. Press Next season, and watch it change!',
    science: 'Seasons happen because the Earth leans (about 23 degrees) and keeps leaning the same way as it travels around the sun. The half that leans toward the sun gets stronger, more direct light and longer days: summer there, winter on the other half. It is not about distance: the Earth is nearest the sun in early January. Shorter, cooler days make an apple tree stop making green chlorophyll, so the yellow that was already in the leaf shows. The tree then seals off each leaf and drops it. Buds formed in summer rest through the winter cold and open in spring. A flower can become an apple after bees bring it pollen from another kind of apple tree.',
    ask: ['What changed on the tree?', 'Where did the leaves go?', 'Is the tree dead in winter? How can we find out?'],
    home: 'Pick one tree near home and visit it all year. In winter, find the buds with a magnifying glass. Look, but do not taste berries.',
    show: () => (boardGoal ? [new THREE.Vector3(-1.33, TOP + 0.62, 0.7)] : stop === 0 && !seen ? [lens.position.clone().add(v4.set(0, 0, 0.1))] : [new THREE.Vector3(-1.33, TOP + 0.62, 0.7)]),
    view: { at: [0, 1.52, 0.05], w: 3.7, h: 2.55, pitch: 0.2 },
    facts: ['The Earth leans to one side. When our side leans toward the sun, we have summer.', 'In summer the days are long and the sun is high. In winter the days are short.', 'The yellow was hiding in the leaf. When the green fades, we can see it!', 'Short, cool days tell the tree that winter is coming. So it lets its leaves go.', 'Bees carry pollen from flower to flower. Then a flower can grow into an apple!', 'When it is summer here, it is winter on the other half of the Earth!'],
    names: [['Apple tree', new THREE.Vector3(TX, TOP + 0.1, 0.72), 0], ['Year wheel', new THREE.Vector3(-1.33, TOP, 0.86), 0], ['A twig, up close', new THREE.Vector3(1.28, TOP, 0.72), 0], ['Sun', new THREE.Vector3(0.78, TOP + 0.45, 0.95), 1], ['Earth', null, 1]].map(([n, at, on]) => [n, () => { if (n !== 'Year wheel' && on !== (boardGoal ? 1 : 0)) return null; return at ?? tagAt.copy(earth.position).add(board.position).add(v4.set(0, earth.position.y > 0.02 ? 0.24 : -0.25, 0.1)); }]),
    next: () => (goal !== year || falling || pull?.moved ? null : stop === 0 && !seen && !boardGoal ? 'look' : 'next'),
    story: [
      { say: 'This is the story of one apple tree, and one whole year.', do() { year = goal = STOPS[0]; stop = 0; shown = -1; acting = true; boardGoal = 0; peekFor = 0; pull = null; }, hold: 1, see: { at: [-0.25, 1.6, 0], w: 2.6, h: 2.3, pitch: 0.15 } },
      { say: 'It is winter. The tree looks dead, but it is only resting. Look, tiny buds are waiting!', do() { peekFor = 6; seen = true; }, hold: 1.5, see: { at: [1.2, 1.5, 0.3], w: 1.5, h: 1.4, pitch: 0.12 } },
      { say: 'Spring comes. The days grow longer and warmer, and the buds pop open.', do: () => jump(1), hold: 3, see: { at: [-0.25, 1.6, 0], w: 2.6, h: 2.3, pitch: 0.15 } },
      { say: 'Bees visit the flowers. They carry yellow pollen, and that helps the flowers turn into apples.', hold: 2, see: { at: [-0.25, 1.75, 0], w: 1.6, h: 1.2, pitch: 0.15 } },
      { say: 'Summer! The sun is high. The green leaves catch the light and make food for the tree.', do: () => jump(1), hold: 3, see: null },
      { say: 'But why does summer end? Look at our Earth. It leans to one side.', do() { boardGoal = 1; }, hold: 2, see: { at: [0.78, 1.2, 0.7], w: 2, h: 1.3, pitch: 0.12 } },
      { say: 'The red dot is us. In summer, our side leans toward the sun. Then we travel on.', hold: 2 },
      { say: 'Half a year later, our side leans away from the sun. The days are short and cold.', do() { year = goal = STOPS[2]; goal = STOPS[0] + 1; pace = 0.09; }, hold: 3 },
      { say: 'Going there, we pass through fall. The green fades, and the leaves let go, one by one.', do() { year = 0.62 + Math.floor(year); goal = Math.floor(year) + STOPS[3]; pace = 0.05; shown = -1; boardGoal = 0; }, hold: 2, see: { at: [-0.25, 1.5, 0], w: 2.6, h: 2.3, pitch: 0.15 } },
      { say: 'Then it is winter again. The new buds are ready, and the year can start all over!', do: () => jump(1), hold: 2, see: null },
    ],
    actions: [
      { id: 'next', label: 'Next season', icon: '<path d="M32 13A14 14 0 1 0 34 22" stroke-width="4.500"/><path d="M34 5v10H24" stroke-width="4.500"/>', run: () => jump(1) },
      { id: 'year', label: 'Whole year', icon: '<path d="M20 20V4a16 16 0 0 1 16 16z" fill="#a8df8c"/><path d="M20 20h16a16 16 0 0 1-16 16z" fill="#ffb14a"/><path d="M20 20v16A16 16 0 0 1 4 20z" fill="#cfe6fb"/><path d="M20 20H4A16 16 0 0 1 20 4z" fill="#ffb3cf"/>', run() { jump(4); talk.speak('Around we go! Watch the tree for a whole year.'); } },
      { id: 'look', label: 'Look close', icon: '<circle cx="17" cy="17" r="12" fill="#eaf6ff"/><path d="M26 26l10 10" stroke-width="5"/><path d="M17 24c-6-5-5-9 0-14 5 5 6 9 0 14z" fill="#5da53c"/>', run: look },
      { id: 'earth', label: 'See Earth', icon: '<circle cx="20" cy="20" r="13" fill="#49a8ee"/><path d="M13 13c4-3 8-1 7 3s-6 3-6 7-4 0-4-3 1-5 3-7zM24 21c4-2 7 0 7 2-1 4-4 6-6 7-3-3-2-7-1-9z" fill="#5da53c" stroke-width="1.500"/><path d="M27 3L13 37" stroke-width="3"/>', run() { boardGoal = boardGoal ? 0 : 1; sound.pop(boardGoal ? 1.3 : 0.9); if (boardGoal) { talk.hurry(); talk.speak('The Earth goes around the sun, and it leans! Press Next season and watch.'); } } },
    ],
    get state() { return { year: +mod(year).toFixed(3), stop, moving: goal > year, falling, onTree: L.filter((f) => f.mode === 0).length, light: +light(year).toFixed(2), warmth: +warmth(year).toFixed(2) }; },
    leave() { pull = null; boardGoal = 0; talk.reset(); },
    tap(ray) { pull = null; if (slid) { slid = false; return; } const h = ray.intersectObjects(hitList)[0]; if (!h) return; h.object === hits.lens && !boardGoal ? look() : jump(1); },
    down(ray) { pull = null; slid = false; const h = ray.intersectObjects(hitList)[0]; if (h && h.object === hits.wheel) pull = { a: angle(ray), sum: 0, moved: false }; },
    move(ray) { if (!pull || pull.a === null) return; const a = angle(ray); if (a === null) return; let d = pull.a - a; d -= Math.round(d / TAU) * TAU; pull.a = a; pull.sum += d; if (!pull.moved && Math.abs(pull.sum) > 0.12) { pull.moved = true; whole = false; goal = year; talk.reset(); } if (pull.moved) { year = Math.max(0.0001, year + d / TAU + (year < 1 && d < 0 ? 1 : 0)); goal = year; shown = -1; } },
    up() { if (pull?.moved) { const y = mod(year), n = STOPS.reduce((b, s, i) => { const d = Math.abs(((y - s + 1.5) % 1) - 0.5); return d < b[0] ? [d, i] : b; }, [9, 0])[1]; let to = Math.floor(year) + STOPS[n]; if (to < year - 0.5) to += 1; if (to > year + 0.5) to -= 1; goal = to; whole = false; stop = -1; pace = 0.12; slid = true; } pull = null; },
    update(dt, t, active) {
      talk.tick(dt); const before = year;
      if (!pull?.moved && goal !== year) { const step = pace * dt; year = Math.abs(goal - year) <= step ? goal : year + Math.sign(goal - year) * step; stop = -1; }
      if (year > 50) { year -= 40; goal -= 40; }
      if (year !== shown || falling) { dress(dt); shown = year; }
      if (goal === year && stop < 0 && !pull?.moved) { stop = STOPS.findIndex((s) => Math.abs(mod(year) - s) < 0.01); rest = 0; if (stop === 0 && !whole) seen = false; if (active) { sound.chime(); talk.hurry(); talk.speak(whole ? 'That was one whole year: all the way around the sun.' : boardGoal ? ['Winter! Our side of the Earth leans away from the sun.', 'Spring! Our side does not lean toward the sun or away. The days get longer.', 'Summer! Our side leans toward the sun. The light is strong!', 'Fall! Our side starts to lean away from the sun. The days get shorter.'][stop] : ['Winter! The branches are bare. Is the tree dead? Press Look close!', 'Spring! It gets warmer. Out come flowers and new leaves!', 'Summer! Long sunny days. The flowers turned into apples!', 'Fall! The days get short. The green fades, and leaves let go.'][stop]); } whole = false; }
      if (active && year !== before && (sup += Math.abs(year - before)) > 0.06) { sup = 0; sound.click(); }
      if (acting && !telling()) { acting = false; boardGoal = 0; }
      boardNow += (boardGoal - boardNow) * (1 - Math.exp(-6 * dt)); board.visible = boardNow > 0.01;
      if (board.visible) { board.scale.setScalar(Math.max(0.001, boardNow)); const a = mod(year) * TAU; earth.position.set(Math.cos(a) * RX, Math.sin(a) * RY, 0.12 - Math.sin(a) * 0.06); earth.scale.setScalar(1 - 0.12 * Math.sin(a)); night.rotation.y = Math.PI / 2 + a; ball.rotation.y = t * 0.5; }
      tree.rotation.z = Math.sin(t * 0.9) * 0.006;
      const snow = lensState.snow; flakes.visible = snow > 0.05; if (flakes.visible) { for (let i = 0; i < NS; i++) { const f = flake[i]; f.y -= f.v * dt; if (f.y < 0) f.y += 2.0; const s = snow; flakes.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(f.x + Math.sin(t + i) * 0.04, GROUND + f.y, f.z)); } flakes.instanceMatrix.needsUpdate = true; }
      peekFor = Math.max(0, peekFor - dt); peek += ((peekFor > 0 ? 1 : 0) - peek) * (1 - Math.exp(-5 * dt)); const { open, gone, rising } = lensState, wide = rising ? open : 0, shut = rising || mod(year) < 0.08 || gone > 0.5;
      const grown = gone > 0.5 || mod(year) < 0.08 ? 1 : rising ? 1 - S(open, 0.55, 1) : 0; bud.visible = grown > 0.01; bud.scale.setScalar(Math.max(0.01, grown) * (1.25 + 0.2 * wide + 0.12 * peek)); for (const { f, s } of flaps) f.rotation.z = -s * (0.85 * Math.max(peek * (shut ? 1 : 0), S(wide, 0.05, 0.5)));
      smallBud.visible = !rising && gone < 0.5 && mod(year) > 0.08; cap.visible = snow > 0.1 && peek < 0.3; cap.scale.setScalar(Math.max(0.01, snow * (1 - peek)));
      for (const b of big) { const tiny = 0.42 * peek * (shut && !(gone > 0 && gone < 0.5) ? 1 : 0), drop = b.i < 3 ? S(gone, b.i * 0.15, 0.5 + b.i * 0.15) : 0, size = rising || mod(year) < 0.08 || gone >= 0.8 ? Math.max(tiny, S(wide, 0.08, 1)) : 1 - drop * 0.999, spread = rising || size < 0.5 ? S(size, 0.3, 1) : 1; b.g.visible = size > 0.02; b.g.scale.setScalar(size); b.g.rotation.z = Math.PI / 2 + (b.a - Math.PI / 2) * (0.25 + 0.75 * spread) + Math.sin(t * 1.4 + b.i) * 0.04; b.g.position.y = 0.02 - (drop < 1 && !rising && gone > 0 ? drop * 0.3 : 0); }
      bird.position.y = 0.05 + Math.max(0, Math.sin(t * 5)) * 0.012; if (tick) tick.position.y = WR + 0.045;
      if (active && stop === 0 && !seen && (rest += dt) > 7) talk.remark('peek', 'Can you find the little buds? Press Look close!');
    },
  };
}
