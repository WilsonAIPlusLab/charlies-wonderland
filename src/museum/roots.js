import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, bumps, glass, matte, mesh, metal, narrator, surface, table, touchBox, water as wet, wood } from './things.js';

// Two hills of the same soil under the same rain. Every drop lands somewhere, runs downhill and carries off soil: more
// when it runs fast and steep, much less where roots hold the soil. Drops that follow the same path dig gullies, and what
// they carry ends up in the jars. Nothing is scripted; the bare hill really gets lower by the soil that is in its jar.
const TOP = 0.42, W = 1.36, D = 1.0, NX = 38, NZ = 28, LOW = 0.56, HIGH = 1.16, FLOOR = 0.24, S = THREE.MathUtils.smoothstep, N = 220, JAR = { x: 0.215, h: 0.44, r: 0.17 }, FULL = 620, Z0 = -0.12;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const NV = (NX + 1) * (NZ + 1), SKY = 1.72, telling = () => document.body.classList.contains('telling');
/* a crown of leaves: a few rough balls melted together */
function crown() { const parts = [[0, 0, 0, 0.17], [-0.12, -0.05, 0.04, 0.12], [0.13, -0.04, 0.02, 0.125], [0.02, 0.1, -0.03, 0.13], [0.03, -0.05, 0.11, 0.11], [-0.05, 0.02, -0.11, 0.12]].map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, 5).translate(x, y, z)), g = mergeGeometries(parts), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + 0.2 * bumps(x * 17, y * 17, z * 17, 2); a.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; }

