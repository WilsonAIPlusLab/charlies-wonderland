import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, bumps, card, matte, mesh, metal, narrator, surface, table, touchBox, wood } from './things.js';

// Which building stands when the ground shakes? The blocks are rigid bodies in a small physics solver (contacts with
// friction, seen from the front), so nothing decides in advance: a tower falls when its weight swings past its edge.
const TOP = 0.5, DECK = TOP + 0.16, B = 0.27, G = 6, MAX = 9, HALF = 1.62, DESK = 1.16, SHAKE = 4.2, S = THREE.MathUtils.smoothstep;

/* ---- physics: boxes only, sequential impulses with warm starting ---- */
const body = (x, y, hw, hh, mass) => ({ x, y, a: 0, vx: 0, vy: 0, w: 0, hw, hh, im: mass ? 1 / mass : 0, ii: mass ? 3 / (mass * (hw * hw + hh * hh)) : 0 });
function touch(A, B, out) { // up to two contact points; the normal points from A to B
  const dx = B.x - A.x, dy = B.y - A.y, r = Math.hypot(A.hw, A.hh) + Math.hypot(B.hw, B.hh); if (dx * dx + dy * dy > r * r) return 0;
  let best = -1e9, R = null, I = null, nx = 0, ny = 0, hn = 0, ht = 0, face = 0;
  for (let k = 0; k < 4; k++) {
    const P = k < 2 ? A : B, Q = k < 2 ? B : A, c = Math.cos(P.a), s = Math.sin(P.a), first = k % 2 === 0; let ax = first ? c : -s, ay = first ? s : c;
    let d = (Q.x - P.x) * ax + (Q.y - P.y) * ay; if (d < 0) { ax = -ax; ay = -ay; d = -d; }
    const qc = Math.cos(Q.a), qs = Math.sin(Q.a), ext = Math.abs(qc * ax + qs * ay) * Q.hw + Math.abs(-qs * ax + qc * ay) * Q.hh, sep = d - (first ? P.hw : P.hh) - ext;
    if (sep > 0) return 0; if (sep > best + 0.002) { best = sep; R = P; I = Q; nx = ax; ny = ay; hn = first ? P.hw : P.hh; ht = first ? P.hh : P.hw; face = k; }
  }
  const c = Math.cos(I.a), s = Math.sin(I.a), ux = c * nx + s * ny, uy = -s * nx + c * ny; let x1, y1, x2, y2; // the face of the other box that looks back at us
  if (Math.abs(ux) > Math.abs(uy)) { x1 = x2 = ux > 0 ? -I.hw : I.hw; y1 = -I.hh; y2 = I.hh; } else { y1 = y2 = uy > 0 ? -I.hh : I.hh; x1 = -I.hw; x2 = I.hw; }
  let px = I.x + c * x1 - s * y1, py = I.y + s * x1 + c * y1, qx = I.x + c * x2 - s * y2, qy = I.y + s * x2 + c * y2; const tx = -ny, ty = nx;
  for (const g of [1, -1]) { const a = ((px - R.x) * tx + (py - R.y) * ty) * g - ht, b = ((qx - R.x) * tx + (qy - R.y) * ty) * g - ht; if (a > 0 && b > 0) return 0; if (a > 0) { const k = a / (a - b); px += (qx - px) * k; py += (qy - py) * k; } else if (b > 0) { const k = b / (b - a); qx += (px - qx) * k; qy += (py - qy) * k; } }
  let n = 0; const f = R === A ? 1 : -1;
  for (let k = 0; k < 2; k++) { const x = k ? qx : px, y = k ? qy : py, sep = (x - R.x) * nx + (y - R.y) * ny - hn; if (sep <= 0) { const o = out[n++]; o.x = x; o.y = y; o.nx = nx * f; o.ny = ny * f; o.sep = sep; o.id = face * 2 + (((x - A.x) * tx + (y - A.y) * ty) * f > 0 ? 1 : 0); } }
  return n;
}
export function createWorld() {
  const list = [], pool = Array.from({ length: 160 }, () => ({})), pts = [{}, {}]; let old = new Map(), now = new Map();
  const hit = (c, px, py) => { const { A, B } = c, rx = c.x - A.x, ry = c.y - A.y, sx = c.x - B.x, sy = c.y - B.y; A.vx -= px * A.im; A.vy -= py * A.im; A.w -= A.ii * (rx * py - ry * px); B.vx += px * B.im; B.vy += py * B.im; B.w += B.ii * (sx * py - sy * px); };
  return { list, step(h) {
    for (const b of list) if (b.im) b.vy -= G * h;
    let n = 0; now.clear();
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const A = list[i], B = list[j]; if (!A.im && !B.im) continue; const m = touch(A, B, pts);
      for (let k = 0; k < m && n < 160; k++) {
        const p = pts[k], c = pool[n++]; Object.assign(c, p); c.A = A; c.B = B; c.key = A.n * 100000 + B.n * 100 + p.id; const w = old.get(c.key);
        const rx = c.x - A.x, ry = c.y - A.y, sx = c.x - B.x, sy = c.y - B.y, an = rx * c.ny - ry * c.nx, bn = sx * c.ny - sy * c.nx, at = rx * c.nx + ry * c.ny, bt = sx * c.nx + sy * c.ny;
        c.mn = 1 / (A.im + B.im + A.ii * an * an + B.ii * bn * bn); c.mt = 1 / (A.im + B.im + A.ii * at * at + B.ii * bt * bt); c.push = (0.2 / h) * Math.max(0, -c.sep - 0.003);
        c.jn = w ? w[0] : 0; c.jt = w ? w[1] : 0; if (w) hit(c, c.nx * c.jn - c.ny * c.jt, c.ny * c.jn + c.nx * c.jt);
      }
    }
    for (let it = 0; it < 12; it++) for (let i = 0; i < n; i++) {
      const c = pool[i], { A, B } = c; const rv = (nx, ny) => (B.vx - B.w * (c.y - B.y) - A.vx + A.w * (c.y - A.y)) * nx + (B.vy + B.w * (c.x - B.x) - A.vy - A.w * (c.x - A.x)) * ny;
      let j = c.jn; c.jn = Math.max(0, j + c.mn * (c.push - rv(c.nx, c.ny))); j = c.jn - j; hit(c, c.nx * j, c.ny * j);
      const lim = 0.62 * c.jn; j = c.jt; c.jt = Math.max(-lim, Math.min(lim, j - c.mt * rv(-c.ny, c.nx))); j = c.jt - j; hit(c, -c.ny * j, c.nx * j);
    }
    for (let i = 0; i < n; i++) now.set(pool[i].key, [pool[i].jn, pool[i].jt]); [old, now] = [now, old];
    for (const b of list) { b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h; }
  } };
}
/* how the ground moves: two slow swings on top of each other, growing and fading */
export const ground = (t) => (t < 0 || t > SHAKE ? 0 : S(t, 0, 0.6) * (1 - S(t, SHAKE - 0.9, SHAKE)) * (0.11 * Math.sin(t * 4.2) + 0.015 * Math.sin(t * 9)));
export const rest = { DECK, TOP, B, body, HALF, DESK, SHAKE };

