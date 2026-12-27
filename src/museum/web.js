import * as THREE from 'three';
import { bakeAll, blade, bumps, matte, mesh, narrator, rock, surface } from './things.js';

// A garden spider's orb web. It is a real net of stretched threads: some four hundred knots, each pulled by its neighbors along the threads that are
// there at that moment, so a shake travels, and travels best along the stiff spokes. The spider knows nothing but what arrives at the knots under her
// feet around the middle: a slow sway, one bump, or a fast and lasting buzz. What she does, and which way she turns, is decided from that alone.
const TAU = Math.PI * 2, V = (x, y, z = 0) => new THREE.Vector3(x, y, z), S3 = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const S = 22, HUBL = 4, STL = 14, L = HUBL + STL, HX = 0, HY = 1.74, FORK = [0, 0.8]; // spokes, rings of the hub, turns of the sticky spiral
const CORNERS = [[1.06, 2.5], [-1.07, 2.56], [-1.15, 1.68], [-0.8, 1.03], [0.78, 1.0], [1.14, 1.64]]; // where the frame is tied to the branches
const FRAME = 0, SPOKE = 1, DRY = 2, STICKY = 3, HUB = 4, LIVE = 5, WRAP = 6;
const dye = (geo, color) => { const p = geo.attributes.position, c = new THREE.Color(), out = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { c.set(typeof color === 'function' ? color(p.getX(i), p.getY(i), p.getZ(i)) : color); out.set([c.r, c.g, c.b], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(out, 3)); return geo; };
// a branch: a tube that gets thinner, with bark that is not quite even
function limb(pts, r0, r1, mat, n = 40, m = 12) {
  const path = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), g = new THREE.TubeGeometry(path, n, 1, m), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { path.getPointAt(i / n, c); const r = lerp(r0, r1, i / n) * (i === n ? 0.35 : 1); for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j; v.fromBufferAttribute(p, k).sub(c); const jj = j % m; v.multiplyScalar(r * (1 + 0.16 * bumps(i * 0.5 + r0 * 90, jj * 1.3, r0 * 50, 2))).add(c); p.setXYZ(k, v.x, v.y, v.z); } }
  g.computeVertexNormals(); const o = mesh(g, mat); o.path = path; return o;
}

// the shared leaf with every second point left out: there are many of them
function plainLeaf(len, width, color) { const [vane, stalk] = blade(len, width, color).children, id = []; for (let i = 0; i < 40; i += 2) for (let j = 0; j < 12; j += 2) { const a = i * 13 + j; id.push(a, a + 2, a + 26, a + 2, a + 28, a + 26); } vane.geometry.setIndex(id); vane.geometry.computeVertexNormals(); stalk.geometry.translate(-len * 0.4, 0, 0); return [vane, stalk]; }