export function createRoots({ sound, say, spray }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.7, 1.7, TOP, 0.05));
  const m4 = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion(), e = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3(), clean = new THREE.Color('#7cc6ee'), mud = new THREE.Color('#7a4a24'), top = new THREE.Color('#7b5031'), deep = new THREE.Color('#c08a52'), lawn = new THREE.Color('#5f8f3c');
  const tuft = mergeGeometries([[-0.5, 0], [-0.2, 1.4], [0.15, 2.6], [0.45, 4], [0.05, 5.2]].map(([a, b]) => new THREE.ConeGeometry(0.011, 0.13, 4).translate(0, 0.06, 0).rotateZ(a).rotateY(b).toNonIndexed()));
  const rootGeo = (() => { const parts = [], tube = (pts, r) => parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))), 14, r, 6).toNonIndexed()); tube([[0, 0.02], [0.012, -0.12], [-0.012, -0.24], [0.01, -0.37]], 0.011); for (const s of [-1, 1]) { tube([[0, -0.01], [s * 0.06, -0.07], [s * 0.1, -0.17], [s * 0.095, -0.28]], 0.008); tube([[0, -0.1], [s * 0.05, -0.16], [s * 0.05, -0.26]], 0.006); tube([[s * 0.07, -0.09], [s * 0.13, -0.13], [s * 0.155, -0.2]], 0.005); } return mergeGeometries(parts); })();
  const petals = mergeGeometries([...Array.from({ length: 5 }, (_, i) => new THREE.SphereGeometry(0.022, 8, 6).scale(1, 0.5, 1).translate(0.027, 0, 0).rotateY((i / 5) * 6.283).toNonIndexed()), new THREE.SphereGeometry(0.018, 8, 6).translate(0, 0.008, 0).toNonIndexed()]), stem = new THREE.CylinderGeometry(0.006, 0.006, 0.17, 6).translate(0, 0.08, 0);
  const inst = (geo, mat, n) => { const o = new THREE.InstancedMesh(geo, mat, n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o); return o; };
  const cloudGeo = mergeGeometries([[0, 0, 0.2], [-0.23, -0.04, 0.15], [0.24, -0.03, 0.16], [-0.1, 0.09, 0.15], [0.12, 0.1, 0.14], [-0.4, -0.08, 0.09], [0.41, -0.07, 0.1]].map(([x, y, r]) => new THREE.SphereGeometry(r, 18, 12).translate(x, y, 0).toNonIndexed()));

  const plank = wood('#d79a58'), leafM = matte('#4f8f3a', 0.9, 'leaf'), trunkM = matte('#6f5443', 1, 'soil'), crownGeo = crown(), trunkGeo = mergeGeometries([new THREE.CylinderGeometry(0.024, 0.042, 0.34, 12).translate(0, 0.17, 0), ...[0, 2.1, 4.2].map((a) => new THREE.ConeGeometry(0.022, 0.12, 8).rotateZ(1.2).translate(0.045, 0.012, 0).rotateY(a))]), pebbleGeo = (() => { const g = new THREE.IcosahedronGeometry(1, 3), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + 0.25 * bumps(x * 1.6, y * 1.6, z * 1.6, 2); a.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; })();
  /* one hill: s = -1 (left, planted) or 1 (right, bare). `u` runs 0 at the low end by the jar to 1 at the high outer end */
  const sides = [-1, 1].map((s, k) => {
    const h = new Float32Array(NV), h0 = new Float32Array(NV), wx = (u) => s * (0.42 + u * W), geo = new THREE.BufferGeometry(), pos = new Float32Array(NV * 3), col = new Float32Array(NV * 3), idx = [];
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const u = i / NX, v = j / NZ, n = j * (NX + 1) + i, base = LOW + (HIGH - LOW) * (0.35 * u + 0.65 * S(u, 0, 1)); h0[n] = base + 0.012 * Math.sin(u * 9 + v * 7) * Math.sin(v * 11 + 1) + 0.02 * Math.cos((v - 0.5) * 6); pos[n * 3] = wx(u); pos[n * 3 + 2] = Z0 + (v - 0.5) * D; if (i < NX && j < NZ) { const a = n, b = n + 1, d = n + NX + 1, f = d + 1; s > 0 ? idx.push(a, d, b, b, d, f) : idx.push(a, b, d, b, f, d); } }
    geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); root.add(mesh(geo, surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'soil')));
    /* the hill is cut open at the front and at the low end, to look inside */
    const cutN = NX + 1 + NZ, cp = new Float32Array((cutN) * 3 * 3), cc = new Float32Array(cutN * 3 * 3), ci = [], cg = new THREE.BufferGeometry(); for (let i = 0; i < cutN - 1; i++) for (let r = 0; r < 2; r++) { const a = i * 3 + r, b = a + 3; ci.push(a, a + 1, b, b, a + 1, b + 1); }
    cg.setIndex(ci); cg.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); const cutM = surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), 'soil'); root.add(mesh(cg, cutM));
    root.add(box(0.05, HIGH - 0.02, D + 0.02, plank, s * (0.42 + W + 0.03), TOP + (HIGH - 0.02) / 2, Z0, 0.02), box(W + 0.05, FLOOR, D + 0.02, plank, s * (0.42 + W / 2 + 0.03), TOP + FLOOR / 2, Z0, 0.02));
    const pebbles = inst(pebbleGeo, matte('#a9a196', 0.95, 'stone'), 9); for (let i = 0; i < 9; i++) { const u = 0.08 + i * 0.1; pebbles.setMatrixAt(i, m4.compose(pv.set(wx(u), TOP + FLOOR + 0.05 + rnd() * 0.14 * (0.4 + u), Z0 + D / 2 + 0.002), q.setFromEuler(e.set(0, 0, rnd() * 3)), sv.set(0.035 + rnd() * 0.02, 0.022, 0.012))); }
    /* gutter, jar */
    root.add(box(0.13, 0.03, D * 0.98, metal('#b9c2cb', 0.35), s * 0.365, TOP + LOW - 0.1, Z0, 0.01)); const jarG = new THREE.CylinderGeometry(JAR.r, JAR.r * 0.94, JAR.h, 36, 1, true), jar = mesh(jarG, glass('#e8f8ff', 0.2), s * JAR.x, TOP + JAR.h / 2 + 0.01, Z0 + D / 2 + 0.1); jar.castShadow = false; jar.renderOrder = 3; root.add(jar, mesh(new THREE.TorusGeometry(JAR.r, 0.013, 8, 36).rotateX(Math.PI / 2), glass('#ffffff', 0.55), s * JAR.x, TOP + JAR.h + 0.01, jar.position.z));
    const waterM = wet('#8fd0f0', 0.6), water = mesh(new THREE.CylinderGeometry(JAR.r * 0.95, JAR.r * 0.9, 1, 36).translate(0, 0.5, 0), waterM, jar.position.x, TOP + 0.02, jar.position.z); root.add(water);
    /* plants */
    const plants = Array.from({ length: 170 }, (_, i) => ({ u: 0.03 + rnd() * 0.94, v: i < 14 ? 0.985 : 0.02 + rnd() * 0.95, a: rnd() * 6.28, s: 0.7 + rnd() * 0.6, d: rnd() * 0.5 })); plants.slice(0, 14).forEach((p, i) => { p.u = 0.05 + i * 0.069; p.s = 1.05; });
    const trees = [[0.76, 0.3, 1.15], [0.4, 0.2, 0.9]].map(([u, v, z]) => { const g = new THREE.Group(), top = mesh(crownGeo, leafM, 0, 0.44, 0); g.add(mesh(trunkGeo, trunkM), top); g.userData = { u, v, z }; g.rotation.y = u * 9; root.add(g); return g; });
    const grass = inst(tuft, matte('#58a03c', 0.9, 'leaf'), 170), roots = inst(rootGeo, matte('#efdcb4', 0.85), 14), stems = inst(stem, matte('#4f9a35'), 16), heads = inst(petals, matte('#ffffff', 0.7), 16), P = ['#ff5f98', '#ffd23f', '#ffffff', '#b58cf5']; for (let i = 0; i < 16; i++) heads.setColorAt(i, c.set(P[i % 4]));
    const cloudM = matte('#ffffff', 1), cloud = mesh(cloudGeo, cloudM, wx(0.52), TOP + SKY, Z0); cloud.castShadow = false; root.add(cloud);
    const drops = Array.from({ length: N }, () => ({ on: 0, x: 0, y: 0, z: 0, u: 0, v: 0, vu: 0, vv: 0, fall: 0, soil: 0, age: 0 })), rain = inst(new THREE.SphereGeometry(1, 8, 6), matte('#ffffff', 0.25), N); rain.castShadow = false; for (let i = 0; i < N; i++) rain.setColorAt(i, clean);
    return { trees, s, k, h, h0, wx, geo, pos, col, cg, cp, cc, jar, water, waterM, plants, grass, roots, stems, heads, cloud, cloudM, drops, rain, grown: k ? 0 : 1, planted: !k, vol: 0, soil: 0, lost: 0, due: 0, dirty: true, green: true, level: 0, lift: 0 };
  });
  const at = (o, u, v) => { const x = Math.min(NX - 1e-4, Math.max(0, u * NX)), z = Math.min(NZ - 1e-4, Math.max(0, v * NZ)), i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, n = j * (NX + 1) + i, h = o.h; return (h[n] * (1 - a) + h[n + 1] * a) * (1 - b) + (h[n + NX + 1] * (1 - a) + h[n + NX + 2] * a) * b; };
  function dig(o, u, v, amount) { // take soil (or put it back) around one point
    const x = Math.min(NX - 1.001, Math.max(0, u * NX)), z = Math.min(NZ - 1.001, Math.max(0, v * NZ)), i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, n = j * (NX + 1) + i; let got = 0;
    for (const [m, w] of [[n, (1 - a) * (1 - b)], [n + 1, a * (1 - b)], [n + NX + 1, (1 - a) * b], [n + NX + 2, a * b]]) { const room = o.h[m] - Math.max(FLOOR + 0.05, o.h0[m] - 0.4), t = Math.min(room, amount * w); o.h[m] -= t; got += t; } o.dirty = true; return got;
  }
  function slump(o) { // loose soil that stands too steep slides down, so gullies get slanting sides
    const h = o.h, most = 0.052; for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const n = j * (NX + 1) + i; for (let k = 0; k < 2; k++) { if (k ? j === NZ : i === NX) continue; const m = n + (k ? NX + 1 : 1), d = h[n] - h[m], over = Math.abs(d) - most; if (over > 0) { const t = Math.sign(d) * over * 0.25; h[n] -= t; h[m] += t; } } }
  }
  function shape(o) {
    const { h, h0, pos, col, cp, cc } = o, grass = o.grown;
    for (let n = 0; n < NV; n++) { pos[n * 3 + 1] = TOP + h[n]; const worn = Math.min(1, (h0[n] - h[n]) * 5.5); c.copy(top).lerp(lawn, grass * 0.75 * (1 - worn)).lerp(deep, Math.max(0, worn)); const k = 0.95 + 0.07 * Math.sin(n * 12.9); col[n * 3] = c.r * k; col[n * 3 + 1] = c.g * k; col[n * 3 + 2] = c.b * k; }
    o.geo.attributes.position.needsUpdate = o.geo.attributes.color.needsUpdate = true; o.geo.computeVertexNormals();
    const total = NX + 1 + NZ; for (let i = 0; i < total; i++) { const front = i >= NZ, n = front ? NZ * (NX + 1) + (i - NZ) : i * (NX + 1), y = h[n]; for (let r = 0; r < 3; r++) { const p = (i * 3 + r) * 3; cp[p] = pos[n * 3]; cp[p + 1] = TOP + (r === 0 ? y : r === 1 ? Math.max(FLOOR, y - 0.2) : FLOOR - 0.01); cp[p + 2] = pos[n * 3 + 2]; (r === 0 ? c.copy(top).multiplyScalar(0.8) : r === 1 ? c.copy(deep).multiplyScalar(0.85) : c.copy(deep)); cc[p] = c.r; cc[p + 1] = c.g; cc[p + 2] = c.b; } }
    o.cg.attributes.position.needsUpdate = o.cg.attributes.color.needsUpdate = true; o.cg.computeVertexNormals();
    o.plants.forEach((p, i) => { const g = S(o.grown, p.d * 0.7, p.d * 0.7 + 0.5), y = TOP + at(o, p.u, p.v), x = o.wx(p.u), z = Z0 + (p.v - 0.5) * D; o.grass.setMatrixAt(i, m4.compose(pv.set(x, y - 0.012, z), q.setFromEuler(e.set(0, p.a, 0)), sv.setScalar(Math.max(0.0001, g * p.s)))); if (i < 14) o.roots.setMatrixAt(i, m4.compose(pv.set(x, y, Z0 + D / 2 + 0.008), q.identity(), sv.set(g * (i % 2 ? 0.8 : 1), Math.max(0.0001, g * Math.min(1, (y - TOP - FLOOR) / 0.4) * (i % 2 ? 0.8 : 1)), g))); if (i >= 20 && i < 36) { const f = i - 20, t = g * p.s; o.stems.setMatrixAt(f, m4.compose(pv.set(x, y, z), q.identity(), sv.setScalar(Math.max(0.0001, t)))); o.heads.setMatrixAt(f, m4.compose(pv.set(x, y + 0.17 * t, z), q.setFromEuler(e.set(0.5, 0, 0)), sv.setScalar(Math.max(0.0001, t * 1.2)))); } });
    for (const g of o.trees) { const { u, v, z } = g.userData, k = S(o.grown, 0.2, 1); g.visible = k > 0.01; g.position.set(o.wx(u), TOP + at(o, u, v) - 0.015, Z0 + (v - 0.5) * D); g.scale.setScalar(Math.max(0.001, k * z)); }
    for (const m of [o.grass, o.roots, o.stems, o.heads]) { m.instanceMatrix.needsUpdate = true; m.visible = o.grown > 0.01; }
  }
  sides.forEach((o) => { o.h.set(o.h0); shape(o); o.dirty = false; });
  const tag = new THREE.Vector3(), puff = new THREE.Vector3(); let dry = false, dust = 0, acting = false, fresh = false, left = 0, hard = true, lastHard = true, rains = 0, patter = 0, wait = 0, told = true;
  const [L, R] = sides;
  function empty() { for (const o of sides) { o.vol = o.soil = 0; } }
  function pour(strong) { if (!told && rains && strong === hard) { sound.pop(0.8); return; } // it is raining already: first see what this rain does
    if (!left && L.vol > FULL * 0.72) { empty(); sound.drain(); } fresh = false; hard = lastHard = strong; left = 6; wait = 0; told = false; rains++; talk.reset(); talk.hurry(); sound.whoosh(strong ? 1 : 0.4); talk.speak(strong ? 'Big rain! Which hill will wash away?' : 'A little rain. Watch the water run down!'); }
  function plant() { if (R.planted) { talk.hurry(); talk.speak('Both hills have plants now. Press Big rain!'); sound.pop(0.8); return; } R.planted = true; fresh = true; left = 0; told = true; empty(); R.drops.forEach((d) => (d.on = 0)); sound.pop(1.2); talk.reset(); talk.hurry(); talk.speak('Grow, little plants! Look, the roots go down. Now what will rain do?'); }
  function reset() { left = 0; dry = false; empty(); L.planted = true; L.grown = 1; R.planted = false; R.grown = 0; rains = 0; told = true; fresh = false; sides.forEach((o) => { o.h.set(o.h0); o.lost = 0; o.dirty = true; o.drops.forEach((d) => (d.on = 0)); }); talk.reset(); sound.drain(); talk.hurry(); talk.speak('Two new hills! One has plants. One is bare. Press Big rain!'); }
  const hits = sides.map((o) => { const h = touchBox(1.45, 1.95, 1.1, o.wx(0.5), TOP + 1.0, Z0); root.add(h); return h; });
  return {
    root, name: 'Roots hold on', color: '#f2c94c', rugColor: '#f2c94c', hello: 'Two hills! One has plants, and one is bare. Press Big rain, and see which one washes away!',
    science: 'When rain hits bare soil, it knocks grains loose and carries them downhill. This is called erosion. Plants slow it in several ways: leaves break the fall of the drops, stems slow the water so more of it soaks in, and roots bind the soil together. Fast water on a steep slope carries the most. In the 1930s, drought and plowed-up prairie led to the Dust Bowl on the American plains: wind, not rain, carried the bare soil away. The government then had more than 200 million trees planted there to slow the wind.',
    ask: ['What is different about the two hills?', 'Why is one jar brown?', 'What do the roots do?'],
    home: 'Fill two trays with soil, one with grass growing in it. Tip them up and water them gently. Which water is brown? Wash hands after.',
    show: () => [new THREE.Vector3(R.wx(0.5), TOP + SKY, Z0 + 0.2)],
    view: { at: [0, 1.36, 0.05], w: 3.7, h: 2.1, pitch: 0.3 },
    facts: ['Roots go down between the bits of soil, and hold them like lots of little fingers.', 'Rain and wind can carry bare soil away. This is called erosion.', 'Leaves help too. They catch the rain, so it lands softly.', 'The brown in the jar is soil. It came from the bare hill!', 'It takes nature hundreds of years to make a thin layer of new soil.'],
    names: [['Hill with plants', L.wx(0.5), 0], ['Bare hill', R.wx(0.5), 1], ['Roots', 0, 2]].map(([n, x, k]) => [n, () => k === 1 && R.planted ? null : k === 2 ? (L.grown > 0.5 ? tag.set(L.wx(0.78), TOP + 0.42, Z0 + D / 2 + 0.05) : null) : (k === 0 && L.grown < 0.5 ? null : tag.set(x, TOP + 0.1, Z0 + D / 2 + 0.08))]),
    next: () => (left || !told || dust || (R.planted && R.grown < 1) ? null : !R.planted ? (rains ? 'plant' : 'hard') : fresh ? 'hard' : 'again'),
    story: [
      { say: 'Long ago, tall grass covered a wide, flat land in America. We call it the prairie.', do() { reset(); talk.reset(); L.planted = R.planted = true; L.grown = R.grown = 1; acting = true; dust = 0; sides.forEach((o) => (o.dirty = true)); }, hold: 1, see: null },
      { say: 'Under the grass, roots went deep down. They held the soil tight.', hold: 1.5, see: { at: [-1.1, 1.1, 0.2], w: 1.7, h: 1.2, pitch: 0.14 } },
      { say: 'Then people plowed the grass away, to plant wheat. The roots were gone, and the soil was bare.', do() { sides.forEach((o) => { o.planted = false; o.grown = 0; o.dirty = true; }); sound.brush(); }, hold: 1.5, see: null },
      { say: 'For years there was hardly any rain. The soil turned to dry dust.', do() { dry = true; }, hold: 1.5 },
      { say: 'Whoosh! The wind picked up the dust. Dark clouds of dust hid the sun!', do() { dust = 5; sound.whoosh(1); }, hold: 2.5 },
      { say: 'So people planted trees, more than two hundred million of them! The trees slowed the wind.', do() { dry = false; sides.forEach((o) => (o.planted = true)); sound.pop(1.2); }, hold: 2 },
      { say: 'And plants held the soil again. Rain can wash bare soil away, too. Let us see!', do() { reset(); }, hold: 1 },
      { say: 'Splash! Watch the two hills. Which one keeps its soil?', do: () => pour(true), hold: 5 },
      { say: 'The water from the bare hill is brown with soil. The roots kept the other hill safe!', hold: 2.5, see: { at: [0, 0.95, 0.4], w: 2, h: 1.1, pitch: 0.24 } },
    ],
    actions: [
      { id: 'soft', label: 'Soft rain', icon: '<path d="M10 20c-6 0-6-9 1-9 1-7 13-8 15-1 8-1 9 10 2 10z" fill="#fff"/><path d="M14 27v3M24 29v3" stroke="#2f8fe0" stroke-width="4"/>', run: () => pour(false) },
      { id: 'hard', label: 'Big rain', icon: '<path d="M10 18c-6 0-6-9 1-9 1-7 13-8 15-1 8-1 9 10 2 10z" fill="#aab6c8"/><path d="M9 24l-3 11M17 24l-3 11M25 24l-3 11M33 24l-3 11" stroke="#2f8fe0" stroke-width="4"/>', run: () => pour(true) },
      { id: 'plant', label: 'Plant grass', icon: '<path d="M20 22V10" stroke-width="3"/><path d="M20 13c-2-8-9-9-13-7 1 6 6 9 13 7zM20 11c1-7 8-9 13-7-1 6-6 9-13 7z" fill="#5da53c"/><path d="M4 22h32"/><path d="M20 22v14M20 25c-6 1-8 4-9 9M20 25c6 1 8 4 9 9" stroke="#b08a50" stroke-width="3"/>', run: plant },
      { id: 'again', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 11" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run: reset },
    ],
    get state() { return { left: +left.toFixed(1), jars: sides.map((o) => ({ vol: o.vol, mud: +(o.soil / Math.max(1, o.vol)).toFixed(4), lost: +o.lost.toFixed(2), grown: +o.grown.toFixed(2), deepest: +Math.max(...o.h.map((y, i) => o.h0[i] - y)).toFixed(3) })) }; },
    leave() { told = true; left = 0; dust = 0; talk.reset(); },
    tap(ray) { if (ray.intersectObjects(hits)[0]) pour(lastHard); },
    update(dt, t, active) {
      talk.tick(dt); if (acting && !telling()) { acting = false; dry = false; dust = 0; if (L.grown < 1) reset(); }
      if (dust) { dust = Math.max(0, dust - dt); if (Math.random() < dt * 45) { const o = sides[Math.random() < 0.5 ? 0 : 1], u = 0.1 + Math.random() * 0.8, v = Math.random(); puff.set(o.wx(u), TOP + at(o, u, v) + 0.03, Z0 + (v - 0.5) * D).add(root.position); spray(puff, { n: 4, color: ['#b58a58', '#9c7244', '#c9a06c'][Math.floor(Math.random() * 3)], up: 2.4, out: 1.3 }); } }
      left = Math.max(0, left - dt); const raining = left > 0; if (raining && active && (patter += dt) > (hard ? 0.11 : 0.22)) { patter = 0; sound.patter(); }
      let running = 0;
      for (const o of sides) {
        if (o.planted && o.grown < 1) { o.grown = Math.min(1, o.grown + dt / 2.2); o.dirty = true; }
        const hold = 1 - 0.98 * o.grown; if (raining) o.due += dt * (hard ? 60 : 20);
        for (let i = 0; i < N; i++) {
          const d = o.drops[i]; let s = 0;
          if (!d.on) { if (o.due >= 1) { o.due--; d.on = 1; d.u = 0.06 + Math.random() * 0.92; d.v = 0.03 + Math.random() * 0.94; d.y = TOP + SKY - 0.08; d.fall = -1.2; d.soil = d.vu = d.vv = d.age = 0; } }
          if (d.on === 1) { d.fall -= 5 * dt; d.y += d.fall * dt; d.x = o.wx(d.u); d.z = Z0 + (d.v - 0.5) * D; s = hard ? 0.019 : 0.014; const g = TOP + at(o, d.u, d.v); if (d.y <= g) { d.y = g; d.on = 2; } }
          else if (d.on === 2) {
            d.age += dt; const eps = 0.035, gu = (at(o, d.u + eps, d.v) - at(o, d.u - eps, d.v)) / (2 * eps * W), gv = (at(o, d.u, Math.min(1, d.v + eps)) - at(o, d.u, Math.max(0, d.v - eps))) / (2 * eps * D), drag = Math.exp(-(2.6 + 3.5 * o.grown) * dt);
            /* a hollow fills up and spills over its lower lip, so water never stops for good */ d.vu = (d.vu - Math.max(gu, 0.22) * 4.2 * dt - 0.3 * dt) * drag; d.vv = (d.vv - gv * 4.2 * dt) * drag; d.u += (d.vu * dt) / W; d.v += (d.vv * dt) / D; if (d.v < 0.02 || d.v > 0.98) { d.v = Math.min(0.98, Math.max(0.02, d.v)); d.vv *= -0.3; }
            const sp = Math.hypot(d.vu, d.vv), room = sp * 0.75 * (hard ? 1 : 0.55); if (d.u > 0.02 && d.u < 0.98) { const here = at(o, d.u, d.v), below = d.u < 0.05 ? LOW - 0.16 : at(o, d.u - 0.05, d.v), above = at(o, Math.min(1, d.u + 0.05), d.v); if (d.soil < room) d.soil += dig(o, d.u, d.v, Math.min((room - d.soil) * 2.4 * dt * hold, Math.max(0, here - below - 0.004) * 0.6)); else d.soil += dig(o, d.u, d.v, -Math.min((d.soil - room) * 0.7 * dt, Math.max(0, above - here) * 0.4)); }
            d.x = o.wx(Math.max(0, d.u)); d.z = Z0 + (d.v - 0.5) * D; d.y = TOP + at(o, d.u, d.v) + 0.008; s = 0.02; running++; if (d.u <= 0) { d.on = 3; d.age = 0; } else if (d.age > 9) { dig(o, d.u, d.v, -d.soil); d.on = 0; }
          } else if (d.on === 3) { // along the gutter to the front and into the jar
            d.age += dt; const jz = o.jar.position.z; if (d.z < jz - 0.04) { d.z = Math.min(jz, d.z + 1.5 * dt); d.x += (o.s * 0.37 - d.x) * Math.min(1, dt * 9); d.y += (TOP + LOW - 0.07 - d.y) * Math.min(1, dt * 9); d.fall = 0; } else { d.fall -= 5 * dt; d.y += d.fall * dt; d.x += (o.s * JAR.x - d.x) * Math.min(1, dt * 9); d.z += (jz - d.z) * Math.min(1, dt * 9); if (d.y < TOP + 0.04 + JAR.h * 0.85 * o.level) { d.on = 0; if (o.vol < FULL) { o.vol++; o.soil += d.soil; } o.lost += d.soil; } } s = 0.02;
          }
          o.rain.setMatrixAt(i, m4.makeScale(s, d.on === 1 ? s * 2.4 : s * 0.8, s).setPosition(d.x, d.y, d.z)); if (d.on > 1) o.rain.setColorAt(i, c.copy(clean).lerp(mud, Math.min(1, d.soil * 7))); else o.rain.setColorAt(i, clean);
        }
        if (!raining) o.due = 0; o.rain.instanceMatrix.needsUpdate = o.rain.instanceColor.needsUpdate = true; if (o.dirty) { if (o.grown < 1) slump(o); shape(o); o.dirty = false; }
        const soft = 1 - Math.exp(-5 * dt); o.level += (o.vol / FULL - o.level) * soft; o.water.visible = o.level > 0.004; o.water.scale.set(1, Math.max(0.001, JAR.h * 0.85 * o.level), 1); const dirt = Math.min(1, (o.soil / Math.max(1, o.vol)) * 7); o.lift += (dirt - o.lift) * soft * 0.6; o.waterM.color.copy(clean).lerp(mud, S(o.lift, 0.05, 0.75)); o.waterM.opacity = 0.62 + 0.35 * S(o.lift, 0.05, 0.6);
        o.cloudM.color.lerp(c.set(raining ? (hard ? '#8d9ab0' : '#c3ccda') : dust ? '#7d5a36' : '#ffffff'), soft); o.cloud.visible = !dry || dust > 0; o.cloud.position.y = TOP + SKY + Math.sin(t * 0.9 + o.k) * 0.015; o.cloud.scale.setScalar(dust ? 1.3 + 0.05 * Math.sin(t * 5 + o.k) : raining && hard ? 1.08 + 0.02 * Math.sin(t * 9) : 1);
      }
      if (!active || told || raining) return; wait += dt; if (wait < 1.6 || (running > 14 && wait < 5)) return;
      const bare = R.grown < 0.5; if (talk.remark('end', !bare ? 'Now the soil stays on both hills! The roots are holding on to it.' : rains < 2 ? 'Look at the jars! The bare hill washed away and made brown water.' : 'Roots hold the soil, like little fingers! Let us plant the bare hill.')) told = true;
    },
  };
}