const COLORS = ['#c9604a', '#e3b04b', '#4f9c94', '#6f8fc4', '#d9cbb0', '#d98452', '#8aa86a', '#c77f92', '#5b9cc0'], telling = () => document.body.classList.contains('telling');
const fuse = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), slab = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/* one storey: walls between two stone ledges, with real windows in frames, front and sides */
function storey() {
  const D = 0.44, w = B - 0.012, walls = [slab(w - 0.014, B - 0.03, D - 0.014, 0, 0, 0)], trim = [slab(w, 0.024, D, 0, B / 2 - 0.012, 0), slab(w, 0.016, D, 0, -B / 2 + 0.008, 0)], panes = [];
  for (const s of [-1, 1]) for (const x of [-0.063, 0.063]) { const z = s * (D / 2 - 0.006); panes.push(slab(0.066, 0.112, 0.006, x, 0.004, z)); trim.push(slab(0.086, 0.011, 0.018, x, 0.065, z), slab(0.094, 0.013, 0.026, x, -0.057, z), slab(0.009, 0.12, 0.014, x - 0.037, 0.004, z), slab(0.009, 0.12, 0.014, x + 0.037, 0.004, z), slab(0.006, 0.112, 0.011, x, 0.004, z), slab(0.066, 0.006, 0.011, x, 0.018, z)); }
  for (const s of [-1, 1]) for (const z of [-0.11, 0.11]) { const x = s * (w / 2 - 0.006); panes.push(slab(0.006, 0.112, 0.08, x, 0.004, z)); trim.push(slab(0.016, 0.012, 0.1, x, 0.065, z), slab(0.02, 0.013, 0.1, x, -0.057, z), slab(0.011, 0.112, 0.007, x, 0.004, z)); }
  return [fuse(walls), fuse(trim), fuse(panes)];
}
/* a slice of the ground: grass above, then soil and rock, with a rough edge */
function crust(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d, 60, 14, 6), a = g.attributes.position, col = [], c = new THREE.Color(), L = ['#5d5148', '#7a6a5a', '#8f7355', '#76502f', '#6fa04a'].map((s) => new THREE.Color(s));
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = (y / h + 0.5) * 4 + (y < h * 0.4 ? 0.7 * bumps(x * 5, y * 9, z * 5, 2) : 0), j = Math.max(0, Math.min(3, Math.floor(k))); c.lerpColors(L[j], L[j + 1], Math.max(0, Math.min(1, k - j))); col.push(c.r, c.g, c.b); if (y < h * 0.45 && Math.abs(z) > d * 0.49) a.setZ(i, z + 0.02 * bumps(x * 9, y * 22, 1, 2)); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return mesh(g, surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'soil'));
}
const PLANS = { tall: Array.from({ length: 6 }, () => -0.45), wide: [-0.74, -0.45, -0.16, -0.595, -0.305, -0.45] };

