import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, bumps, card, cutout, glass, matte, mesh, metal, narrator, table, touchBox, water as wet, wood as oak } from './things.js';

// River water through layers the child chooses. Everything in the water has a size and every layer has gaps; a thing stops
// at the first layer whose gaps are smaller than it is. Big things landing on sand clog it, so the order matters as well.
// Germs are smaller than every gap here, and that is why nobody should drink the clear water.
const TOP = 0.5, X = 0.02, R = 0.4, S = THREE.MathUtils.smoothstep, SLOT = [TOP + 0.84, TOP + 1.15, TOP + 1.46], RIM = TOP + 1.92, JR = 0.36, JH = 0.62, G = 5;
const LAYERS = [
  { id: 'net', name: 'net', gap: 0.05, tall: 0.05, speed: 1.6 },
  { id: 'stones', name: 'stones', gap: 0.022, tall: 0.2, speed: 0.75 },
  { id: 'sand', name: 'sand', gap: 0.004, tall: 0.22, speed: 0.3 },
];
const KINDS = { leaf: { n: 9, size: 0.09, clog: 1 }, bit: { n: 26, size: 0.03, clog: 0.12 }, mud: { n: 90, size: 0.012, clog: 0 }, water: { n: 170, size: 0, clog: 0 } };

const telling = () => document.body.classList.contains('telling');
/* a small stone, no two directions alike */
function pebble(r, seed) { const g = new THREE.IcosahedronGeometry(r, 2), a = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const k = 1 + 0.28 * bumps(v.x * 16 + seed, v.y * 16, v.z * 16, 2); a.setXYZ(i, v.x * k * 1.1, v.y * k * 0.8, v.z * k); } g.computeVertexNormals(); return g; }