export function createWeb({ sound, say, setActions = () => {} }) {
  const root = new THREE.Group(), talk = narrator(say), still = new THREE.Group();

  /* the shrub in its pot */
  const bark = matte('#7a5b40', 0.95, 'soil'), clay = matte('#b9694a', 0.85, 'stone'), earth = matte('#4b3426', 1, 'soil');
  const pot = mesh(new THREE.LatheGeometry([[0, 0], [0.46, 0], [0.49, 0.02], [0.57, 0.34], [0.58, 0.36], [0.63, 0.36], [0.65, 0.38], [0.65, 0.45], [0.63, 0.47], [0.6, 0.47], [0.58, 0.45], [0.57, 0.38], [0, 0.38]].map(([x, y]) => new THREE.Vector2(x, y)), 72), clay); pot.scale.z = 0.8; still.add(pot);
  { const r = new THREE.RingGeometry(0.001, 0.575, 60, 16).rotateX(-Math.PI / 2), p = r.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = Math.hypot(x, z); p.setY(i, 0.43 + 0.05 * (1 - (q / 0.575) ** 2) + 0.018 * bumps(x * 9, 1, z * 9, 3)); } r.computeVertexNormals(); const m = mesh(r, earth); m.scale.z = 0.8; still.add(m); }
  for (const [x, z, r, k] of [[0.34, 0.2, 0.05, 2], [-0.38, 0.12, 0.06, 5], [-0.24, 0.28, 0.034, 7], [0.2, 0.3, 0.028, 9]]) { const s = rock(r, ['#9a958b', '#86796a'][k % 2], k); s.geometry = s.geometry.clone(); s.position.set(x, 0.47, z); still.add(s); }
  const trunk = limb([[0.02, 0.4, -0.04], [-0.02, 0.6, -0.045], [0, 0.78, -0.04]], 0.075, 0.062, bark, 12), left = limb([[0, 0.72, -0.04], [-0.3, 0.86, -0.05], [-0.78, 1.0, -0.04], [-1.1, 1.36, -0.035], [-1.17, 1.8, -0.03], [-1.13, 2.25, -0.035], [-1.08, 2.62, -0.03], [-1.14, 2.82, -0.05]], 0.052, 0.02, bark, 60), right = limb([[0, 0.72, -0.04], [0.28, 0.84, -0.05], [0.75, 0.97, -0.04], [1.08, 1.32, -0.035], [1.17, 1.75, -0.03], [1.12, 2.2, -0.035], [1.08, 2.56, -0.03], [1.15, 2.76, -0.05]], 0.05, 0.019, bark, 60);
  still.add(trunk, left, right);
  const leafAt = [], twig = (from, dir, len, n, bend = 0.1) => { // a side shoot with leaves on both sides, one after another
    const a = V(...from), d = V(...dir).normalize(), up = V(0, 1, 0), b = a.clone().addScaledVector(d, len * 0.55).addScaledVector(up, bend * 0.3), c = a.clone().addScaledVector(d, len).addScaledVector(up, bend); const t = limb([a.toArray(), b.toArray(), c.toArray()], 0.013, 0.005, bark, 14, 7); still.add(t);
    for (let i = 0; i < n; i++) { const u = i === n - 1 ? 1 : 0.3 + (0.62 * i) / Math.max(1, n - 1), p = t.path.getPointAt(u), side = i % 2 ? 1 : -1; leafAt.push([p, Math.atan2(d.y, d.x) + (i === n - 1 ? 0 : side * 0.75), 0.75 + 0.35 * Math.abs(Math.sin(leafAt.length * 2.3)), leafAt.length * 1.7]); }
  };
  twig([-1.12, 1.36, -0.05], [-1, 0.25, 0.1], 0.3, 5); twig([-1.17, 1.72, -0.04], [-1, 0.6, -0.15], 0.3, 5); twig([-1.15, 2.1, -0.04], [-1, 0.5, 0.15], 0.3, 5); twig([-1.09, 2.5, -0.04], [-1, 0.7, -0.1], 0.28, 4); twig([-1.14, 2.8, -0.05], [-0.3, 1, 0], 0.12, 3); twig([-0.8, 1.0, -0.05], [-0.7, -0.75, 0.2], 0.26, 4, 0.02);
  twig([1.1, 1.32, -0.05], [1, 0.2, 0.12], 0.3, 5); twig([1.17, 1.68, -0.04], [1, 0.55, -0.1], 0.3, 5); twig([1.13, 2.08, -0.04], [1, 0.5, 0.15], 0.3, 5); twig([1.09, 2.45, -0.04], [1, 0.7, -0.1], 0.26, 4); twig([1.15, 2.75, -0.05], [0.35, 1, 0], 0.12, 3); twig([0.78, 0.97, -0.05], [0.7, -0.75, 0.2], 0.26, 4, 0.02);
  root.add(bakeAll(still));
  const LEN = 0.21, [vane, stalk] = plainLeaf(LEN, 0.1, '#5f9a48'), foliage = [vane, stalk].map((m) => { const g = m.geometry.translate(LEN * 0.5, 0, 0).rotateX(Math.PI / 2), q = new THREE.InstancedMesh(g, m.material, leafAt.length); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; root.add(q); return q; });
  { const c = new THREE.Color(); leafAt.forEach((_, i) => foliage[0].setColorAt(i, c.setHSL(0.25 + 0.05 * Math.sin(i * 1.9), 0.25, 0.8 + 0.12 * Math.sin(i * 3.1)))); }

  /* the plan of the net: knots and the threads between them */
  const angle = Array.from({ length: S }, (_, s) => { const [a, b, c] = [Math.atan2(CORNERS[0][1] - HY, CORNERS[0][0]), Math.atan2(CORNERS[1][1] - HY, CORNERS[1][0]), Math.PI * 1.5]; return s <= 6 ? lerp(a, b, s / 6) : s <= 14 ? lerp(b, c, (s - 6) / 8) : lerp(c, a + TAU, (s - 14) / 8); });
  const X = [HX], Y = [HY], edges = [], fixed = [0], knot = (x, y, f = 0) => { X.push(x); Y.push(y); fixed.push(f); return X.length - 1; }, at = (s, l) => 1 + ((s + S) % S) * L + l;
  const reach = angle.map((a, s) => { if (s === 0 || s === 6) return Math.hypot(CORNERS[s ? 1 : 0][0], CORNERS[s ? 1 : 0][1] - HY); let best = 9; const dx = Math.cos(a), dy = Math.sin(a); CORNERS.forEach(([x1, y1], i) => { const [x2, y2] = CORNERS[(i + 1) % 6], ex = x2 - x1, ey = y2 - y1, det = dx * -ey + dy * ex, t = (x1 * -ey + (y1 - HY) * ex) / det, u = (dx * (y1 - HY) - dy * x1) / det; if (t > 0 && u >= 0 && u <= 1) best = Math.min(best, t); }); return best * 0.955; });
  for (let s = 0; s < S; s++) for (let l = 0; l < L; l++) { const near = l < HUBL, r = near ? 0.04 + 0.032 * (l + s / S) : 0.235 + ((l - HUBL + s / S) / STL) * (reach[s] * 0.93 - 0.235) + 0.003 * Math.sin(s * 5 + l * 3), a = angle[s] + 0.006 * Math.sin(l * 1.3 + s * 4); knot(HX + Math.cos(a) * r, HY + Math.sin(a) * r); }
  const corner = CORNERS.map(([x, y]) => knot(x, y, 1)), foot = knot(FORK[0], FORK[1], 1), tip = angle.map((a, s) => (s === 0 ? corner[0] : s === 6 ? corner[1] : knot(HX + Math.cos(a) * reach[s], HY + Math.sin(a) * reach[s])));
  const N = X.length, link = (a, b, kind, k, tag, lev = 0) => edges.push({ a, b, kind, k, tag, lev, on: false }) - 1;
  const spokes = angle.map((_, s) => { const list = [link(0, at(s, 0), SPOKE, 1, s)]; for (let l = 1; l < L; l++) list.push(link(at(s, l - 1), at(s, l), SPOKE, 1, s, l)); list.push(link(at(s, L - 1), tip[s], SPOKE, 1, s, L)); return list; });
  const turn = (k) => (((Math.atan2(Y[k] - HY, X[k]) - angle[0]) % TAU) + TAU) % TAU, sides = CORNERS.map((_, i) => { const a = corner[i], b = corner[(i + 1) % 6], ta = turn(a) - 1e-6, tb = i === 5 ? TAU + 1 : turn(b), mid = tip.filter((k) => !fixed[k] && turn(k) > ta && turn(k) < tb).sort((p, q) => turn(p) - turn(q)), all = [a, ...mid, b]; return all.slice(1).map((k, j) => link(all[j], k, FRAME, 1.7, i)); });
  const tie = link(tip[14], foot, FRAME, 1.5, 6), rings = [], dry = [], sticky = [];
  for (let l = 0; l < HUBL; l++) for (let s = 0; s < S; s++) if (l < HUBL - 1 || s < S - 1) rings.push(link(at(s, l), s === S - 1 ? at(0, l + 1) : at(s + 1, l), HUB, 0.35, s, l));
  { const turns = 4, n = turns * S; let was = at(0, HUBL); for (let i = 1; i <= n; i++) { const l = Math.min(L - 1, Math.round(HUBL + (i / n) * (STL - 1))), k = at(i % S, l); dry.push(link(was, k, DRY, 0.25, i % S, l)); was = k; } }
  for (let l = L - 1; l >= HUBL; l--) for (let s = S - 1; s >= 0; s--) if (l < L - 1 || s < S - 1) sticky.push(link(at(s, l), s === S - 1 ? at(0, l + 1) : at(s + 1, l), STICKY, 0.1, s, l));

  /* how it shakes */
  const U = new Float32Array(N * 3), W = new Float32Array(N * 3), A = new Float32Array(N * 3), load = new Float32Array(N), STIFF = 2100; let live = [], hold = 0, gust = 9, gustAge = 9, clock = 0;
  const refresh = () => { live = edges.filter((e) => e.on); }, put = (list, on = true) => { for (const i of list) edges[i].on = on; refresh(); };
  const px = (k) => X[k] + U[k * 3], py = (k) => Y[k] + U[k * 3 + 1], pz = (k) => U[k * 3 + 2];
  function shake(h) {
    A.fill(0); const blow = gust * 0.9;
    for (const e of live) { const a = e.a * 3, b = e.b * 3, k = STIFF * e.k; for (let c = 0; c < 3; c++) { const d = (U[b + c] - U[a + c]) * k + (W[b + c] - W[a + c]) * 1.2 * e.k; A[a + c] += d; A[b + c] -= d; } }
    for (let n = 0; n < N; n++) { const i = n * 3; if (fixed[n]) { U[i] = U[i + 1] = U[i + 2] = 0; continue; } const m = n ? 1 : 5; A[i + 1] -= load[n]; if (blow > 0.01) { const q = Math.sin(clock * 3.3 + X[n] * 0.9) * 0.8 + 0.45; A[i] += blow * q * 0.35; A[i + 2] += blow * Math.sin(clock * 2.7 + X[n] * 1.2 + Y[n] * 0.5) * 1.1; } for (let c = 0; c < 3; c++) { W[i + c] = (W[i + c] + (A[i + c] / m) * h) * (1 - 2.6 * h); U[i + c] = clamp(U[i + c] + W[i + c] * h, -0.3, 0.6); } }
    if (hold > 0) { U[0] = U[2] = 0; U[1] = hold; W[0] = W[1] = W[2] = 0; }
  }
  const nearKnot = (x, y, kind = -1) => { let best = 0, d = 1e9; for (const e of live) { if (kind >= 0 && e.kind !== kind) continue; for (const k of [e.a, e.b]) { const q = (px(k) - x) ** 2 + (py(k) - y) ** 2; if (q < d) { d = q; best = k; } } } return [best, Math.sqrt(d)]; };
  const kick = (x, y, r, vx, vy, vz) => { for (let n = 0; n < N; n++) { const d = Math.hypot(X[n] - x, Y[n] - y); if (d > r) continue; const q = 1 - d / r; W[n * 3] += vx * q; W[n * 3 + 1] += vy * q; W[n * 3 + 2] += vz * q; } };

  /* silk is drawn as flat strips that always face the eye */
  const MAX = edges.length + 60, silkGeo = new THREE.InstancedBufferGeometry(), dyn = (n) => new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage), aA = dyn(3), aB = dyn(3), aP = dyn(3);
  silkGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); silkGeo.setIndex([0, 1, 2, 0, 2, 3]); silkGeo.setAttribute('pa', aA); silkGeo.setAttribute('pb', aB); silkGeo.setAttribute('info', aP);
  const silk = new THREE.Mesh(silkGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { size: { value: new THREE.Vector2(1, 1) }, tone: { value: new THREE.Color('#f4f8ff') }, glint: { value: 1 }, power: { value: 1 } },
    vertexShader: `attribute vec3 pa, pb, info; uniform vec2 size; varying float side, along, kind, fade, fast;
      void main() { vec4 a = projectionMatrix * modelViewMatrix * vec4(pa, 1.0), b = projectionMatrix * modelViewMatrix * vec4(pb, 1.0); vec2 d = (b.xy / b.w - a.xy / a.w) * size; d = length(d) > 0.001 ? normalize(d) : vec2(1.0, 0.0);
        vec4 p = mix(a, b, position.x); float want = info.x * projectionMatrix[1][1] * size.y * 0.5 / p.w, w = max(want, 0.62); fade = clamp(want / w, 0.35, 1.0); kind = info.y; fast = info.z; side = position.y * (w + 0.7); along = position.x * distance(pa, pb);
        p.xy += vec2(-d.y, d.x) * position.y * (w + 0.7) / size * 2.0 * p.w; gl_Position = p; side /= w; }`,
    fragmentShader: `uniform vec3 tone; uniform float glint, power; varying float side, along, kind, fade, fast;
      void main() { float bead = kind > 2.5 && kind < 3.5 ? 0.62 + 0.5 * smoothstep(-0.2, 0.9, sin(along * 330.0)) : 1.0, a = 1.0 - smoothstep(0.55 * bead, 1.15 * bead, abs(side)); if (a < 0.02) discard;
        float k = kind < 0.5 ? 0.95 : kind < 1.5 ? 0.82 : kind < 2.5 ? 0.62 : kind < 3.5 ? 0.6 : 0.8; gl_FragColor = vec4(tone * (0.75 + glint * min(0.75, fast)), min(1.0, a * fade * (k + 0.5 * min(1.0, fast))) * power);
        #include <colorspace_fragment>
      }` })); silk.frustumCulled = false; silk.renderOrder = 5; silk.raycast = () => {}; silk.onBeforeRender = (r) => { const t = r.getRenderTarget(); if (t) silk.material.uniforms.size.value.set(t.width, t.height); else r.getDrawingBufferSize(silk.material.uniforms.size.value); }; root.add(silk);
  let drawn = 0; const strand = (x1, y1, z1, x2, y2, z2, w, kind, fast = 0) => { if (drawn >= MAX) return; const i = drawn++ * 3; aA.array[i] = x1; aA.array[i + 1] = y1; aA.array[i + 2] = z1; aB.array[i] = x2; aB.array[i + 1] = y2; aB.array[i + 2] = z2; aP.array[i] = w; aP.array[i + 1] = kind; aP.array[i + 2] = fast; };
  const THICK = [0.0046, 0.0034, 0.0026, 0.0034, 0.0026, 0.0032, 0.004];

  /* the spider: a garden spider, her head towards +y and her back towards the eye */
  const spider = new THREE.Group(), coat = surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }), 'fur'), shiny = matte('#0d0a08', 0.12), body = new THREE.Group(); root.add(spider); spider.add(body);
  {
    const g = new THREE.SphereGeometry(1, 72, 60), p = g.attributes.position, spots = [[0, 0.62, 0.09, 0.13], [0, 0.34, 0.075, 0.15], [0, 0.06, 0.07, 0.13], [0, -0.2, 0.06, 0.1], [0, -0.42, 0.05, 0.08], [0.2, 0.36, 0.13, 0.07], [-0.2, 0.36, 0.13, 0.07], [0.4, 0.4, 0.08, 0.06], [-0.4, 0.4, 0.08, 0.06]], c1 = new THREE.Color('#b8733a'), c2 = new THREE.Color('#5d3218'), c3 = new THREE.Color('#fff6df'), c4 = new THREE.Color('#d9a566'), c = new THREE.Color();
    dye(g, (x, y, z) => { // brown, with a darker leaf shape that has a wavy edge, pale flecks, and the white cross
      const edge = 0.5 * Math.sqrt(Math.max(0, 1 - y * y)) + 0.08 * Math.sin(y * 15) + 0.1, fold = S3(edge - Math.abs(x), -0.03, 0.05) * S3(z, 0, 0.3); c.copy(c1).lerp(c4, 0.4 * Math.max(0, bumps(x * 9, y * 9, z * 9, 2))).lerp(c2, 0.62 * fold).lerp(c4, 0.8 * S3(0.05 - Math.abs(edge - Math.abs(x)), 0, 0.04) * S3(z, 0.05, 0.3)); if (z < -0.2) c.lerp(c2, 0.5);
      if (z > 0) for (const [sx, sy, rx, ry] of spots) { const d = Math.hypot((x - sx) / rx, (y - sy) / ry); c.lerp(c3, 1 - S3(d, 0.75, 1.1)); } return c; });
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = 1 + 0.16 * Math.exp(-((y - 0.4) ** 2) * 9) - 0.18 * Math.max(0, -y); p.setXYZ(i, x * 0.07 * w, y * 0.092 - 0.068, z * 0.062 * w + 0.026); } g.computeVertexNormals(); body.add(mesh(g, coat));
    const h = new THREE.SphereGeometry(1, 40, 30), q = h.attributes.position; dye(h, (x, y, z) => c.set('#a8662f').lerp(c2, Math.min(1, S3(Math.abs(Math.abs(x) - 0.55), 0.2, 0.02) * 0.7 + S3(0.12 - Math.abs(x), 0, 0.1) * 0.6 * S3(0.6 - y, 0, 0.5))).lerp(c4, 0.25)); for (let i = 0; i < q.count; i++) { const y = q.getY(i), n = 1 - 0.34 * S3(y, 0.1, 0.9); q.setXYZ(i, q.getX(i) * 0.041 * n, y * 0.055 + 0.052, q.getZ(i) * 0.033 * (1 - 0.15 * Math.max(0, -y))); } h.computeVertexNormals(); body.add(mesh(h, coat));
    const bit = (r, x, y, z, sx, sy, sz, color, tilt = 0) => { const m = mesh(dye(new THREE.SphereGeometry(r, 14, 10), color), coat, x, y, z); m.scale.set(sx, sy, sz); m.rotation.z = tilt; body.add(m); };
    for (const s of [1, -1]) { bit(0.013, s * 0.011, 0.104, -0.012, 0.8, 1.1, 1.3, '#6b3a1a'); bit(0.009, s * 0.029, 0.112, -0.008, 0.62, 2.6, 0.7, '#c08a52', s * -0.35); bit(0.0085, s * 0.026, 0.138, -0.012, 0.6, 1.7, 0.7, '#6b3a1a', s * 0.3); bit(0.011, s * 0.009, -0.153, 0.004, 0.62, 1.4, 0.7, '#6b4222', s * 0.12); bit(0.009, s * 0.008, -0.143, -0.01, 0.62, 1.4, 0.7, '#6b4222'); }
    for (const [x, y, z, r] of [[0.0085, 0.1015, 0.0165, 0.0046], [0.007, 0.0935, 0.0255, 0.0042], [0.0235, 0.092, 0.009, 0.0034], [0.0255, 0.0865, 0.0125, 0.0034]]) for (const s of [1, -1]) body.add(mesh(new THREE.SphereGeometry(r, 12, 10), shiny, s * x, y, z)); // eight eyes
    const b = bakeAll(body); body.clear(); body.add(b);
  }
  const legGeo = new THREE.LatheGeometry([[0, 0], [0.7, 0.015], [1, 0.05], [1.08, 0.3], [0.96, 0.6], [0.86, 0.9], [0.8, 0.96], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 10);
  dye(legGeo, (x, y) => (y < 0.12 || y > 0.72 ? '#4e2a14' : y > 0.3 && y < 0.5 ? '#9b602f' : '#e0ab6c'));
  const legs = new THREE.InstancedMesh(legGeo, coat, 32); legs.castShadow = true; legs.receiveShadow = true; legs.frustumCulled = false; root.add(legs);
  const LEG = [[19, 0.31, 0.38], [47, 0.27, 0.35], [94, 0.175, 0.225], [150, 0.27, 0.345]], limbs = []; for (const s of [1, -1]) LEG.forEach(([a, r, len], i) => limbs.push({ s, i, a: (s * a * Math.PI) / 180, r, len, hip: V(s * 0.033, 0.082 - i * 0.021, -0.006), e: -1, t: 0, x: 0, y: 0, z: 0, from: V(0, 0), now: V(0, 0), go: 1, set: (i + (s > 0 ? 0 : 1)) % 2 }));
  const barkAt = []; for (const b of [left, right]) for (let i = 2; i < 58; i++) { const p = b.path.getPointAt(i / 60); barkAt.push([p.x, p.y, p.z + lerp(0.05, 0.02, i / 60) * 0.95]); }
  const sp = { x: 0, y: 0, z: 0.05, th: Math.PI, want: Math.PI, moving: false, wob: 0, low: 0 }, F = V(0, 0), H = V(0, 0), K = V(0, 0), D = V(0, 0), P = V(0, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = V(0, 1, 0), SC = V(1, 1, 1), spin = V(0, 0);
  const fwd = (th, y, x = 0) => [sp.x - Math.sin(th) * y + Math.cos(th) * x, sp.y + Math.cos(th) * y + Math.sin(th) * x];
  const spot = (f, out) => (f.e >= 0 ? out.set(lerp(px(edges[f.e].a), px(edges[f.e].b), f.t), lerp(py(edges[f.e].a), py(edges[f.e].b), f.t), lerp(pz(edges[f.e].a), pz(edges[f.e].b), f.t)) : out.set(f.x, f.y, f.z));
  function grip(f, x, y) { // the nearest thread, or bark, within reach of where this foot would like to be
    let d = live.length ? 0.018 : 0.07; f.e = -1; f.x = x; f.y = y; f.z = 0; for (const e of live) { const ax = px(e.a), ay = py(e.a), bx = px(e.b) - ax, by = py(e.b) - ay, t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by + 1e-9), 0, 1), q = (ax + bx * t - x) ** 2 + (ay + by * t - y) ** 2; if (q < d) { d = q; f.e = edges.indexOf(e); f.t = t; } }
    for (const [bx, by, bz] of barkAt) { const q = (bx - x) ** 2 + (by - y) ** 2; if (q < d) { d = q; f.e = -1; f.x = bx; f.y = by; f.z = bz; } }
  }
  const segment = (k, a, b, r) => { D.subVectors(b, a); const len = D.length(); Q.setFromUnitVectors(UP, D.divideScalar(len || 1)); legs.setMatrixAt(k, M.compose(a, Q, SC.set(r, len, r))); };
  const ankle = V(0, 0), wide = V(0, 0);
  function stand(dt, jump = false) {
    const c = Math.cos(sp.th), s = Math.sin(sp.th), hurry = sp.moving ? 9 : 5, busy = [0, 0]; for (const f of limbs) if (f.go < 1) busy[f.set]++;
    spider.position.set(sp.x, sp.y, sp.z); spider.rotation.z = sp.th; const br = 1 + 0.012 * Math.sin(clock * 2.2); body.scale.set(br, 1, br);
    limbs.forEach((f, i) => {
      const a = sp.th + f.a, lift = f.lift ?? 0, wx = sp.x - Math.sin(a) * f.r - s * 0.03, wy = sp.y + Math.cos(a) * f.r + c * 0.03; spot(f, F); const off = Math.hypot(F.x - wx, F.y - wy), dead = f.e >= 0 && !edges[f.e].on;
      if (jump) { grip(f, wx, wy); f.go = 1; spot(f, f.now); } else if (f.go >= 1 && (dead || (off > (sp.moving ? 0.075 : 0.14) && !busy[1 - f.set]))) { f.from.copy(f.now); f.go = 0; busy[f.set]++; grip(f, wx + (sp.vx ?? 0) * 0.07, wy + (sp.vy ?? 0) * 0.07); }
      f.go = Math.min(1, f.go + dt * hurry); spot(f, F); if (f.go < 1) { const u = f.go * f.go * (3 - 2 * f.go); f.now.lerpVectors(f.from, F, u); f.now.z += Math.sin(u * Math.PI) * 0.04; } else f.now.copy(F); if (lift) { f.now.x += (wx - s * 0.06 - f.now.x) * lift * 0.6; f.now.y += (wy + c * 0.06 - f.now.y) * lift * 0.6; f.now.z += lift * 0.09; }
      H.set(sp.x + f.hip.x * c - f.hip.y * s, sp.y + f.hip.x * s + f.hip.y * c, sp.z + f.hip.z); F.copy(f.now); D.subVectors(F, H); let d = D.length(); const most = f.len * 0.97; if (d > most) { D.multiplyScalar(most / d); F.addVectors(H, D); d = most; } d = Math.max(d, 0.03); D.divideScalar(d);
      const a1 = f.len * 0.46, b1 = f.len * 0.54, x = clamp((a1 * a1 - b1 * b1 + d * d) / (2 * d), -a1, a1), h = Math.sqrt(Math.max(0, a1 * a1 - x * x)); P.set(0, 0, 1).addScaledVector(D, -D.z).normalize(); K.copy(H).addScaledVector(D, x).addScaledVector(P, h); ankle.lerpVectors(K, F, 0.6).addScaledVector(P, 0.014 + 0.03 * h);
      segment(i * 3, H, K, 0.0122); segment(i * 3 + 1, K, ankle, 0.0094); segment(i * 3 + 2, ankle, F, 0.0058);
    });
    for (let k = 24; k < 32; k++) legs.setMatrixAt(k, M.makeScale(0, 0, 0)); legs.instanceMatrix.needsUpdate = true; const [ax, ay] = fwd(sp.th, -0.158); spin.set(ax, ay, sp.z); wide.set(sp.x, sp.y, sp.z);
  }

  /* a fly (one pair of wings), dead leaves, silk bundles */
  const flyBody = (() => {
    const g = new THREE.Group(), dark = matte('#3a4250', 0.4), eye = matte('#8e2f22', 0.35), hair = matte('#22262e', 0.7), o = (r, x, y, z, a, b, c, m) => { const q = mesh(new THREE.SphereGeometry(r, 18, 12), m, x, y, z); q.scale.set(a, b, c); g.add(q); };
    o(0.022, 0, 0.006, 0, 0.9, 1.05, 0.9, dark); o(0.022, 0, -0.032, 0, 0.95, 1.4, 0.8, dark); o(0.015, 0, 0.036, 0, 1.1, 0.8, 0.9, hair); for (const s of [1, -1]) { o(0.0105, s * 0.011, 0.04, 0.003, 0.85, 1.05, 1, eye); for (let i = 0; i < 3; i++) { const l = mesh(new THREE.CylinderGeometry(0.0016, 0.0022, 0.05, 6), hair, s * 0.032, 0.016 - i * 0.018, -0.012); l.rotation.z = s * (1.0 + i * 0.35); g.add(l); } } return g;
  })(), wingGeo = new THREE.CircleGeometry(0.02, 20).scale(0.8, 1.9, 1).translate(0, -0.034, 0), wingMat = new THREE.MeshPhysicalMaterial({ color: '#dfeaf2', transparent: true, opacity: 0.42, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false }), shroud = matte('#f3f0e6', 0.8, 'cloth');
  const flies = Array.from({ length: 3 }, () => { const g = new THREE.Group(), b = bakeAll(flyBody), wings = [1, -1].map((s) => { const w = new THREE.Mesh(wingGeo, wingMat); w.position.set(s * 0.012, 0.014, 0.02); g.add(w); return w; }), wrap = mesh(new THREE.SphereGeometry(1, 24, 18), shroud); wrap.scale.setScalar(0.001); g.add(b, wings[0], wings[1], wrap); g.scale.setScalar(1.35); root.add(g); g.visible = false; return { kind: 'fly', g, wings, wrap, on: '', done: 0, k: 0, t: 0, from: V(0, 0), to: V(0, 0), turn: 0 }; });
  const leaf = { kind: 'leaf', g: bakeAll(blade(0.24, 0.12, '#a8743a')), on: '', k: 0, t: 0, from: V(0, 0), to: V(0, 0), spin: 0 }; leaf.g.children.forEach((m) => m.geometry.rotateX(Math.PI / 2)); leaf.g.visible = false; root.add(leaf.g);

  /* morning dew */
  const beads = []; edges.forEach((e, i) => { if (e.kind === STICKY) for (let j = 0; j < 2; j++) beads.push([i, (j + 0.5) / 2, 0.0072 + 0.0042 * Math.abs(Math.sin(i * 7.1 + j * 3))]); else if ((e.kind === SPOKE && e.lev > 3) || e.kind === FRAME) beads.push([i, 0.5, 0.0085 + 0.004 * Math.abs(Math.sin(i * 3.7))]); });
  const dewMat = new THREE.MeshPhysicalMaterial({ color: '#f2fbff', roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.6, transparent: true, opacity: 0.88, emissive: '#cfe8f5', emissiveIntensity: 0.16 }), drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 4), dewMat, beads.length); drops.frustumCulled = false; drops.visible = false; drops.renderOrder = 6; root.add(drops);

  /* what is going on */
  let step = 0, ops = [], from = null, line = null, pace = 1, rope = null, mode = '', mt = 0, dew = 0, dewy = false, night = -1, showcase = true, tried = {}, turnOf = 0, prey = null, taps = 0, feelT = 0, buzz = 0, fresh = 0, calm = 9, act = 'leaf', bg = '#3f756c', eaten = 0, noted = 0;
  const ears = Array.from({ length: S }, () => ({ x: 0, y: 0, z: 0, u: 0, v: 0, w: 0, fast: 0 })), sense = { fast: 0, slow: 0, dir: 0, long: 0 };
  const all = () => { put(edges.map((_, i) => i), false); for (const list of [spokes.flat(), sides.flat(), [tie], rings, sticky]) for (const i of list) edges[i].on = true; refresh(); };
  const rest = () => { sp.x = HX; sp.y = HY + 0.02; sp.th = sp.want = Math.PI; mode = 'rest'; mt = 0; };
  const swap = () => { act = turnOf % 2 && flies.some((f) => !f.on) ? 'fly' : 'leaf'; setActions(null); };
  function reset() {
    for (const e of edges) e.on = false; refresh(); U.fill(0); W.fill(0); load.fill(0); step = 0; ops = []; line = null; rope = null; hold = 0; gustAge = 9; gust = 0; dew = 0; dewy = false; night = -1; tried = {}; turnOf = 0; prey = null; taps = 0; feelT = 0; buzz = 0; calm = 9; act = 'leaf'; eaten = 0; noted = 0; showcase = false; for (const f of [...flies, leaf]) { f.on = ''; f.g.visible = false; } limbs.forEach((f) => (f.lift = 0)); drops.visible = false;
    sp.x = -1.05; sp.y = 2.46; sp.th = sp.want = 2.45; sp.z = 0.055; sp.moving = false; mode = 'wait'; mt = 0; stand(0, true); talk.reset();
  }
  // walking and spinning: a list of places to go to, each with the end of the thread she draws behind her
  const walk = (to, line2 = null, done = null) => ops.push({ to, line: line2, done });
  const begin = (seconds) => { let sum = 0, x = sp.x, y = sp.y; for (const o of ops) { const [a, b] = o.to(); sum += Math.hypot(a - x, b - y); x = a; y = b; } pace = sum / seconds; from = null; mode = 'work'; }, K2 = (k) => () => [px(k), py(k)], IN = (k, q = 0.93) => () => [HX + (px(k) - HX) * q, HY + (py(k) - HY) * q];
  function plan(n, seconds) {
    ops = []; const place = (list) => () => { for (const i of list) edges[i].on = true; refresh(); };
    if (n === 1) { const P0 = spin.clone(); rope = { p: Array.from({ length: 30 }, () => ({ x: P0.x, y: P0.y, z: P0.z, a: P0.x, b: P0.y, c: P0.z })), len: 0.05, t: 0, stuck: 0, rate: 2.45 / (seconds * 0.8) }; mode = 'fling'; return; }
    if (n === 2) {
      walk(K2(corner[0]), corner[1], () => { hold = 0.62; for (const s of [0, 6]) for (const i of spokes[s]) edges[i].on = true; refresh(); U[1] = hold; for (const s of [0, 6]) for (let l = 0; l < L; l++) U[at(s, l) * 3 + 1] = hold * (1 - Math.hypot(X[at(s, l)] - HX, Y[at(s, l)] - HY) / reach[s]); });
      walk(() => [HX, HY + 0.62]); walk(() => [HX, FORK[1] + 0.03], 0, () => { hold = 0; place([...spokes[14], tie])(); });
      walk(K2(corner[3])); walk(K2(corner[4]), corner[3], place(sides[3])); walk(K2(corner[5]), corner[4], place(sides[4])); walk(K2(corner[0]), corner[5], place(sides[5])); walk(K2(corner[1])); walk(K2(corner[2]), corner[1], place(sides[1])); walk(K2(corner[3]), corner[2], place(sides[2])); walk(K2(0));
      for (const s of [10, 21, 3, 17, 8, 1, 12, 19, 5, 15, 9, 20, 2, 16, 11, 4, 18, 7, 13]) { walk(IN(tip[s], 0.96)); walk(K2(0), tip[s], place(spokes[s])); }
    } else if (n === 3) for (const i of [...rings, ...dry]) walk(IN(edges[i].b, 0.9), edges[i].a, place([i]));
    else if (n === 4) { for (const i of sticky) walk(IN(edges[i].a, 0.9), edges[i].b, () => { const e = edges[i]; e.on = true; for (const j of dry) if (edges[j].on && edges[j].lev >= e.lev && (edges[j].tag === e.tag || edges[j].lev > e.lev + 1)) edges[j].on = false; refresh(); }); walk(() => [HX, HY + 0.02], null, () => put(dry, false)); }
    begin(seconds);
  }
  const NOTE = ['', 'She lets out a long, light thread. Will the breeze carry it?', 'First a strong frame. Then threads like the spokes of a wheel!', 'Now a dry spiral. She can walk on it without sticking.', 'Now the sticky spiral, from the outside in! She takes up the dry one.'], TIME = [0, 6, 15, 6.5, 15];
  function build(seconds) { if (step >= 4 && mode !== 'work') return; if (mode === 'work' || mode === 'fling') { pace *= 1.7; if (rope) rope.rate *= 1.7; return; } fresh = 0; plan(step + 1, seconds ?? TIME[step + 1]); talk.hurry(); talk.speak(NOTE[step + 1]); sound.whoosh(0.3); }
  const DONE = ['', 'It stuck! Now she has a bridge. What comes next?', 'Look, a wheel of threads! But it cannot catch anything yet.', 'The dry spiral holds the spokes in place. One more step!', 'The web is ready! She waits in the middle, head down. Try to shake it!'];
  const ready = () => step >= 4 && night < 0;
  function breeze() { gustAge = 0; tried.breeze = 1; sound.whoosh(1); fresh = 0; talk.hurry(); if (rope) rope.push = 1; }
  function pickKnot(lo, hi, wideX) { for (let i = 0; i < 40; i++) { const s = Math.floor(Math.random() * S), l = HUBL + lo + Math.floor(Math.random() * (hi - lo)), k = at(s, l); if (Math.abs(X[k]) > wideX || Y[k] < 1.2) continue; if (!live.some((e) => e.kind === STICKY && (e.a === k || e.b === k))) continue; if ([...flies, leaf].some((f) => f.on && Math.hypot(X[f.k] - X[k], Y[f.k] - Y[k]) < 0.3)) continue; return k; } return at(3, HUBL + 7); }
  function dropLeaf() { if (leaf.on && leaf.on !== 'down') return; tried.leaf = 1; leaf.k = pickKnot(4, 11, 0.42); leaf.on = 'in'; leaf.t = 0; leaf.from.set(X[leaf.k] + 0.5, 3.1, 0.5); leaf.g.visible = true; leaf.spin = Math.random() * 6; }
  function sendFly() { const f = flies.find((o) => !o.on); if (!f) return dropLeaf(); tried.fly = 1; f.k = pickKnot(4, 11, 0.7); f.on = 'in'; f.t = 0; f.from.set(1.5, 2.2 + Math.random() * 0.4, 0.8); f.done = 0; f.turn = Math.random() * 6; f.wrap.scale.setScalar(0.001); f.g.visible = true; f.wings.forEach((w) => (w.visible = true)); sound.buzz(); }
  function land() { if (!ready()) return; fresh = 0; talk.hurry(); talk.reset(); if (act === 'fly') sendFly(); else dropLeaf(); turnOf++; swap(); }
  function nextDay() { if (!ready()) return; night = 0; tried.morning = 1; mode = 'eat'; eaten = 0; dewy = false; talk.hurry(); talk.speak('Night is coming. She eats her old web! That helps her make new silk.'); sound.hush(); }
  function pluck(x, y, hard = 1) { const [k, d] = nearKnot(x, y); if (d > 0.13) return false; const dx = X[k] - HX, dy = Y[k] - HY, r = Math.hypot(dx, dy) || 1; kick(X[k], Y[k], 0.1, (-dy / r) * 1.9 * hard, (dx / r) * 1.9 * hard, -2.2 * hard); taps += hard >= 1 ? 1 : 0; sound.boing(2.6 + 1.2 * (1 - Math.min(1, r))); return true; }

  /* the fine feeling in her feet: at each spoke, what is slow and what is fast */
  function feel(dt) {
    let sx = 0, sy = 0, fast = 0, slow = 0; const q = 1 - Math.exp(-dt * 16), fade = Math.exp(-dt * 5);
    for (let s = 0; s < S; s++) { const e = ears[s], i = at(s, HUBL - 1) * 3, dx = U[i] - e.x, dy = U[i + 1] - e.y, dz = U[i + 2] - e.z; e.x += dx * q; e.y += dy * q; e.z += dz * q; const hx = dx - e.u, hy = dy - e.v, hz = dz - e.w; e.u += hx * q; e.v += hy * q; e.w += hz * q; const f = Math.sqrt(hx * hx + hy * hy + hz * hz); e.fast = Math.max(e.fast * fade, f); fast += e.fast; slow += Math.abs(e.z); sx += Math.cos(angle[s]) * e.fast ** 3; sy += Math.sin(angle[s]) * e.fast ** 3; }
    sense.fast = (fast / S) * 1000; sense.slow = (slow / S) * 1000; if (sense.fast > 0.8) sense.dir = Math.atan2(sy, sx); sense.sharp = sense.fast > 1.6 && sense.fast > sense.slow * 0.22; sense.long = sense.sharp ? sense.long + dt : Math.max(0, sense.long - dt * 2);
  }
  const goTo = (x, y, stop, speed, dt) => { const dx = x - sp.x, dy = y - sp.y, d = Math.hypot(dx, dy); if (d <= stop + 0.004) { sp.moving = false; sp.vx = sp.vy = 0; return true; } const v = Math.min(speed * dt, d - stop); sp.x += (dx / d) * v; sp.y += (dy / d) * v; sp.vx = (dx / d) * speed; sp.vy = (dy / d) * speed; sp.want = Math.atan2(-dx, dy); sp.moving = true; return false; };
  const lying = (kinds) => { let best = null, most = -2; for (const f of [...flies, leaf]) { if (f.on !== 'stuck' || !kinds.includes(f.kind)) continue; const c = Math.cos(Math.atan2(Y[f.k] - HY, X[f.k] - HX) - sense.dir); if (c > most) { most = c; best = f; } } return best; };
  function think(dt) {
    mt += dt; const head = (x, y) => (sp.want = Math.atan2(-(x - sp.x), y - sp.y)); taps = Math.max(0, taps - dt * 0.9);
    if (mode === 'rest') {
      sp.want = Math.PI; sp.moving = false; if (taps > 3.6 && noted !== 1) { mode = 'bounce'; mt = 0; taps = 0; talk.hurry(); talk.remark('bounce', 'Now she shakes the web herself! It may scare a bird away.'); return; }
      if (sense.sharp && mt > 0.3) { mode = 'listen'; mt = 0; prey = null; calm = 0; } else if (mt > 3.5 && gust < 0.1 && lying(['leaf'])) { mode = 'tug'; mt = 0; prey = leaf; noted = -1; } else if (gust > 0.35 && sense.slow > 1.5) talk.remark('breeze', 'A slow sway. She just holds on. It is only the breeze.');
    } else if (mode === 'listen') { // she turns towards the shaking and waits: does it go on?
      sp.want = sense.dir - Math.PI / 2; limbs.forEach((f) => { if (f.i === 0) f.lift = Math.min(1, mt * 4) * (0.5 + 0.5 * Math.sin(mt * 7 + f.s)) * (mt < 1.1 ? 1 : 0); });
      if (taps > 3.6) { limbs.forEach((f) => (f.lift = 0)); mode = 'bounce'; mt = 0; taps = 0; talk.hurry(); talk.remark('bounce', 'Now she shakes the web herself! It may scare a bird away.'); return; }
      if (sense.long > 0.85 && lying(['fly'])) { prey = lying(['fly']); mode = 'go'; mt = 0; talk.hurry(); talk.remark('prey', 'Fast shaking that does not stop! She runs to see.'); } else if ((mt > 1.35 && sense.long < 0.4) || mt > 2.8) { limbs.forEach((f) => (f.lift = 0)); prey = lying(['leaf']); mode = prey ? 'tug' : 'rest'; mt = 0; noted = -1; if (!prey) talk.remark('felt', 'She felt that with her legs! She turned to face it.'); }
      if (mode !== 'listen') limbs.forEach((f) => (f.lift = 0));
    } else if (mode === 'tug') { // no answer: she pulls the threads to feel whether something hangs there
      head(px(prey.k), py(prey.k)); const n = Math.floor(mt / 0.45); if (n !== noted && n < 3) { noted = n; const a = Math.atan2(Y[prey.k] - HY, X[prey.k]); kick(HX + Math.cos(a) * 0.12, HY + Math.sin(a) * 0.12, 0.08, -Math.cos(a) * 1.4, -Math.sin(a) * 1.4, 0); } sp.wob = 0.012 * Math.sin(mt * 14); if (mt > 1.5) { mode = 'go'; mt = 0; noted = 0; sp.wob = 0; talk.remark('leaf', 'It does not wriggle. She goes to look. Just a leaf!'); }
    } else if (mode === 'go') { if (!prey || prey.on !== 'stuck') { mode = 'back'; return; } if (goTo(px(prey.k), py(prey.k), prey.kind === 'fly' ? 0.15 : 0.17, 1.25, dt)) { mode = prey.kind === 'fly' ? 'wrap' : 'cut'; mt = 0; }
    } else if (mode === 'wrap') { // she turns her spinnerets to it and throws silk over it with her back legs
      if (prey.on !== 'stuck') { mode = 'back'; return; } const x = px(prey.k), y = py(prey.k); if (mt < 3.4) { sp.want = Math.atan2(x - sp.x, -(y - sp.y)); prey.done = S3(mt, 0.5, 3.1); prey.turn += dt * 5 * S3(mt, 0.4, 0.9); limbs.forEach((f) => { if (f.i === 3) f.lift = 0.35 + 0.35 * Math.sin(mt * 16 + f.s * 1.6); }); if (mt > 1) talk.remark('wrap', 'She wraps the fly in silk. She will eat it later.'); } else { prey.on = 'kept'; prey.done = 1; limbs.forEach((f) => (f.lift = 0)); mode = 'back'; mt = 0; sound.pop(0.7); }
    } else if (mode === 'cut') { head(px(prey.k), py(prey.k)); limbs.forEach((f) => { if (f.i === 0) f.lift = 0.3 + 0.3 * Math.sin(mt * 13 + f.s * 1.6); }); if (mt > 1.7) { const x = X[prey.k], y = Y[prey.k]; for (const e of edges) if (e.on && e.kind === STICKY && Math.hypot((X[e.a] + X[e.b]) / 2 - x, (Y[e.a] + Y[e.b]) / 2 - y) < 0.125) e.on = false; refresh(); load.fill(0); leaf.on = 'fall'; leaf.t = 0; leaf.from.copy(leaf.g.position); limbs.forEach((f) => (f.lift = 0)); kick(x, y, 0.2, 0, 0.8, 0.6); mode = 'back'; mt = 0; sound.click(); talk.remark('cut', 'Snip, snip! She cuts the leaf out of her web.'); }
    } else if (mode === 'back') { if (prey?.on === 'kept') talk.remark('wrap', 'She wraps the fly in silk. She will eat it later.'); limbs.forEach((f) => (f.lift = 0)); if (goTo(HX, HY + 0.02, 0, 0.95, dt)) { mode = 'rest'; mt = -0.4; prey = null; } }
    else if (mode === 'bounce') { sp.want = Math.PI; const q = Math.sin(mt * 34) * S3(mt, 0, 0.2) * (1 - S3(mt, 1.5, 2.1)); W[2] += q * 260 * dt; W[1] += Math.sin(mt * 29) * 120 * dt * (1 - S3(mt, 1.5, 2.1)); if (mt > 2.2) { mode = 'rest'; mt = -0.8; taps = 0; } }
  }
  function work(dt) {
    let way = pace * dt; while (way > 0 && ops.length) { const o = ops[0]; from ??= [sp.x, sp.y]; const [x, y] = o.to(), dx = x - sp.x, dy = y - sp.y, d = Math.hypot(dx, dy); if (!o.d) o.d = Math.max(d, 1e-4); line = o.line; if (step === 1 && hold > 0 && o.line === 0) hold = 0.62 * clamp((sp.y - FORK[1] - 0.45) / 1.2, 0, 1); if (d <= way) { sp.x = x; sp.y = y; way -= d; ops.shift(); from = null; o.done?.(); line = null; } else { sp.x += (dx / d) * way; sp.y += (dy / d) * way; sp.vx = (dx / d) * pace; sp.vy = (dy / d) * pace; if (d > 0.02) sp.want = Math.atan2(-dx, dy); way = 0; } }
    sp.moving = true; if ((buzz -= dt) < 0) { buzz = 0.32; if (line !== null) sound.brush(); } if (!ops.length) finishStep();
  }
  function finishStep() { step++; line = null; sp.moving = false; sp.vx = sp.vy = 0; fresh = 0.01; mode = step >= 4 ? 'rest' : 'wait'; mt = -0.5; sound.chime(); if (step >= 4) swap(); }
  function fling(dt) { // a real loose thread: thirty light points in moving air
    const r = rope, n = r.p.length, end = CORNERS[0]; r.t += dt; if (!r.stuck) { r.len += dt * r.rate; const air = 2.1 + 1.6 * Math.sin(r.t * 1.7) + gust * 3; r.p[0].x = spin.x; r.p[0].y = spin.y; r.p[0].z = spin.z; for (let i = 1; i < n; i++) { const o = r.p[i], u = i / n, vx = (o.x - o.a) * 0.965, vy = (o.y - o.b) * 0.965, vz = (o.z - o.c) * 0.965; o.a = o.x; o.b = o.y; o.c = o.z; o.x += vx + air * dt * dt * 3.2; o.y += vy + (0.55 * Math.sin(r.t * 2.3 - i * 0.24) * 3 + (end[1] - o.y) * 1.8 * u + 0.12) * dt * dt; o.z += vz + Math.sin(r.t * 1.9 - i * 0.2) * 1.2 * dt * dt; }
      const g = r.len / (n - 1); for (let q = 0; q < 24; q++) for (let i = 1; i < n; i++) { const a = r.p[i - 1], b = r.p[i], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-6, k = (d - g) / d; if (d < g) continue; if (i === 1) { b.x -= dx * k; b.y -= dy * k; b.z -= dz * k; } else { b.x -= dx * k * 0.5; b.y -= dy * k * 0.5; b.z -= dz * k * 0.5; a.x += dx * k * 0.5; a.y += dy * k * 0.5; a.z += dz * k * 0.5; } }
      const t = r.p[n - 1]; if (t.x > end[0] - 0.05) { r.stuck = 0.001; sound.plop(1.5); r.p.forEach((o) => { o.a = o.x; o.b = o.y; o.c = o.z; }); }
    } else { r.stuck += dt; const u = S3(r.stuck, 0.15, 1.1); r.p.forEach((o, i) => { const f = i / (n - 1); o.x = lerp(o.a, lerp(spin.x, end[0], f), u); o.y = lerp(o.b, lerp(spin.y, end[1], f), u); o.z = lerp(o.c, lerp(spin.z, 0, f), u); }); if (r.stuck > 1.2) { rope = null; put(sides[0]); kick(0, 2.5, 0.6, 0, 0.7, 1); finishStep(); } }
    limbs.forEach((f) => (f.lift = f.i === 3 && rope ? 0.25 + 0.2 * Math.sin(r.t * 5 + f.s) : 0));
  }
  function dusk(dt) { // she takes the old web down piece by piece, spins in the dark, and in the morning there is dew
    night += dt; const T = 4.4; if (night < T) { const u = Math.max(0, night - 0.5) / (T - 0.5), a = u * TAU * 2, r = 0.62 - 0.3 * (Math.floor(u * 2) ? 1 : 0); goTo(HX + Math.cos(a) * r, HY + Math.sin(a) * r, 0, 2.2, dt); const cutTo = u * 2; let any = false; for (const e of edges) { if (!e.on || e.kind === FRAME || e.kind === SPOKE) continue; const q = turn(e.a) / TAU, d = Math.hypot(X[e.a] - HX, Y[e.a] - HY), outer = d > 0.45 ? 0 : 1; if (cutTo > outer + q) { e.on = false; any = true; } } if (any) refresh(); for (const f of [...flies, leaf]) if (f.on === 'kept' && cutTo > 1) { f.on = ''; f.g.visible = false; } if ((buzz -= dt) < 0) { buzz = 0.45; sound.brush(); } }
    else if (night - dt < T) { for (const f of [...flies, leaf]) { f.on = ''; f.g.visible = false; } load.fill(0); sp.moving = false; } else if (night > T + 1.7 && !dewy) { all(); rest(); mode = 'eat'; stand(0, true); dewy = true; dew = 0; U.fill(0); W.fill(0); } else if (night > T + 3.2) { night = -1; mode = 'rest'; mt = -3; calm = 0; turnOf = 0; swap(); sound.chime(); talk.hurry(); talk.speak('Good morning! Tiny water drops sit on her new web. Now every thread shows!'); }
  }
  const leaves = foliage[0];
  reset(); showcase = true; all(); rest(); stand(0, true);

  const icon = { leaf: '<path d="M7 33C5 17 16 6 34 7c0 17-9 27-24 23" fill="#c08a4a"/><path d="M6 35C12 26 19 19 27 13" stroke-width="2.500"/>', fly: '<ellipse cx="13" cy="15" rx="9" ry="5" transform="rotate(35 13 15)" fill="#dceefa" stroke-width="2.500"/><ellipse cx="27" cy="15" rx="9" ry="5" transform="rotate(-35 27 15)" fill="#dceefa" stroke-width="2.500"/><ellipse cx="20" cy="25" rx="5" ry="9" fill="#5d6878"/><circle cx="20" cy="13" r="4.500" fill="#b2402f"/>' };
  const again = { id: 'again', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { reset(); setActions(null); sound.whoosh(0.6); } };
  const wind = { id: 'breeze', label: 'Breeze', icon: '<path d="M4 15h20c6 0 6-9 0-9-3 0-4 2-4 4M4 22h27c6 0 6 9 0 9-3 0-4-2-4-4M4 29h14" stroke="#4a8fc4" stroke-width="3.500"/>', run: breeze }, spinIt = { id: 'build', label: 'Build', icon: '<path d="M20 4v32M6 12l28 16M34 12L6 28" stroke-width="2.500"/><path d="M20 11l8 4.500v9L20 29l-8-4.500v-9zM20 5l13 7.500v15L20 35 7 27.500v-15z" stroke="#6d8fb3" stroke-width="2.500"/>', run: () => build() };
  const morning = { id: 'morning', label: 'Next morning', icon: '<path d="M4 31h32" stroke-width="4"/><path d="M10 31a10 10 0 0 1 20 0z" fill="#ffc629"/><path d="M20 9v6M6 17l4 4M34 17l-4 4" stroke="#f0a020" stroke-width="3.500"/>', run: nextDay }, drop = { leaf: { id: 'land', label: 'Drop a leaf', icon: icon.leaf, run: land }, fly: { id: 'land', label: 'A fly comes', icon: icon.fly, run: land } };
  const near = V(0, 0), low = V(0, 0), pin2 = V(0, 0);
  return {
    root, name: 'Spider web', get color() { return bg; }, rugColor: '#6fa196', hello: 'How does a spider make a web? Press Build!',
    ask: ['How many legs does she have?', 'Which threads are sticky?', 'What does she do for a breeze, a leaf and a fly?', 'How does she know where the fly is?'],
    home: 'Early on a misty or dewy morning, look for webs on fences and bushes. Water drops make them easy to see. Look with your eyes only. Can you find the middle, the spokes and the spiral?',
    science: 'This is a garden spider, Araneus diadematus, an orb-weaver. Spiders are arachnids: eight legs and two body parts, while insects have six legs and three. The silk comes out of spinnerets at the back of the abdomen. She lets out a thread that the breeze carries across a gap, then makes a frame and spokes, a widely spaced dry spiral from the middle outward, and last a sticky spiral from the outside in, removing the dry one as she goes. A real web takes her roughly an hour. Many orb-weavers eat the old web, often daily, and reuse much of the silk protein. Most see poorly and feel vibrations through their legs. In this model the web is a real network of stretched threads, and she decides only from what reaches the threads near her feet: slow swaying, one bump, or fast shaking that goes on. She is drawn larger than life beside her web, and time runs fast. A spider that is bothered may bounce her web until she is a blur. Garden spiders are shy and harmless to people when left alone.',
    show: () => [step < 4 ? V(0, 1.75, 0) : V(px(at(2, 11)), py(at(2, 11)), 0)],
    names: [['Spinnerets', () => (step === 0 && mode === 'wait' && !showcase ? pin2.set(-0.68, 2.62, 0) : null)], ['White cross', () => (step === 0 && mode === 'wait' && !showcase ? pin2.set(-0.78, 2.3, 0) : null)], ['First thread', () => (step === 1 && mode === 'wait' ? low.set(0.2, 2.68, 0) : null)], ['Frame', () => (step === 2 && mode === 'wait' ? low.set(-0.62, 2.68, 0) : null)], ['Spokes', () => (step === 2 && mode === 'wait' ? near.set(0.45, 1.98, 0) : null)], ['Dry spiral', () => (step === 3 && mode === 'wait' ? near.set(0.45, 1.98, 0) : null)], ['Sticky spiral', () => (step >= 4 && night < 0 && !dewy && !showcase ? near.set(0, 2.62, 0) : null)], ['Dew', () => (dewy && dew > 0.5 && night < 0 ? near.set(0, 2.62, 0) : null)]],
    next: () => (mode === 'work' || mode === 'fling' || night >= 0 ? null : step < 4 ? 'build' : mode !== 'rest' || calm < 2 || [...flies, leaf].some((f) => f.on === 'in' || f.on === 'stuck') ? null : !tried.breeze ? 'breeze' : !tried.leaf || !tried.fly ? 'land' : !tried.morning ? 'morning' : 'land'),
    view: { at: [0, 1.5, 0], w: 3.1, h: 2.95, pitch: 0.1 },
    get dark() { return night > 3.6 && night < 6.4; },
    facts: ['Spiders are not insects. They have eight legs. Insects have six.', 'Silk is made inside the spider. It comes out of tiny spinnerets at her back end.', 'Most spiders like this one see poorly. They feel the web with their legs.', 'Not every thread is sticky! She walks on the dry ones.', 'When a web gets old, she eats it and makes a new one.', 'Spiders catch many flies and other small insects. That helps the garden.'],
    story: [
      { say: 'Meet the garden spider. She has eight legs, and a white cross on her back.', do() { reset(); }, hold: 4, see: { at: [-0.9, 2.4, 0], w: 1.15, h: 0.95, pitch: 0.1 } },
      { say: 'She lets out a long, light thread. The breeze carries it across the gap!', do() { plan(1, 4.4); }, hold: 6, see: null },
      { say: 'Now she makes a strong frame, and threads like the spokes of a wheel.', do() { plan(2, 6.7); }, hold: 6.9 },
      { say: 'Round and round she goes, with a dry thread she can walk on.', do() { plan(3, 4.6); }, hold: 4.9 },
      { say: 'Next comes the sticky thread, from the outside in. She takes up the dry one.', do() { plan(4, 6.7); }, hold: 6.9 },
      { say: 'She waits in the middle, head down. She cannot see well, so she feels with her legs.', do() { rest(); }, hold: 4.5, see: { at: [0, 1.75, 0], w: 1.5, h: 1.25, pitch: 0.1 } },
      { say: 'A breeze! The web sways slowly. She just holds on.', do() { breeze(); }, hold: 4, see: null },
      { say: 'A fly! It shakes the web fast. She runs to it, and wraps it in silk.', do() { sendFly(); }, hold: 7.4 },
      { say: 'At night she eats the old web. Then she makes a new one in the dark.', do() { night = 0; mode = 'eat'; dewy = false; }, hold: 7.4 },
      { say: 'In the morning, tiny water drops sit on every thread. Can you find a web outside?', hold: 5, see: { at: [0, 1.72, 0], w: 2, h: 1.7, pitch: 0.06 } },
    ],
    get actions() { return step < 4 ? [spinIt, wind, again] : [wind, drop[act], morning, again]; },
    get state() { return { step, mode, dewy, dew, night, sense, live: live.length, sp, flies: flies.map((f) => f.on), leaf: leaf.on, taps, peak: Math.max(...U.map(Math.abs)) }; },
    tap(ray) {
      if (night >= 0) return;
      const o = ray.ray.origin, d = ray.ray.direction, t = (root.position.z - o.z) / d.z, x = o.x + d.x * t - root.position.x, y = o.y + d.y * t - root.position.y; fresh = 0;
      const f = flies.find((q) => q.on === 'stuck' && q.done < 0.05 && Math.hypot(px(q.k) - x, py(q.k) - y) < 0.12); if (f) { f.on = 'free'; f.t = 0; f.from.copy(f.g.position); kick(X[f.k], Y[f.k], 0.12, 0, 1, 2); sound.buzz(); talk.hurry(); talk.remark('free', 'You helped the fly get loose! Away it goes.'); return; }
      if (Math.abs(x) > 1.2 || y < 0.95 || ray.intersectObject(leaves)[0]) return breeze(); if (step < 4) return build(); pluck(x, y);
    },
    leave() { reset(); showcase = true; all(); rest(); stand(0, true); },
    update(dt, t, active, dim) {
      clock += dt; talk.tick(dt); if (active && showcase) reset(); const ease = (k) => 1 - Math.exp(-k * dt);
      gustAge += dt; gust = S3(gustAge, 0, 0.7) * (1 - S3(gustAge, 3, 4.6)); bg = night >= 0 && night < 6 ? (night < 1.2 ? '#6d6280' : '#2c3350') : dewy && dew > 0.02 ? '#55786f' : '#3f756c';
      if (active) {
        calm += dt; if (mode === 'fling') fling(dt); else if (mode === 'work') work(dt); else if (night >= 0) dusk(dt); else if (step >= 4) { feel(dt); think(dt); }
        for (const f of flies) {
          if (!f.on) continue; f.t += dt; const g = f.g;
          if (f.on === 'in') { const u = Math.min(1, f.t / 1.5), q = u * u * (3 - 2 * u); g.position.set(lerp(f.from.x, px(f.k), q) + 0.08 * Math.sin(f.t * 9) * (1 - u), lerp(f.from.y, py(f.k), q) + 0.12 * Math.sin(f.t * 6) * (1 - u), lerp(f.from.z, 0.03, q)); f.turn += (1.2 - f.turn) * ease(5); if (u >= 1) { f.on = 'stuck'; f.t = 0; f.buzz = 0; kick(X[f.k], Y[f.k], 0.12, -2, -0.6, -3); sound.buzz(); } }
          else if (f.on === 'stuck') { const e = (1 - f.done) * (Math.sin(f.t * 5.2) > -0.45 ? 1 : 0.12), i = f.k * 3; W[i] += Math.sin(f.t * 71) * 430 * e * dt; W[i + 1] += Math.sin(f.t * 83 + 1) * 330 * e * dt; W[i + 2] += Math.sin(f.t * 77 + 2) * 430 * e * dt; load[f.k] = 14; if ((f.buzz -= dt) < 0 && e > 0.3) { f.buzz = 0.75; sound.buzz(); } }
          else if (f.on === 'free') { g.position.set(f.from.x + f.t * 0.9, f.from.y + f.t * 0.7 + 0.08 * Math.sin(f.t * 8), f.from.z + f.t * 0.5); load[f.k] = 0; if (f.t > 1.8) { f.on = ''; g.visible = false; } }
          if (f.on === 'stuck' || f.on === 'kept') g.position.set(px(f.k), py(f.k), pz(f.k) + 0.028); const flap = f.on === 'in' || f.on === 'free' ? 1 : f.on === 'stuck' ? 0.6 * (1 - f.done) : 0; g.rotation.z = f.turn + (f.on === 'stuck' ? 0.12 * Math.sin(f.t * 40) * (1 - f.done) : 0);
          f.wings.forEach((w, j) => { w.visible = f.done < 0.5; w.rotation.z = (j ? -1 : 1) * (0.45 + flap * 0.8 * (0.5 + 0.5 * Math.sin(f.t * 90))); }); const c = Math.max(0.001, f.done); f.wrap.scale.set(0.034 * c, 0.062 * c ** 0.5, 0.033 * c);
        }
        if (leaf.on) { const f = leaf, g = f.g; f.t += dt; if (f.on === 'in') { const u = Math.min(1, f.t / 1.9); g.position.set(lerp(f.from.x, px(f.k), u) + 0.16 * Math.sin(f.t * 4.4) * (1 - u), lerp(f.from.y, py(f.k), u), lerp(f.from.z, 0.03, u)); g.rotation.set(0.9 * Math.sin(f.t * 4) * (1 - u), 0.7 * Math.cos(f.t * 3.4) * (1 - u), f.spin + f.t * 0.9); if (u >= 1) { f.on = 'stuck'; f.t = 0; f.spin = g.rotation.z; load[f.k] = 75; kick(X[f.k], Y[f.k], 0.17, 0.6, -1.7, -3); sound.brush(); } } else if (f.on === 'stuck') { g.position.set(px(f.k), py(f.k), pz(f.k) + 0.02); g.rotation.set(0, 0, f.spin); } else if (f.on === 'fall') { const y = 0.52, u = Math.min(1, f.t / 1.5); g.position.set(f.from.x * lerp(1, 0.8, u) + 0.07 * Math.sin(f.t * 5) * (1 - u), lerp(f.from.y, y, u ** 1.3), lerp(f.from.z, 0.26, Math.min(1, u * 2))); g.rotation.set(-1.3 * u + 0.5 * Math.sin(f.t * 6) * (1 - u), 0.12 * u, f.spin); if (u >= 1) { f.on = 'down'; sound.brush(); } } }
        const n = Math.min(24, Math.max(1, Math.ceil(dt * 240))); for (let i = 0; i < n; i++) shake(dt / n);
        if (fresh > 0) { fresh += dt; if (fresh > 0.4) { talk.remark('done' + step, DONE[step]); fresh = 0; } }
        dew += ((dewy ? 1 : 0) - dew) * ease(dewy ? 0.75 : 2.5); if (dewy && night < 0) for (let i = 1; i < N; i++) if (!load[i]) load[i] = 0; 
      }
      let d = sp.want - sp.th; d = Math.atan2(Math.sin(d), Math.cos(d)); sp.th += d * ease(sp.moving ? 11 : 6); const [nk, nd] = step >= 2 || showcase ? [mode === 'rest' || mode === 'listen' || mode === 'bounce' ? 0 : nearKnot(sp.x, sp.y)[0], 0] : [0, 9], sway = nd < 1 ? 1 : 0; if ((mode === 'rest' || mode === 'listen' || mode === 'bounce' || mode === 'tug') && sway) { sp.x = HX + U[0] + sp.wob * Math.sin(sp.th); sp.y = HY + 0.02 + U[1] - sp.wob * Math.cos(sp.th); }
      sp.z += ((mode === 'rest' && gust > 0.3 ? 0.036 : 0.05) + (sway ? U[nk * 3 + 2] : 0) - sp.z) * ease(25); stand(dt);
      drawn = 0; const mine = 1 - 0.72 * dim; for (const e of live) { const a = e.a * 3, b = e.b * 3, q = Math.abs(W[a]) + Math.abs(W[a + 1]) + Math.abs(W[a + 2]); strand(X[e.a] + U[a], Y[e.a] + U[a + 1], U[a + 2], X[e.b] + U[b], Y[e.b] + U[b + 1], U[b + 2], THICK[e.kind], e.kind, Math.max(0, q - 0.12) * 1.5); }
      if (line !== null) strand(px(line), py(line), pz(line), spin.x, spin.y, spin.z, 0.0036, LIVE, 0.3); if (rope) for (let i = 1; i < rope.p.length; i++) { const a = rope.p[i - 1], b = rope.p[i]; strand(a.x, a.y, a.z, b.x, b.y, b.z, 0.0044, LIVE, 0.5); }
      if (mode === 'wrap' && prey && mt > 0.4 && mt < 3.2) for (let i = 0; i < 5; i++) { const a = mt * 11 + i * 1.3, c = prey.g.position; strand(spin.x, spin.y, spin.z, c.x + 0.035 * Math.cos(a), c.y + 0.06 * Math.sin(a), c.z + 0.02, 0.003, WRAP, 0.3); }
      silkGeo.instanceCount = drawn; aA.needsUpdate = aB.needsUpdate = aP.needsUpdate = true; const u = silk.material.uniforms; u.tone.value.set(showcase ? '#66808a' : '#eef5ff').multiplyScalar(mine); u.power.value = dewy ? 0.8 : 0.95;
      drops.visible = dew > 0.02; if (drops.visible) { beads.forEach(([i, f, r], j) => { const e = edges[i], q = e.on ? r * dew : 0; drops.setMatrixAt(j, M.makeScale(q, q * 1.08, q).setPosition(lerp(px(e.a), px(e.b), f), lerp(py(e.a), py(e.b), f) - q * 0.5, lerp(pz(e.a), pz(e.b), f) + 0.002)); }); drops.instanceMatrix.needsUpdate = true; }
      SC.set(1, 1, 1); leafAt.forEach(([p, a, s, w], i) => { const air = 0.25 + gust * 2.6; near.set(p.x, p.y, p.z); Q.setFromEuler(E.set(0.35 * Math.sin(w * 3) + 0.05 * air * Math.sin(t * 2.3 + w), 0.3 * Math.sin(w * 5) + 0.07 * air * Math.sin(t * 3.1 + w * 2), a + 0.045 * air * Math.sin(t * 2.7 + w))); M.compose(near, Q, SC.setScalar(s)); foliage[0].setMatrixAt(i, M); foliage[1].setMatrixAt(i, M); }); foliage[0].instanceMatrix.needsUpdate = foliage[1].instanceMatrix.needsUpdate = true;
    },
  };
}
const E = new THREE.Euler();