export function createQuake({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.6, 1.6, TOP, 0.05));
  const plate = new THREE.Group(); root.add(plate); { const slice = crust(HALF * 2, 0.15, 1.12); slice.position.y = DECK - 0.075; plate.add(slice, box(1.75, 0.012, 0.62, matte('#b9b4aa', 0.95, 'stone'), -0.45, DECK, 0, 0.005)); }
  const roll = [-1.2, -0.4, 0.4, 1.2].map((x) => { const r = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.12, 18).rotateX(Math.PI / 2), metal('#aab2bc', 0.3), x, TOP + 0.03, 0); root.add(r); return r; });
  /* a table to hide under, and somebody who knows what to do */
  const desk = new THREE.Group(); desk.position.set(DESK, DECK, 0.02); plate.add(desk); const deskWood = wood('#cf9152'), legWood = wood('#a8683a'); desk.add(box(0.72, 0.055, 0.62, deskWood, 0, 0.47, 0, 0.02), box(0.6, 0.06, 0.03, legWood, 0, 0.415, -0.25, 0.008)); for (const x of [-0.31, 0.31]) for (const z of [-0.25, 0.25]) desk.add(box(0.055, 0.45, 0.055, legWood, x, 0.225, z, 0.01));
  const kid = new THREE.Group(), skin = matte('#d99f74', 0.7, 'skin'), hair = matte('#4a2b1a', 0.9, 'fur'), shirt = matte('#e2574c', 0.85, 'cloth'), jeans = matte('#38558f', 0.9, 'cloth'), torso = new THREE.Group(), arms = []; plate.add(kid); kid.add(torso);
  const ball = (r, m, x, y, z, to) => { const o = mesh(new THREE.SphereGeometry(r, 24, 18), m, x, y, z); to.add(o); return o; }, cap = (r, l, m) => mesh(new THREE.CapsuleGeometry(r, l, 6, 14), m);
  const trunk = cap(0.085, 0.1, shirt); trunk.position.y = 0.13; torso.add(trunk); const head = new THREE.Group(); head.position.y = 0.36; torso.add(head); ball(0.112, skin, 0, 0, 0, head).scale.set(0.96, 1.04, 0.98); { const wig = mesh(new THREE.SphereGeometry(0.123, 32, 20, 0, Math.PI * 2, 0, 1.75), hair, 0, 0.012, -0.012); wig.rotation.x = -0.52; head.add(wig); ball(0.016, skin, 0, -0.012, 0.112, head); const smile = mesh(new THREE.TorusGeometry(0.03, 0.0045, 6, 16, 2), matte('#a34838', 0.7), 0, -0.032, 0.102); smile.rotation.z = -Math.PI / 2 - 1; head.add(smile); const neck = mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.08, 14), skin, 0, -0.12, 0); head.add(neck); } for (const s of [-1, 1]) { ball(0.013, matte('#1c1518', 0.2), s * 0.04, 0.012, 0.102, head); ball(0.024, skin, s * 0.108, -0.005, -0.005, head).scale.set(0.5, 1, 0.8); const a = new THREE.Group(), f = cap(0.026, 0.13, skin), sleeve = cap(0.036, 0.04, shirt); f.position.y = -0.09; sleeve.position.y = -0.025; a.add(f, sleeve); ball(0.031, skin, 0, -0.185, 0, a); a.position.set(s * 0.1, 0.22, 0); torso.add(a); arms.push(a); }
  const legs = [-1, 1].map((s) => { const g = new THREE.Group(), l = cap(0.042, 0.13, jeans); l.position.y = -0.1; g.add(l); { const shoe = ball(0.046, matte('#f4f1ea', 0.5), 0, -0.195, 0.022, g); shoe.scale.set(0.85, 0.6, 1.4); } g.position.set(s * 0.045, 0.22, 0); kid.add(g); return g; });
  /* blocks that look like the floors of a building */
  const pane = new THREE.MeshPhysicalMaterial({ color: '#4d7390', roughness: 0.08, clearcoat: 1, envMapIntensity: 1.6 }), ledge = matte('#efe8da', 0.85, 'stone'), wall = COLORS.map((c) => matte(c, 0.9, 'stone')), [wg, tg, pg] = storey();
  const blocks = wall.map((m) => { const g = new THREE.Group(); g.add(mesh(wg, m), mesh(tg, ledge), mesh(pg, pane)); g.visible = false; root.add(g); return { g, b: null, size: 0 }; });
  /* a wooden pagoda for the story: every floor can slide a little on the one below, around one tall pole */
  const pagoda = new THREE.Group(), floors = [], redW = wood('#a8472f', 0.7), tile = surface(new THREE.MeshStandardMaterial({ color: '#59636e', roughness: 0.75, side: THREE.DoubleSide }), 'stone'), cream = matte('#f1e6cf', 0.9), gold = metal('#d9b04a'); pagoda.position.set(-0.45, DECK + 0.005, 0); pagoda.visible = false; plate.add(pagoda); pagoda.add(box(0.72, 0.05, 0.72, matte('#a9a298', 0.95, 'stone'), 0, 0.025, 0, 0.01));
  const roofGeo = (r) => { const g = new THREE.CylinderGeometry(r * 0.42, r, 0.1, 4, 5, true), a = g.attributes.position; g.rotateY(Math.PI / 4); for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), k = Math.min(1, Math.max(0, 0.5 - a.getY(i) / 0.1)), corner = Math.min(Math.abs(x), Math.abs(z)) / (Math.max(Math.abs(x), Math.abs(z)) + 1e-6); a.setY(i, a.getY(i) * (1 - 0.35 * k * (1 - k)) + 0.035 * k ** 3 * corner); } g.computeVertexNormals(); return g; };
  for (let i = 0; i < 5; i++) { const s = 1 - i * 0.11, f = new THREE.Group(), w = 0.4 * s, posts = []; for (const x of [-1, -0.34, 0.34, 1]) for (const z of [-1, 1]) posts.push(slab(0.026, 0.17, 0.026, x * w * 0.5, 0.085, z * w * 0.5), slab(0.026, 0.17, 0.026, z * w * 0.5, 0.085, x * w * 0.5)); posts.push(slab(w * 1.22, 0.018, w * 1.22, 0, 0.012, 0), slab(w * 1.1, 0.022, w * 1.1, 0, 0.165, 0)); f.add(mesh(fuse(posts), redW), box(w * 0.94, 0.15, w * 0.94, cream, 0, 0.09, 0, 0.004), mesh(roofGeo(0.53 * s), tile, 0, 0.215, 0), mesh(slab(w * 0.72, 0.03, w * 0.72, 0, 0.255, 0), redW)); f.position.y = 0.05 + i * 0.255; pagoda.add(f); floors.push(f); }
  const spire = new THREE.Group(); spire.add(mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.36, 10), gold, 0, 0.18, 0)); for (let i = 0; i < 6; i++) spire.add(mesh(new THREE.TorusGeometry(0.036 - i * 0.003, 0.006, 8, 20).rotateX(Math.PI / 2), gold, 0, 0.08 + i * 0.036, 0)); spire.position.y = 0.27; floors[4].add(spire);
  /* two giant pieces of rock that push, stick and slip */
  const chart = new THREE.Group(), art = card(2.7, 1.5, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#a9d8f0'); s.addColorStop(0.55, '#e9f5fa'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#c9553a'; g.fillRect(0, h * 0.7, w, h * 0.3); g.fillStyle = '#fff'; g.font = '700 ' + h * 0.07 + 'px "Fredoka Variable", sans-serif'; g.textAlign = 'center'; g.fillText('Hot, soft rock, deep down', w / 2, h * 0.955); }, 520); art.material.transparent = false; chart.add(box(2.82, 1.62, 0.06, wood('#d79a58'), 0, 0, -0.035, 0.03), art);
  const rocks = [-1, 1].map((s) => { const g = new THREE.Group(), slice = crust(1.27, 0.62, 0.16); slice.position.y = -0.2; g.add(slice); const roofM = matte('#a8472f', 0.8), tm = matte('#5d9a45', 0.9, 'leaf'), trunk = wood('#7a5640'); if (s < 0) g.add(box(0.2, 0.15, 0.12, cream, -0.1, 0.185, 0, 0.006), mesh(new THREE.ConeGeometry(0.17, 0.11, 4).rotateY(Math.PI / 4), roofM, -0.1, 0.315, 0), box(0.045, 0.085, 0.01, trunk, -0.1, 0.152, 0.062, 0.003)); for (const x of s < 0 ? [-0.42, 0.22] : [-0.3, 0.1, 0.36]) g.add(mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.12, 10), trunk, x, 0.165, 0), mesh(new THREE.SphereGeometry(0.075, 20, 14), tm, x, 0.27, 0)); g.position.set(s * 0.65, 0, 0.1); chart.add(g); return g; });
  chart.position.set(0, DECK + 1.0, 0.72); chart.rotation.x = -0.12; chart.visible = false; root.add(chart); let chartGoal = 0, chartNow = 0, stress = 0, slip = 0, slipT = 9, acting = false, old = false;
  const W = createWorld(), base = body(0, DECK - 0.08, HALF, 0.08), top = body(DESK, DECK + 0.25, 0.36, 0.25), floor = body(0, TOP - 0.5, 4, 0.5); [floor, base, top].forEach((b, i) => { b.n = i; W.list.push(b); }); let serial = 3;
  const hit = touchBox(2.5, 1.95, 1, -0.45, DECK + 0.95, 0.05), hit2 = touchBox(0.85, 1, 0.9, DESK, DECK + 0.45, 0.05); root.add(hit, hit2);
  let kind = 'tall', queue = [], gap = 0, shake = -1, calm = 9, before = null, judged = true, acc = 0, hide = 0, tired = false, rumble = 0, shakes = 0; const last = { fell: null };
  let mineOn = false, was = 'new'; const tag = new THREE.Vector3(), this_next = () => { const n = live().length; if (shake >= 0 || queue.length || !judged || calm < 0.3) return null; if (!n) return mineOn ? null : 'tall'; if (mineOn) return n > 2 ? 'shake' : null; if (!shakes) return 'shake'; return was === 'tall' ? 'wide' : was === 'new' ? 'shake' : was === 'wide' ? 'mine' : 'shake'; };
  const live = () => blocks.filter((k) => k.b);
  const height = () => live().reduce((m, k) => Math.max(m, k.b.y + B / 2 - DECK), 0);
  function drop(x) {
    const free = blocks.find((k) => !k.b); if (!free) return false; let y = DECK; for (const k of live()) if (Math.abs(k.b.x - x) < B * 1.05) y = Math.max(y, k.b.y + B * 0.6);
    const b = body(x + base.x, y + B / 2 + 0.1, B / 2, B / 2, 1); b.n = serial++; free.b = b; free.size = 0; free.g.visible = true; W.list.push(b); calm = 0; sound.pop(1 + live().length * 0.05); return true;
  }
  function clear() { for (const k of blocks) { if (k.b) W.list.splice(W.list.indexOf(k.b), 1); k.b = null; k.g.visible = false; } queue = []; shake = -1; judged = true; }
  function plan(id) { clear(); old = false; talk.reset(); talk.hurry(); queue = PLANS[id].slice(); gap = 0.25; mineOn = false; was = 'new'; kind = id; talk.speak(id === 'tall' ? 'A tall, thin tower! Will it stay up?' : 'Wide at the bottom, small at the top! Will it stay up?'); }
  function quake() { if (shake >= 0) return; if (queue.length) { while (queue.length) drop(queue.shift()); } talk.reset(); talk.hurry(); shake = 0; shakes++; slipT = 9; judged = false; const l = live(), low = l.filter((k) => k.b.y < DECK + B * 0.8); before = { n: l.length, tall: height(), wide: low.length ? Math.max(...low.map((k) => k.b.x)) - Math.min(...low.map((k) => k.b.x)) + B : 0 }; sound.roll(); talk.speak(l.length ? 'The ground is shaking! What will the building do?' : 'The ground is shaking! Drop, cover, and hold on!'); }
  function build(x) { if (shake >= 0) return; old = false; if (queue.length) return; x = Math.max(-1.45, Math.min(0.62, Math.round(x / (B / 2)) * (B / 2))); if (!drop(x)) { talk.hurry(); talk.speak('That is all the blocks. Now shake the ground!'); sound.pop(0.7); } }
  function pose(k) { // stand beside the table, or kneel under it holding on
    kid.position.set(DESK - 0.03 + 0.03 * k, DECK + 0.02, 0.44 - 0.36 * k); torso.position.y = 0.2 - 0.15 * k; torso.rotation.x = 0.62 * k; torso.scale.setScalar(1 - 0.12 * k); head.rotation.x = -0.25 * k; legs.forEach((l) => { l.rotation.x = 1.5 * k; l.position.y = 0.22 - 0.16 * k; }); arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (0.25 + 1.0 * k); a.rotation.x = -1.2 * k; });
  }
  pose(0); PLANS.tall.forEach((x, i) => { const b = body(x, DECK + B * (i + 0.5), B / 2, B / 2, 1); b.n = serial++; blocks[i].b = b; blocks[i].g.visible = true; blocks[i].size = 1; W.list.push(b); });
  return {
    root, name: 'Shaky ground', color: '#e6b3d6', rugColor: '#e39fcd', hello: 'Sometimes the ground shakes. That is an earthquake! Will this tall tower stay up? Press Shake!',
    science: 'The outside of the Earth is made of huge pieces of rock called plates. They creep along about as fast as fingernails grow. Where they meet, friction makes them stick; when the push gets too strong they slip suddenly, and waves shake the ground. The blocks here are only stacked: a tall, thin stack tips over once its weight swings past its edge, and a wide base makes that harder. Real tall buildings are tied together and made to bend a little without breaking, so tall does not mean unsafe. When shaking starts: drop to hands and knees, cover your head and neck under a sturdy table, and hold on until it stops.',
    ask: ['Will this one stay up or fall down?', 'What is different about the one that stood?', 'What do we do if the ground shakes?'],
    home: 'Build towers on a tray and gently slide the tray from side to side. Which shape stays up? Then practice together, like a game: drop, cover under a table, and hold on. No table near? Kneel by an inside wall, away from windows, and cover your head and neck.',
    show: () => [this_next() === 'shake' && live().length ? new THREE.Vector3(DESK, DECK + 0.45, 0.35) : new THREE.Vector3(-0.45, DECK + 0.3, 0.3)],
    view: { at: [0, 1.36, 0], w: 3.6, h: 2.5, pitch: 0.16 },
    facts: ['The ground is made of giant pieces of rock, called plates. When they slip, the ground shakes!', 'A wide bottom helps a stack of blocks stay up. A tall, thin stack tips over easily.', 'If the ground shakes: drop down, get under a table, and hold on until it stops!', 'Real tall buildings are made to bend a little, so they do not break.'],
    names: [['Building', () => (chartGoal ? null : old || telling() ? null : tag.set(-0.45, TOP + 0.02, 0.84))], ['Strong table', () => (chartGoal || telling() ? null : tag.set(DESK, TOP + 0.02, 0.84))], ['Pagoda', () => (old && !chartGoal ? tag.set(0.12, DECK + 1.05, 0.1) : null)], ['Plate', () => (chartGoal ? tag.set(-0.7, DECK + 0.78, 0.98) : null)], ['Another plate', () => (chartGoal ? tag.set(0.7, DECK + 0.78, 0.98) : null)]],
    next: () => this_next(),
    story: [
      { say: 'The ground feels still. But it is made of giant pieces of rock, called plates.', do() { clear(); talk.reset(); old = true; acting = true; chartGoal = 1; stress = slip = 0; slipT = 9; }, hold: 1.5, see: { at: [0, 1.65, 0.7], w: 3, h: 1.8, pitch: 0.12 } },
      { say: 'The plates move very, very slowly. About as fast as your fingernails grow!', do() { stress = 0.4; }, hold: 1.5 },
      { say: 'Sometimes two plates get stuck. They push, and push, and push.', do() { stress = 1; }, hold: 2 },
      { say: 'And then they slip! The ground shakes for a little while. That is an earthquake.', do() { stress = 0; slip = 1; slipT = 0; sound.roll(); }, hold: 2.5 },
      { say: 'Most earthquakes are so small that nobody feels them at all.', do() { chartGoal = 0; }, hold: 1, see: null },
      { say: 'Long, long ago, builders in Japan made tall towers out of wood. This one is called a pagoda.', hold: 1.5, see: { at: [-0.45, 1.45, 0], w: 1.9, h: 1.9, pitch: 0.14 } },
      { say: 'Its floors can slide and wiggle a little. When the ground shakes, the pagoda sways, but it stays up!', do: () => quake(), hold: 1.5 },
      { say: 'One pagoda has stood for about one thousand three hundred years.', hold: 1.5 },
      { say: 'You can be ready, too. Drop down, get under a table, and hold on until it stops.', do: () => quake(), hold: 1.5, see: { at: [1.05, 1.05, 0.1], w: 1.6, h: 1.2, pitch: 0.14 } },
      { say: 'All still again. Everybody is safe!', hold: 1, see: null },
    ],
    actions: [
      { id: 'shake', label: 'Shake', icon: '<path d="M13 9h14v22H13z" fill="#ffc02e"/><path d="M17 15h2M23 15h.1M17 21h2M23 21h.1" stroke-width="3"/><path d="M7 12l-3 4 3 4-3 4M33 12l3 4-3 4 3 4M4 35h32" stroke-width="3"/>', run: quake },
      { id: 'tall', label: 'Tall tower', icon: '<rect x="14" y="3" width="12" height="11" fill="#ff6b5e"/><rect x="14" y="14" width="12" height="11" fill="#ffc02e"/><rect x="14" y="25" width="12" height="11" fill="#5a8df0"/>', run: () => plan('tall') },
      { id: 'wide', label: 'Wide tower', icon: '<rect x="14" y="9" width="12" height="12" fill="#ff6b5e"/><rect x="2" y="21" width="12" height="12" fill="#5fc05a"/><rect x="14" y="21" width="12" height="12" fill="#ffc02e"/><rect x="26" y="21" width="12" height="12" fill="#5a8df0"/>', run: () => plan('wide') },
      { id: 'mine', label: 'Build mine', icon: '<rect x="5" y="22" width="14" height="14" rx="2" fill="#38b6a4"/><path d="M28 6v14M21 13h14" stroke-width="4"/>', run() { clear(); old = false; mineOn = true; talk.reset(); talk.hurry(); sound.pop(0.8); talk.speak('Your turn to build! Tap where the blocks should go.'); } },
    ],
    get state() { return { n: live().length, shaking: shake >= 0, height: +height().toFixed(2), before, fell: last.fell }; },
    leave() { shake = -1; judged = true; chartGoal = 0; if (old) { old = false; plan('tall'); } },
    tap(ray) { const h = ray.intersectObjects([hit, hit2])[0]; if (!h) return; if (h.object === hit2) quake(); else build(root.worldToLocal(h.point.clone()).x); },
    update(dt, t, active) {
      talk.tick(dt); if (acting && !telling()) { acting = false; chartGoal = 0; shake = -1; if (old) { old = false; plan('wide'); } }
      pagoda.visible = old; if (old) { const k = shake >= 0 ? S(shake, 0, 0.8) * (1 - S(shake, SHAKE - 1, SHAKE)) : 0; floors.forEach((f, i) => { const side = Math.sin(t * 6.2 - i * 1.25); f.position.x = side * 0.007 * (i + 1) * k; f.rotation.z = -side * 0.012 * k; }); }
      chartNow += (chartGoal - chartNow) * (1 - Math.exp(-5 * dt)); chart.visible = chartNow > 0.01; if (chart.visible) { chart.scale.setScalar(Math.max(0.001, chartNow)); slipT += dt; const e = Math.exp(-slipT * 1.1), wob = slip ? Math.sin(slipT * 26) * 0.022 * e : 0; rocks.forEach((g, i) => { const s = i ? 1 : -1, goalY = slip ? s * 0.075 : 0; g.position.y += (goalY - g.position.y) * (1 - Math.exp(-14 * dt)); g.position.x = s * (0.65 - 0.012 * stress) + wob; g.rotation.z += (-s * 0.05 * stress - g.rotation.z) * (1 - Math.exp(-2 * dt)); }); }
      if (queue.length && (gap -= dt) < 0) { drop(queue.shift()); gap = 0.34; }
      if (shake >= 0) { calm = 0; if (active && (rumble -= dt) < 0) { rumble = 0.11; sound.roll(); } }
      if (calm < 1.2) { // the solver rests when nothing moves
        acc = Math.min(acc + dt, 0.1); const h = 1 / 120;
        while (acc >= h) { acc -= h; if (shake >= 0) { shake += h; if (shake > SHAKE) shake = -1; } base.vx = (ground(shake) - base.x) / h; top.vx = (ground(shake) + DESK - top.x) / h; W.step(h); }
        const busy = live().some((k) => Math.abs(k.b.vx) + Math.abs(k.b.vy) + Math.abs(k.b.w) * 0.1 > 0.03); calm = busy || queue.length || shake >= 0 ? 0 : calm + dt;
        for (const k of blocks) if (k.b) { if (k.b.vy < -0.9) k.quick = true; else if (k.quick) { k.quick = false; if (active) sound.click(); } }
      }
      plate.position.x = base.x; roll.forEach((r, i) => { r.position.x = -1.2 + i * 0.8 + base.x / 2; r.rotation.z = -base.x * 14; });
      for (const k of blocks) if (k.b) { k.size = Math.min(1, k.size + dt * 6); k.g.scale.setScalar(k.size); k.g.position.set(k.b.x, k.b.y, 0); k.g.rotation.z = k.b.a; }
      const goal = shake >= 0 ? 1 : 0; hide += (goal - hide) * (1 - Math.exp(-(goal ? 9 : 3) * dt)); pose(hide); head.rotation.y = Math.sin(t * 0.7) * 0.4 * (1 - hide);
      if (shake < 0 && !judged && (calm > 0.4 || (tired = (tired || 0) + dt) > 3)) {
        judged = true; tired = 0; if (was === 'new') was = kind; else if (mineOn) was = 'mine'; const fell = before.n && height() < before.tall - B * 0.6; last.fell = !!fell; if (!active) return; talk.hurry();
        if (old) return; if (!before.n) talk.speak('All still again. Now build something and shake it!');
        else if (fell) { sound.pop(0.7); talk.speak(before.tall > before.wide * 2 ? 'It fell! Tall and thin tips over. Now try the wide tower!' : 'Some blocks fell. Could the bottom be wider?'); }
        else { sound.chime(); talk.speak(before.wide > B * 2.5 ? 'It is still standing! The wide bottom keeps it steady.' : 'It is still standing! What if you make it taller?'); }
      }
      if (active && shake > 2.3) talk.remark('safe' + (shakes % 3), 'Look, under the table! Drop, cover, and hold on.');
    },
  };
}