export function createFilter({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.6, 1.7, TOP, 0.05));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color();
  const pane = (o = 0.2) => glass('#e4f6ff', o * 0.8);
  const inst = (geo, mat, n, on = root) => { const o = new THREE.InstancedMesh(geo, mat, n); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; on.add(o); return o; };
  /* stand, tube, jar */
  const wood = oak('#d79a58'); for (const s of [-1, 1]) root.add(box(0.08, 2.0, 0.1, wood, X + s * 0.56, TOP + 1.0, -0.12, 0.02)); root.add(box(1.2, 0.08, 0.1, wood, X, TOP + 0.76, -0.45, 0.02), box(1.2, 0.05, 0.5, wood, X, TOP + 0.025, -0.02, 0.02)); for (const s of [-1, 1]) root.add(box(0.08, 0.08, 0.42, wood, X + s * 0.56, TOP + 0.76, -0.26, 0.02));
  const tube = mesh(new THREE.CylinderGeometry(R + 0.03, R + 0.03, RIM - TOP - 0.8, 48, 1, true), pane(), X, (RIM + TOP + 0.8) / 2, 0); tube.castShadow = false; tube.renderOrder = 5; const spout = mesh(new THREE.CylinderGeometry(R + 0.03, 0.11, 0.13, 48, 1, true), pane(0.35), X, TOP + 0.735, 0); spout.castShadow = false; spout.renderOrder = 5;
  root.add(tube, spout, mesh(new THREE.TorusGeometry(R + 0.03, 0.022, 10, 48).rotateX(Math.PI / 2), metal('#d5dbe2'), X, RIM, 0), mesh(new THREE.TorusGeometry(R + 0.03, 0.022, 10, 48).rotateX(Math.PI / 2), metal('#d5dbe2'), X, TOP + 0.8, 0));
  const jar = mesh(new THREE.CylinderGeometry(JR, JR * 0.94, JH, 48, 1, true), pane(0.28), X, TOP + 0.05 + JH / 2, 0); jar.castShadow = false; jar.renderOrder = 6; const waterM = wet('#a9dcf2', 0.5), water = mesh(new THREE.CylinderGeometry(JR * 0.95, JR * 0.9, 1, 48).translate(0, 0.5, 0), waterM, X, TOP + 0.055, 0); water.renderOrder = 2; root.add(jar, water, mesh(new THREE.TorusGeometry(JR, 0.014, 8, 48).rotateX(Math.PI / 2), matte('#ffffff', 0.3), X, TOP + 0.05 + JH, 0));
  /* a bucket of river water */
  const BR = 0.3, bucket = new THREE.Group(), REST = new THREE.Vector3(-1.2, TOP, 0.12), OVER = new THREE.Vector3(-0.46, RIM + 0.12, 0.02); bucket.position.copy(REST); root.add(bucket); const tin = metal('#b9c2cb', 0.38); tin.side = THREE.DoubleSide; for (const [y, k] of [[0.14, 0.835], [0.36, 0.925]]) bucket.add(mesh(new THREE.TorusGeometry(BR * k + 0.004, 0.008, 8, 48).rotateX(Math.PI / 2), tin, 0, y, 0)); bucket.add(mesh(new THREE.CylinderGeometry(BR, BR * 0.76, 0.5, 40, 1, true).translate(0, 0.26, 0), tin), mesh(new THREE.CylinderGeometry(BR * 0.76, BR * 0.76, 0.02, 40), tin, 0, 0.02, 0), mesh(new THREE.TorusGeometry(BR, 0.016, 10, 40).rotateX(Math.PI / 2), tin, 0, 0.51, 0)); const handle = mesh(new THREE.TorusGeometry(BR, 0.01, 8, 32, Math.PI), tin, 0, 0.51, 0); handle.rotation.x = 0.9; const grip = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 16).rotateZ(Math.PI / 2), oak('#a8683a'), 0, BR, 0); handle.add(grip); bucket.add(handle);
  const murk = mesh(new THREE.CircleGeometry(BR * 0.95, 40).rotateX(-Math.PI / 2), matte('#7d5530', 0.25), 0, 0.42, 0), leafGeo = cutout([[-0.055, 0], [-0.02, 0.026], [0.03, 0.022], [0.06, 0], [0.03, -0.022], [-0.02, -0.026]], 0.004, matte('#5da53c')).geometry.rotateX(-Math.PI / 2); bucket.add(murk); const scum = inst(leafGeo, matte('#6f9a3a', 0.8, 'leaf'), 6, bucket); for (let i = 0; i < 6; i++) scum.setMatrixAt(i, m4.compose(p.set(Math.cos(i * 2.4) * 0.17, 0.43, Math.sin(i * 2.4) * 0.17), q.setFromEuler(e.set(0, i * 1.7, 0)), v.setScalar(1.3)));
  /* the three layers, waiting on steps at the right */
  [0.06, 0.26, 0.46].forEach((h, i) => root.add(box(0.98, h, 0.5, wood, 1.26, TOP + h / 2, 0.52 - i * 0.5, 0.02)));
  const layers = LAYERS.map((spec, i) => {
    const g = new THREE.Group(), home = new THREE.Vector3(1.26, TOP + [0.06, 0.26, 0.46][i] + 0.01, 0.52 - i * 0.5); g.position.copy(home); root.add(g);
    if (i === 0) { const wires = []; for (let k = -4; k <= 4; k++) { const len = 2 * Math.sqrt(0.36 ** 2 - (k * 0.078) ** 2); wires.push(new THREE.CylinderGeometry(0.007, 0.007, len, 6).rotateZ(Math.PI / 2).translate(0, 0.03, k * 0.078), new THREE.CylinderGeometry(0.007, 0.007, len, 6).rotateX(Math.PI / 2).translate(k * 0.078, 0.03, 0)); } g.add(mesh(mergeGeometries(wires), metal('#dfe5ea')), mesh(new THREE.TorusGeometry(0.365, 0.025, 12, 48).rotateX(Math.PI / 2), oak('#a8683a'), 0, 0.03, 0)); }
    else {
      const ring = mesh(new THREE.CylinderGeometry(0.385, 0.385, spec.tall, 48, 1, true), pane(0.25), 0, spec.tall / 2, 0); ring.castShadow = false; ring.renderOrder = 4; g.add(ring);
      if (i === 1) { const n = 74, o = inst(pebble(0.066, 3), matte('#ffffff', 0.85, 'stone'), n, g); let k = 0; for (let l = 0; l < 2; l++) for (let j = 0; j < 37; j++) { const a = j * 2.4 + l, r = 0.053 * Math.sqrt(j); o.setMatrixAt(k, m4.compose(p.set(Math.cos(a) * r, 0.055 + l * 0.09, Math.sin(a) * r), q.setFromEuler(e.set(j, j * 2, 0)), v.set(1, 0.8, 0.95))); o.setColorAt(k++, c.set(['#9aa1ad', '#b9b3a8', '#7f8794', '#cfc8bb'][j % 4])); } }
      else { const grains = inst(new THREE.SphereGeometry(0.009, 6, 5), matte('#ffffff', 1), 190, g); grains.castShadow = false; g.add(mesh(new THREE.CylinderGeometry(0.375, 0.375, spec.tall - 0.015, 48).translate(0, spec.tall / 2, 0), matte('#dcb673', 1, 'soil'))); for (let j = 0; j < 190; j++) { const a = j * 2.4, r = 0.0262 * Math.sqrt(j); grains.setMatrixAt(j, m4.makeTranslation(Math.cos(a) * r, spec.tall - 0.008, Math.sin(a) * r)); grains.setColorAt(j, c.set(['#f5d59a', '#d19f56', '#edc27c'][j % 3])); } }
    }
    const hit = touchBox(0.98, 0.5, 0.5, 0, 0.12, 0); g.add(hit); return { ...spec, i, g, hit, home, slot: -1, from: new THREE.Vector3(), to: new THREE.Vector3().copy(home), t: 1, clog: 0, caught: { leaf: 0, bit: 0, mud: 0 } };
  });
  /* inside a hill: where rain gets cleaner by itself. A drop travels through it during the story */
  const chart = new THREE.Group(), path = new THREE.CatmullRomCurve3([[-0.62, 0.74], [-0.6, 0.34], [-0.58, 0.2], [-0.5, 0.05], [-0.56, -0.08], [-0.42, -0.22], [-0.3, -0.38], [0, -0.44], [0.34, -0.43], [0.62, -0.4], [0.86, -0.42], [1.12, -0.5]].map(([x, y]) => new THREE.Vector3(x, y, 0.05)));
  const hill = (g, w, h, lift, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(0, h * (0.3 + lift)); g.bezierCurveTo(w * 0.3, h * (0.26 + lift), w * 0.5, h * (0.42 + lift), w * 0.82, h * Math.min(0.8, 0.72 + lift * 0.2)); g.lineTo(w * 0.86, h); g.lineTo(0, h); g.fill(); };
  const view = card(2.6, 1.6, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h * 0.7); s.addColorStop(0, '#9fcdea'); s.addColorStop(1, '#e6f4fa'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#7fae58'; g.fillRect(0, h * 0.74, w, h * 0.3);
    hill(g, w, h, 0, '#6b9c45'); hill(g, w, h, 0.035, '#6e4a30'); hill(g, w, h, 0.12, '#dcb673'); hill(g, w, h, 0.4, '#a79c8c');
    g.save(); g.beginPath(); g.rect(0, 0, w * 0.86, h); g.clip(); for (let i = 0; i < 900; i++) { const x = Math.abs((Math.sin(i * 12.9898) * 43758.5) % 1) * w * 0.8, y = h * (0.44 + Math.abs((Math.sin(i * 78.233) * 12543.1) % 1) * 0.24), top = h * (0.42 + 0.35 * Math.max(0, x / w - 0.2) ** 1.1); if (y > top) { g.fillStyle = ['#c99c56', '#f0d092', '#b98a48'][i % 3]; g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); } }
    for (let i = 0; i < 90; i++) { const x = ((i * 0.618) % 1) * w * 0.84, y = h * (0.72 + ((i * 0.27) % 1) * 0.14); if (y < h * (0.7 + 0.1 * Math.max(0, x / w - 0.3))) continue; g.fillStyle = ['#8d8478', '#b9b0a2', '#7a7268'][i % 3]; g.beginPath(); g.ellipse(x, y, 15 + (i % 4) * 4, 11 + (i % 3) * 3, i, 0, 7); g.fill(); } g.restore();
    g.fillStyle = 'rgba(74,160,220,.45)'; g.fillRect(0, h * 0.75, w * 0.86, h * 0.12); g.fillStyle = '#5c5550'; g.fillRect(0, h * 0.87, w * 0.87, h * 0.13);
    g.fillStyle = '#5bb2e4'; g.beginPath(); g.moveTo(w * 0.84, h * 0.77); g.bezierCurveTo(w * 0.9, h * 0.76, w * 0.92, h * 0.84, w, h * 0.84); g.lineTo(w, h); g.lineTo(w * 0.87, h); g.lineTo(w * 0.86, h * 0.85); g.fill();
    g.fillStyle = '#fff'; for (const [x, y, r] of [[0.2, 0.12, 0.07], [0.27, 0.09, 0.09], [0.35, 0.12, 0.07]]) { g.beginPath(); g.arc(w * x, h * y, h * r, 0, 7); g.fill(); }
    g.font = '700 ' + h * 0.062 + 'px "Fredoka Variable", sans-serif'; g.textBaseline = 'middle'; for (const [t, x, y, c1] of [['Soil', 0.05, 0.375, '#fff'], ['Sand', 0.05, 0.56, '#5a3a14'], ['Stones and water', 0.05, 0.815, '#143a55'], ['Hard rock', 0.05, 0.935, '#fff'], ['Spring', 0.86, 0.69, '#143a55']]) { g.fillStyle = c1; g.fillText(t, w * x, h * y); }
  }, 760); view.material.transparent = false; const hero = mesh(new THREE.LatheGeometry([[0, -0.05], [0.035, -0.04], [0.05, -0.012], [0.042, 0.022], [0.018, 0.062], [0, 0.092]].map(([x, y]) => new THREE.Vector2(x, y)), 28), matte('#ffffff', 0.12)), clearBlue = new THREE.Color('#2f9be6'), brown = new THREE.Color('#8a5a2e'); chart.add(box(2.72, 1.72, 0.06, wood, 0, 0, -0.035, 0.03), view, hero); chart.position.set(0, TOP + 1.05, 0.72); chart.rotation.x = -0.14; chart.visible = false; root.add(chart); let chartGoal = 0, chartNow = 0, trip = 0, tripTo = 0, dirt = 0, acting = false; const plan = [];
  /* what is in the water */
  const looks = { leaf: [leafGeo, matte('#ffffff', 0.8, 'leaf'), ['#6f9a3a', '#a8772e', '#c78a2e']], bit: [pebble(0.03, 8), matte('#ffffff', 0.9, 'stone'), ['#5a4030', '#7a6a58', '#3f3a36']], mud: [new THREE.SphereGeometry(0.0125, 6, 4), matte('#ffffff', 1), ['#7a4a24', '#8a5a30', '#6b4020']], water: [new THREE.SphereGeometry(0.019, 7, 5), new THREE.MeshStandardMaterial({ roughness: 0.15 }), ['#8fd0f0']] };
  const all = [], sets = Object.entries(KINDS).map(([kind, k]) => { const o = inst(looks[kind][0], looks[kind][1], k.n), cols = looks[kind][2], list = []; for (let i = 0; i < k.n; i++) { o.setColorAt(i, c.set(cols[i % cols.length])); const a = i * 2.399, r = (R - 0.06) * Math.sqrt((i + 0.5) / k.n), it = { kind, k, i, on: 0, x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0, v: 0, wait: 0, in: null, past: 0, spin: i * 1.3, t: 0 }; list.push(it); all.push(it); } o.castShadow = kind === 'leaf' || kind === 'bit'; return { o, list, kind }; });
  let without = false, job = null, pours = 0, ended = true, quiet = 0, got = { leaf: 0, bit: 0, mud: 0, water: 0 }, level = 0, murky = 0, used = null, slow = false, next = false, drip = 0;
  const inTube = () => layers.filter((l) => l.slot >= 0).sort((a, b) => b.slot - a.slot); let stack = [];
  const move = (l, to) => { l.from.copy(l.g.position); l.to.copy(to); l.t = 0; };
  function wash() { all.forEach((d) => (d.on = 0)); layers.forEach((l) => { l.clog = 0; l.caught.leaf = l.caught.bit = l.caught.mud = 0; }); got.leaf = got.bit = got.mud = got.water = 0; }
  function toggle(l) {
    if (job || !ended) { talk.hurry(); talk.speak('Wait for the water to run through!'); return; }
    if (all.some((d) => d.on)) wash(); talk.reset();
    if (l.slot >= 0) { const s = l.slot; l.slot = -1; move(l, l.home); layers.forEach((o) => { if (o.slot > s) { o.slot--; move(o, p.set(X, SLOT[o.slot], 0)); } }); sound.pop(0.8); if (l.id === 'sand' && without) { talk.hurry(); talk.speak('No more sand! Will the water still be clear? Press Pour!'); } }
    else { l.slot = layers.filter((o) => o.slot >= 0).length; move(l, p.set(X, SLOT[l.slot], 0)); sound.pop(1 + l.slot * 0.15); talk.hurry(); talk.speak({ net: 'A net with big holes. It can catch the leaves!', stones: 'Little stones! What can slip between them?', sand: 'Sand! It has tiny, tiny gaps. Will the mud fit through?' }[l.id]); }
    stack = inTube();
  }
  function pour() { if (job || !ended) return; if (layers[2].slot < 0) without = false; wash(); stack = inTube(); job = { t: 0, sent: 0 }; ended = false; quiet = 0; pours++; slow = false; talk.reset(); talk.hurry(); sound.pop(); talk.speak('Here comes the dirty river water!'); }
  const tag = new THREE.Vector3(), hits = [touchBox(0.85, 0.85, 0.8, REST.x, TOP + 0.35, 0.15), touchBox(1, 1.3, 0.9, X, TOP + 1.4, 0)]; root.add(...hits);
  const order = all.slice().sort((a, b) => ((a.i * 0.618 + (a.kind === 'leaf' ? 0.1 : 0.3)) % 1) - ((b.i * 0.618 + (b.kind === 'leaf' ? 0.1 : 0.3)) % 1));
  function result() {
    const ids = stack.map((l) => l.id), sand = layers[2], clean = got.mud < 8;
    if (!ids.length) return 'Nothing stopped the dirt! What could catch it?';
    if (clean && slow) return 'Clear, but so slow! Leaves clogged the sand. Put the net on top next time.';
    if (clean) return 'Look, the water is clear! The mud got stuck between the grains of sand.';
    if (ids.length === 1 && ids[0] === 'net') return 'The net caught the leaves! But mud went through. What else can we add?';
    return sand.slot < 0 ? 'The big bits are stuck! But the water is still brown. What else can we add?' : 'Still a little brown. Try again!';
  }
  return {
    root, name: 'Clean the water', color: '#5cc9b8', hello: 'This river water is full of mud and leaves. Press Sand to catch the mud!',
    science: 'This is a real way to filter water. Each layer stops whatever is bigger than its gaps: the net stops leaves, the stones stop bits of bark and gravel, and the sand holds back most of the mud. The order matters, because leaves lying on the sand clog it. A filter like this does not make water safe to drink: many germs, and anything dissolved such as salt, can still pass. Drinking water is also treated to kill germs. The ground filters rain in a similar way, but not perfectly either. James Simpson built a large sand filter for London in 1829.',
    ask: ['What did the net catch?', 'Which layer caught the mud?', 'Is it safe to drink? Why not?'],
    home: 'Poke holes in a paper cup. Add a coffee filter, sand and small stones, then pour in muddy water. Never drink it, and wash your hands.',
    show() { return [this.next() === 'pour' || (!pours && stack.length) ? new THREE.Vector3(REST.x, TOP + 0.35, 0.3) : (layers[this.next() === 'stones' ? 1 : this.next() === 'net' ? 0 : 2]).g.position.clone().add(new THREE.Vector3(0, 0.1, 0.1))]; },
    view: { at: [0, 1.62, 0.05], w: 3.65, h: 2.6, pitch: 0.3 },
    facts: ['Big things get stuck first. Little things slip through until the gaps are tiny.', 'Sand has tiny, tiny gaps between its grains. Mud gets stuck there.', 'Clear water can still have germs. They are too small to see, so do not drink it!', 'Rain gets cleaner as it soaks down through sand and stones in the ground.', 'Salt melts into water and hides there. Sand cannot catch it!'],
    names: [['River water', new THREE.Vector3(REST.x, TOP, 0.62)], ['Glass jar', new THREE.Vector3(X, TOP, 0.62)], ...LAYERS.map((l, i) => [['Net', 'Stones', 'Sand'][i], i])].map(([n, at]) => [n, () => (chartNow > 0.05 ? null : typeof at !== 'number' ? at : layers[at].slot >= 0 ? tag.set(X + 0.66, SLOT[layers[at].slot] + 0.1, 0.1) : tag.copy(layers[at].home).add(p.set(0.02, 0.02, 0.33)))]),
    next: () => (job || !ended || plan.length || layers.some((l) => l.t < 1) ? null : without ? (layers[2].slot < 0 ? 'pour' : 'sand') : layers[2].slot < 0 ? 'sand' : layers[1].slot < 0 ? 'stones' : layers[0].slot < 0 ? 'net' : 'pour'),
    story: [
      { say: 'This is the story of a little raindrop. Down it falls, onto a hill.', do() { plan.length = 0; job = null; ended = true; bucket.position.copy(REST); bucket.rotation.z = 0; murk.visible = scum.visible = true; wash(); layers.forEach((l) => { if (l.slot >= 0) { l.slot = -1; move(l, l.home); } }); stack = []; chartGoal = 1; acting = true; trip = 0; tripTo = 0.18; dirt = 0; }, hold: 1.5, see: { at: [0, 1.52, 0.7], w: 2.9, h: 1.85, pitch: 0.14 } },
      { say: 'It sinks into the brown soil, and picks up some mud.', do() { tripTo = 0.31; dirt = 1; }, hold: 1.5 },
      { say: 'Then it squeezes down between the grains of sand. The mud gets stuck, but the water slips through!', do() { tripTo = 0.52; dirt = 0; }, hold: 2 },
      { say: 'Deep down, water fills all the little gaps in the ground. We call it groundwater.', do() { tripTo = 0.7; }, hold: 1.5 },
      { say: 'It moves very slowly. After a long, long time, it comes out again. Splash! A clear, cool spring!', do() { tripTo = 1; }, hold: 2 },
      { say: 'People can clean water with sand, too. In London, James Simpson built a big sand filter, in 1829.', do() { chartGoal = 0; }, hold: 1, see: null },
      { say: 'Let us build a small one! Sand first, then stones, and a net on top.', do() { plan.push([0.1, () => toggle(layers[2])], [1.3, () => toggle(layers[1])], [1.3, () => toggle(layers[0])]); }, hold: 3 },
      { say: 'In goes the muddy river water. The net stops the leaves. The sand stops the mud.', do: () => pour(), hold: 6 },
      { say: 'Drip, drip, drip. Look, the water is clear!', hold: 3, see: { at: [0, 1.2, 0.1], w: 1.8, h: 1.6, pitch: 0.2 } },
      { say: 'But do not drink it! Tiny germs can hide in clear water. Water workers clean it even more.', hold: 1.5, see: null },
    ],
    actions: [
      { id: 'sand', label: 'Sand', icon: '<path d="M3 33c5-19 29-19 34 0z" fill="#e6bd74"/><path d="M15 26h.1M22 23h.1M26 29h.1M20 30h.1" stroke-width="3.500"/>', run: () => toggle(layers[2]) },
      { id: 'stones', label: 'Stones', icon: '<circle cx="12" cy="26" r="8" fill="#9aa1ad"/><circle cx="28" cy="27" r="7" fill="#b9b3a8"/><circle cx="20" cy="13" r="7.500" fill="#cfc8bb"/>', run: () => toggle(layers[1]) },
      { id: 'net', label: 'Net', icon: '<circle cx="20" cy="20" r="15" fill="#fff"/><path d="M13 7v26M20 5v30M27 7v26M7 13h26M5 20h30M7 27h26" stroke-width="2"/>', run: () => toggle(layers[0]) },
      { id: 'pour', label: 'Pour', icon: '<path d="M7 12l18-8 6 15-17 7z" fill="#ff6f61"/><path d="M12 27c-4 5-5 9-1 9s4-4 1-9z" fill="#8a5f36"/>', run: pour },
    ],
    get state() { return { stack: stack.map((l) => l.id), ended, got: { ...got }, caught: stack.map((l) => ({ id: l.id, ...l.caught })), clog: +layers[2].clog.toFixed(2), slow }; },
    leave() { chartGoal = 0; plan.length = 0; talk.reset(); },
    tap(ray) { const h = ray.intersectObjects([...layers.map((l) => l.hit), ...hits])[0]; if (!h) return; if (h.object === hits[0] || h.object === hits[1]) { if (h.object === hits[1] && !stack.length && !pours) { pour(); return; } pour(); } else { const l = layers.find((o) => o.hit === h.object); l.slot >= 0 && ended && !(without && l.id === 'sand') ? pour() : toggle(l); } },
    update(dt, t, active) {
      talk.tick(dt); if (acting && !telling()) { acting = false; chartGoal = 0; plan.length = 0; }
      if (plan.length && (plan[0][0] -= dt) < 0) plan.shift()[1]();
      chartNow += (chartGoal - chartNow) * (1 - Math.exp(-5 * dt)); chart.visible = chartNow > 0.01; if (chart.visible) { chart.scale.setScalar(Math.max(0.001, chartNow)); trip = Math.min(tripTo, trip + dt * 0.075); path.getPointAt(trip, hero.position); hero.position.x += Math.sin(t * 5) * 0.004; hero.material.color.lerp(dirt ? brown : clearBlue, 1 - Math.exp(-1.2 * dt)); }
      for (const l of layers) if (l.t < 1) { l.t = Math.min(1, l.t + dt / 0.75); const k = S(l.t, 0, 1), inside = l.slot >= 0, up = RIM + 0.12; /* over the rim, then straight down */ const a = S(l.t, 0, 0.55), b = S(l.t, 0.5, 1); if (Math.abs(l.from.x - l.to.x) < 0.1) l.g.position.lerpVectors(l.from, l.to, k); else if (inside) l.g.position.set(l.from.x + (l.to.x - l.from.x) * a, l.from.y + (up - l.from.y) * S(l.t, 0, 0.4) + (l.to.y - up) * b, l.from.z + (l.to.z - l.from.z) * a); else l.g.position.set(l.from.x + (l.to.x - l.from.x) * S(l.t, 0.4, 0.9), l.from.y + (up - l.from.y) * S(l.t, 0, 0.45) + (l.to.y - up) * S(l.t, 0.6, 1), l.from.z + (l.to.z - l.from.z) * S(l.t, 0.4, 0.9)); if (l.t === 1 && active) l.id === 'net' ? sound.click() : sound.thud(); }
      if (job) {
        job.t += dt; const go = S(job.t, 0, 0.8) - S(job.t, 3.7, 4.5), tip = S(job.t, 0.8, 1.3) - S(job.t, 3.3, 3.8); bucket.position.lerpVectors(REST, OVER, go); bucket.position.y += Math.sin(Math.min(1, go) * Math.PI) * 0.15; bucket.rotation.z = -tip * 1.75; murk.visible = scum.visible = job.t < 1.1 || job.t > 4.2; if (job.t > 1.1 && !job.told) { job.told = true; if (active) sound.pour(); }
        const want = Math.floor(S(job.t, 1.1, 3.3) * order.length); while (job.sent < want) { const d = order[job.sent++]; d.on = 1; d.y = RIM + 0.02 + Math.random() * 0.12; d.v = -0.5; d.in = null; d.past = 0; d.t = 0; d.side = 1; } if (job.t > 4.5) { bucket.position.copy(REST); bucket.rotation.z = 0; job = null; }
      }
      const floorY = TOP + 0.06, surface = floorY + JH * 0.82 * level; let busy = 0;
      for (const { o, list, kind } of sets) {
        for (const d of list) {
          let s = d.on ? 1 : 0;
          if (d.on === 1) {
            busy++; d.t += dt; d.side = Math.max(0, d.side - dt * 2.2); let l = d.past < stack.length ? stack[d.past] : null;
            if (d.in) { l = d.in; const y0 = SLOT[l.slot], sp = (l.speed / (1 + l.clog * 0.55)) * (0.75 + 0.5 * ((d.i * 0.37) % 1)); d.y -= sp * dt; if (d.y < y0) { d.in = null; d.past++; d.v = -0.2; } s = l.id === 'net' ? 1 : 0.7; }
            else {
              d.v -= G * dt; d.y += d.v * dt; const roof = l ? SLOT[l.slot] + l.tall : -9;
              if (l && d.y <= roof + 0.004) { if (d.k.size > l.gap) { d.on = 2; d.in = l; l.caught[kind]++; l.clog += l.id === 'sand' ? d.k.clog : d.k.clog * 0.04; d.y = roof + 0.006 + d.k.size * 0.12 + ((d.i * 0.31) % 1) * (kind === 'leaf' ? 0.05 : kind === 'bit' ? 0.03 : 0.008); d.v = 0; } else { d.in = l; d.y = roof; d.v = 0; } }
              else if (!l && d.y < TOP + 0.8) { const k = Math.min(1, dt * 14), r = Math.hypot(d.x, d.z), lim = d.y > TOP + 0.67 ? 0.4 - (TOP + 0.8 - d.y) * 2.3 : JR * 0.86; if (d.y > TOP + 0.67 && r > 0.09) d.pinch = Math.min(1, (0.09 + Math.max(0, lim - 0.09)) / r); d.now = (d.now ?? 1) + ((d.pinch ?? 1) - (d.now ?? 1)) * k; if (d.y < surface + 0.02) { d.on = 3; d.t = 0; got[kind]++; if (kind === 'water') d.on = 0; else d.rest = kind === 'leaf' ? 1 : 0; if (active && kind === 'water' && (drip += 1) % 9 === 0) sound.plop(1.3 + Math.random() * 0.4); } }
            }
          } else if (d.on === 3) { d.t += dt; d.now = Math.min(0.82, (d.now ?? 1) + dt * 0.8); if (kind === 'leaf') d.y += (surface + 0.004 - d.y) * Math.min(1, dt * 5); else if (kind === 'bit') d.y += (floorY + 0.03 + ((d.i * 0.31) % 1) * 0.05 - d.y) * Math.min(1, dt * 1.4); else { const aim = floorY + 0.03 + ((d.i * 0.618) % 1) * Math.max(0.01, surface - floorY - 0.06); d.y += (aim + Math.sin(t * 0.7 + d.i) * 0.012 - d.y) * Math.min(1, dt * 2); } }
          if (d.on === 1 && d.past < stack.length) d.now = 1; if (!d.on) { d.now = 1; d.pinch = 1; }
          const k = d.now ?? 1, spill = d.on === 1 ? d.side ?? 0 : 0; if (d.on === 1 && !d.in && kind === 'leaf') d.spin += dt * 3; e.set(d.on === 1 && kind === 'leaf' ? Math.sin(d.spin) * 0.6 : (d.i % 5) * 0.08 - 0.16, d.i * 1.9, 0);
          o.setMatrixAt(d.i, m4.compose(p.set(X + d.x * k * (1 - spill * 0.8) - spill * 0.12, d.y, d.z * k * (1 - spill * 0.8)), q.setFromEuler(e), v.setScalar(Math.max(0.0001, s * (kind === 'leaf' ? 1.35 : 1)))));
        }
        o.instanceMatrix.needsUpdate = true;
      }
      level += (got.water / KINDS.water.n - level) * (1 - Math.exp(-6 * dt)); murky += ((got.water ? got.mud / KINDS.mud.n : 0) - murky) * (1 - Math.exp(-4 * dt)); water.visible = level > 0.005; water.scale.y = Math.max(0.001, JH * 0.82 * level); waterM.color.set('#a9dcf2').lerp(c.set('#8a5f36'), S(murky, 0, 0.3)); waterM.opacity = 0.58 + 0.27 * S(murky, 0, 0.6);
      if (!ended && !job) { if (busy > 12 && layers[2].slot >= 0 && layers[2].clog > 3) slow = true; if (busy === 0) { quiet += dt; if (quiet > 0.7) { ended = true; next = got.mud < 8; without = next; if (active) { talk.hurry(); if (next) sound.chime(); talk.speak(result()); } } } }
      if (active && ended && next) { if (talk.remark('germs', 'It looks clean. But do not drink it! Tiny germs can still slip through the sand.')) next = false; }
    },
  };
}
