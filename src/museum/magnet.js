import * as THREE from 'three';
import { box, matte, mesh, metal, print, rock, table, things, water, wood } from './things.js';

// A horseshoe magnet that really pulls: the closer the steel, the harder the pull.
const TOP = 0.8, LIFT = TOP + 0.15, X = 1.3, Z0 = -0.75, Z1 = 0.62;
const LIST = [
  { id: 'clip', name: 'paper clip', steel: 1, long: 0.15, half: 0.01, at: [-1, -0.45] },
  { id: 'crayon', name: 'wax crayon', half: 0.036, at: [-0.45, -0.55] },
  { id: 'nut', name: 'steel nut', steel: 1, long: 0.095, half: 0.03, at: [0.1, -0.3] },
  { id: 'leaf', name: 'leaf', half: 0.01, at: [0.65, -0.6] },
  { id: 'bolt', name: 'steel bolt', steel: 1, long: 0.15, half: 0.06, at: [1.1, -0.3] },
  { id: 'block', name: 'wooden block', half: 0.09, at: [-0.7, 0.05] },
  { id: 'spoon', name: 'steel spoon', steel: 1, long: 0.24, half: 0.034, at: [0.7, 0.1] },
  { id: 'rubberBall', name: 'rubber ball', half: 0.1, at: [1.05, 0.35] },
  { id: 'foil', name: 'aluminum foil', half: 0.1, at: [-1.05, 0.38] }, // a metal that does not stick: many children expect everything shiny to
];
// where things hang on each pole, as angles away from straight ahead
const SLOTS = [[0, 0.1], [1, 0.1], [0, 1.0], [1, 1.0], [0, 1.9], [1, 1.9]];

/* the Earth: a simple map of the real continents, wrapped around a ball */
function earthBall(r) {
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

export function createMagnet({ sound, say }) {
  const root = new THREE.Group();
  root.add(table(3.1, 1.8, TOP));

  root.add(box(2.86, 0.012, 1.56, matte('#2f8f86', 0.95, 'cloth'), 0, TOP + 0.004, 0, 0.005)); // a felt mat
  const mag = new THREE.Group(), red = matte('#d81f33', 0.35), tip = metal('#dfe5ea', 0.25);
  const bend = new THREE.Shape();
  bend.absarc(0, 0, 0.25, 0, Math.PI, false); bend.absarc(0, 0, 0.12, Math.PI, 0, true);
  const arch = mesh(new THREE.ExtrudeGeometry(bend, { depth: 0.09, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 5, curveSegments: 48 }).translate(0, 0, -0.045).rotateX(Math.PI / 2), red, 0, 0, 0.36);
  mag.add(arch);
  for (const s of [-1, 1]) { const n = print(0.1, 0.1, '#d81f33', [[s < 0 ? 'N' : 'S', 0.56, 0.95, '#ffffff']]); n.rotation.x = -Math.PI / 2; n.position.set(s * 0.185, 0.06, 0.24); mag.add(n, box(0.146, 0.106, 0.24, red, s * 0.185, 0, 0.245, 0.018), box(0.146, 0.106, 0.14, tip, s * 0.185, 0, 0.07, 0.014)); }
  const rest = new THREE.Vector3(0, LIFT, 0.35), goal = rest.clone();
  mag.position.copy(rest); root.add(mag);

  const items = LIST.map((s) => {
    const body = things[s.id](s.color); body.position.set(s.at[0], TOP + 0.012 + s.half, s.at[1]); body.rotation.y = s.at[0] * 2.3; root.add(body);
    return { ...s, body, v: new THREE.Vector3(), slot: -1, hop: null, told: 0 };
  });

  /* story things: a lodestone with iron nails, a floating compass needle, and the Earth with the magnet inside it */
  const V = (x, y, z) => new THREE.Vector3(x, y, z), iron = metal('#7c828c', 0.45), props = {}, prop = (id, x, z) => { const g = new THREE.Group(); g.position.set(x, TOP + 0.012, z); g.visible = false; g.scale.setScalar(0.001); root.add(g); props[id] = { g, goal: 0, k: 0 }; return g; };
  const stoneG = prop('stone', 0, 0), lode = rock(0.3, '#4a4442', 6); lode.position.y = 0.17; stoneG.add(lode);
  for (let i = 0; i < 3; i++) { const fleck = rock(0.055, '#8b5a3c', i + 3); fleck.position.set([-0.2, 0.12, 0.24][i], [0.22, 0.34, 0.12][i], [0.16, 0.1, 0.17][i]); stoneG.add(fleck); }
  const nails = Array.from({ length: 9 }, (_, i) => {
    const a = i * 2.4 + 0.4, n = new THREE.Group(), away = V(Math.cos(a) * (0.75 + (i % 3) * 0.12), 0.02, Math.sin(a) * 0.5 + 0.1), up = 0.35 + (i % 4) * 0.2, d = V(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up));
    n.add(mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.15, 10), iron), mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 16), iron, 0, 0.078, 0), mesh(new THREE.ConeGeometry(0.009, 0.03, 10).rotateX(Math.PI), iron, 0, -0.09, 0)); stoneG.add(n);
    return { n, away, stuck: V(0, 0.17, 0).addScaledVector(d, 0.36), lie: new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(Math.cos(a + 1), 0, Math.sin(a + 1))), out: new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d), k: 0 };
  });
  const bowlG = prop('compass', 0, 0.05), china = matte('#dfeee6', 0.25); china.side = THREE.DoubleSide; const lathe = (pts, m) => mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 56), m);
  const needle = new THREE.Group(), steel = metal('#aab2bc', 0.2), dart = (s, m) => { const c = mesh(new THREE.ConeGeometry(0.02, 0.2, 14).rotateX(s * Math.PI / 2), m, 0, 0.032, s * 0.1); return c; };
  needle.add(mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.028, 32), wood('#c99a5c')), dart(-1, matte('#d81f33', 0.35)), dart(1, steel)); needle.position.y = 0.185;
  const letter = (t, z) => { const m = print(0.13, 0.13, '#2f8f86', [[t, 0.55, 0.9, '#ffffff']]); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.008, z); return m; };
  needle.scale.setScalar(1.45); bowlG.add(lathe([[0.001, 0], [0.16, 0], [0.18, 0.02], [0.34, 0.12], [0.4, 0.235], [0.375, 0.235], [0.32, 0.135], [0.16, 0.045], [0.001, 0.04]], china), mesh(new THREE.CircleGeometry(0.352, 48).rotateX(-Math.PI / 2), water('#6cc4e4', 0.7), 0, 0.18, 0), needle, letter('N', -0.71), letter('S', 0.5));
  const earthG = prop('earth', 0, 0);
  const globe = earthBall(0.42), tilt = new THREE.Group(); tilt.position.y = 0.62; tilt.rotation.z = -0.2; tilt.add(globe);
  const loops = new THREE.Group(), glow = new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb400', emissiveIntensity: 0.35, roughness: 0.5 }); loops.position.y = 0.62; loops.rotation.z = -0.2; // the field: from pole to pole, outside
  for (let i = 0; i < 6; i++) { const pts = []; for (let k = 0; k <= 24; k++) { const b = 0.36 + (k / 24) * (Math.PI - 0.72), q = 0.92 * Math.sin(b) ** 2 * 0.72 + 0.0; pts.push(V(Math.sin(b) * (q + 0.3), Math.cos(b) * (q + 0.36), 0)); } const m = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.007, 6), glow); m.rotation.y = (i / 6) * Math.PI * 2; m.castShadow = false; loops.add(m); }
  earthG.add(tilt, loops, lathe([[0.001, 0], [0.24, 0], [0.24, 0.03], [0.05, 0.07], [0.04, 0.22], [0.001, 0.22]], wood('#8a5a33')));
  let staged = false, jump = false, still = true, swing = 2.4, spin = 0;
  function scene(id) { staged = !!id; for (const k in props) props[k].goal = k === id ? 1 : 0; mag.visible = !id; items.forEach((it) => (it.body.visible = !id)); }
  function calmDown() { scene(null); jump = false; }
  const p = new THREE.Vector3(), q = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -LIFT);
  let done = false, talkAt = -9, now = 0, aim = null, wait = 0; const tag = new THREE.Vector3();
  const pole = (i, out) => out.set(mag.position.x + (i ? 0.185 : -0.185), LIFT, mag.position.z);
  const tell = (text, force) => { if (force || now - talkAt > 2.2) { talkAt = now; say(text); return true; } };

  // only the thing the magnet is closest to wears its name, so the table stays clear
  const TAGS = { clip: 'Steel clip', nut: 'Steel nut', bolt: 'Steel bolt', spoon: 'Steel spoon', crayon: 'Wax crayon', leaf: 'Leaf', block: 'Wooden block', rubberBall: 'Rubber ball', foil: 'Aluminum foil' };
  const near = () => { if (staged) return null; if (aim) return aim; let best = null, d = 9; for (const i of items) if (i.slot < 0 && !i.hop) { const k = i.body.position.distanceTo(mag.position); if (k < d) { d = k; best = i; } } return best; };
  // the button takes the magnet to the next thing nobody has tried
  function seek() {
    const it = items.filter((i) => i.slot < 0 && !i.met).sort((a, b) => a.body.position.distanceTo(mag.position) - b.body.position.distanceTo(mag.position))[0];
    if (!it) { tell(items.some((i) => i.slot < 0 && i.steel) ? 'Look for more steel!' : 'We tried them all! Press Start over.', true); return; }
    aim = it; wait = 0; sound.pop(); goal.set(THREE.MathUtils.clamp(it.body.position.x + (it.body.position.x > mag.position.x ? -0.185 : 0.185), -X, X), LIFT, THREE.MathUtils.clamp(it.body.position.z + 0.12, Z0, Z1));
  }
  function mixUp() {
    aim = null; items.forEach((i) => (i.met = false)); const spots = items.map((i) => i.at).sort(() => Math.random() - 0.5);
    goal.copy(rest); done = false; sound.pop(0.8);
    items.forEach((it, i) => { it.slot = -1; it.told = 0; it.v.set(0, 0, 0); it.hop = { t: -i * 0.05, from: it.body.position.clone(), to: new THREE.Vector3(spots[i][0], TOP + 0.012 + it.half, spots[i][1]) }; });
  }
  const steer = (ray) => { aim = null; if (ray.ray.intersectPlane(plane, p)) { p.sub(root.position); goal.set(THREE.MathUtils.clamp(p.x, -X, X), LIFT, THREE.MathUtils.clamp(p.z - 0.18, Z0, Z1)); } };

  return {
    root, name: 'Magnets', color: '#35c2ae', hello: 'A big magnet! What will stick to it? Press Move!',
    ask: ['What do you think will stick next?', 'What is the same about the things that stick?', 'The foil is shiny too. Does it stick?'],
    home: 'Take a fridge magnet for a walk. What does it stick to? Never let children play with small strong magnets: swallowing them is very dangerous.',
    science: 'A magnet attracts iron, nickel, cobalt and most steel, because tiny magnetic regions inside those metals line up with the magnet. Aluminum, copper, wood, rubber and wax are not noticeably pulled, and some stainless steel spoons are not either. The pull grows quickly as things get closer, so a clip can jump the last bit. Every magnet has a north and a south pole. Lodestone is a natural magnet, a piece of the iron mineral magnetite. William Gilbert explained in 1600 that the Earth itself behaves like a giant magnet, which is why a compass works.',
    names: [['Magnet', () => (staged ? null : tag.set(mag.position.x, LIFT, mag.position.z + 0.48))], ...items.map((it) => [TAGS[it.id], () => (it !== near() ? null : tag.copy(it.body.position).setY(TOP + 0.02).setZ(it.body.position.z + 0.24))])],
    next: () => (aim || staged ? null : items.every((i) => i.met || i.slot >= 0) ? 'mix' : 'seek'),
    story: [
      { say: 'Long, long ago, people found a very strange, dark stone.', do() { mixUp(); scene('stone'); jump = false; }, hold: 2, see: { at: [0, 1.0, 0.05], w: 2.3, h: 1.1, pitch: 0.55 } },
      { say: 'Little bits of iron jumped right onto it! The stone was a magnet, made by nature.', do() { jump = true; sound.clink(); }, hold: 3 },
      { say: 'We call it lodestone. For a long time, nobody knew why it could pull like that.', hold: 2 },
      { say: 'In China, about a thousand years ago, people rubbed a needle on lodestone. Now the needle was a magnet too!', do() { scene('compass'); swing = 2.5; spin = 0; still = true; }, hold: 2.5, see: { at: [0, 0.95, 0.05], w: 1.9, h: 1.25, pitch: 0.95 } },
      { say: 'A needle like that can float on water. Slowly it turns, all by itself, and points north and south!', do() { still = false; }, hold: 5 },
      { say: 'That is a compass. Sailors used it to find the way home, even when clouds hid the stars.', hold: 2 },
      { say: 'But why does the needle turn? Because our whole Earth is a giant magnet!', do() { scene('earth'); sound.chime(); }, hold: 3, see: { at: [0, 1.35, 0], w: 2.4, h: 1.5, pitch: 0.2 } },
      { say: 'A doctor named William Gilbert wrote that in a book, more than four hundred years ago.', hold: 2 },
      { say: 'And here is our magnet. It pulls on iron and steel, just like that old dark stone. Watch!', do() { calmDown(); const b = items.find((i) => i.id === 'bolt'); items.forEach((i) => (i.met = i !== b)); seek(); items.forEach((i) => (i.met = false)); }, hold: 3, see: null },
    ],
    show: () => [mag.position, new THREE.Vector3(-0.75, LIFT, -0.3)],
    view: { at: [0, 0.85, 0.05], w: 3.2, h: 1.9, pitch: 0.95 },
    icon: '<path d="M7 5v15a13 13 0 0 0 26 0V5h-8v15a5 5 0 0 1-10 0V5z" fill="#e0323c"/><path d="M7 5h8v7H7zM25 5h8v7h-8z" fill="#e8edf1"/>',
    facts: ['A magnet pulls on iron. Steel is made mostly of iron, so steel sticks too!', 'Not everything shiny sticks. Foil is made of another metal, called aluminum.', 'A magnet can pull before it even touches. Go slowly, and watch!'],
    actions: [
      { id: 'seek', label: 'Move', icon: '<path d="M7 5v15a13 13 0 0 0 26 0V5h-8v15a5 5 0 0 1-10 0V5z" fill="#e0323c"/><path d="M7 5h8v7H7zM25 5h8v7h-8z" fill="#e8edf1"/>', run: seek },
      { id: 'mix', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run: mixUp },
    ],
    down: steer, move: steer, items, mag,
    leave() { goal.copy(rest); aim = null; calmDown(); items.forEach((i) => (i.met = false)); },
    update(dt, t) {
      now = t;
      if (staged && !document.body.classList.contains('telling')) calmDown();
      for (const k in props) { const o = props[k]; o.k += (o.goal - o.k) * (1 - Math.exp(-6 * dt)); o.g.visible = o.k > 0.02; o.g.scale.setScalar(Math.max(0.001, o.k)); }
      if (props.stone.g.visible) for (const [i, o] of nails.entries()) { o.k = THREE.MathUtils.clamp(o.k + (jump ? dt * 3.2 : -9) * (jump && o.k === 0 && Math.random() > dt * (3 + i) ? 0 : 1), 0, 1); const k = o.k * o.k; o.n.position.lerpVectors(o.away, o.stuck, k); o.n.position.y += Math.sin(k * Math.PI) * 0.06; o.n.quaternion.slerpQuaternions(o.lie, o.out, k); }
      if (props.compass.g.visible) { if (!still) { spin += (-Math.sin(swing) * 1.5 - spin * 0.75) * dt; swing += spin * dt; } needle.rotation.y = swing; needle.position.y = 0.185 + Math.sin(t * 2) * 0.002; }
      globe.rotation.y = t * 0.25; if (staged) return;
      if (aim && (aim.slot >= 0 || (wait += dt) > 1.6)) { aim.met = true; if (!aim.steel) aim.told = 1; aim = null; }
      mag.position.lerp(goal, 1 - Math.exp(-14 * dt));
      for (const it of items) {
        const b = it.body, floor = TOP + 0.012 + it.half;
        if (it.hop) {
          const h = it.hop; h.t += dt / 0.6; const k = THREE.MathUtils.clamp(h.t, 0, 1);
          b.position.lerpVectors(h.from, h.to, k); b.position.y += Math.sin(k * Math.PI) * 0.45;
          if (k === 1) it.hop = null;
          continue;
        }
        if (it.slot >= 0) {
          const [side, a] = SLOTS[it.slot], ang = side ? a : -a, dx = Math.sin(ang), dz = -Math.cos(ang);
          pole(side, p); p.x += dx * (it.long + 0.05); p.z += dz * (it.long + 0.01);
          b.position.lerp(p, 1 - Math.exp(-26 * dt));
          // turn the short way round so the long side points away from the pole
          const d = Math.atan2(-dz, dx) - b.rotation.y; b.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 14);
          continue;
        }
        const near = pole(0, p).distanceToSquared(b.position) < pole(1, q).distanceToSquared(b.position) ? p : q;
        const d = near.distanceTo(b.position);
        if (it.steel) {
          const pull = 0.55 / (d * d + 0.02);
          if (pull > 2.4) it.v.addScaledVector(near.clone().sub(b.position).divideScalar(d), Math.min(pull, 30) * dt); // strong enough to beat the rubbing of the table
          else it.v.multiplyScalar(Math.exp(-9 * dt));
          it.v.multiplyScalar(Math.exp(-2.5 * dt));
          b.position.addScaledVector(it.v, dt); b.position.y = Math.max(floor, b.position.y - (pull > 2.4 ? 0 : dt));
          if (d < it.long + 0.1) {
            const used = items.map((o) => o.slot), side = near === q ? 1 : 0;
            const free = SLOTS.map((s, i) => i).filter((i) => !used.includes(i));
            it.slot = free.find((i) => SLOTS[i][0] === side) ?? free[0];
            it.v.set(0, 0, 0); sound.clink(0.8 + Math.random() * 0.4);
            if (!done && items.every((o) => !o.steel || o.slot >= 0)) { done = true; sound.chime(); tell('All the steel things stick! What is left?', true); }
            else tell(`The ${it.name} sticks!`);
          }
        } else if (d < 0.24 && !it.told && tell(it.id === 'foil' ? 'The aluminum foil does not stick. It is metal, but not iron or steel.' : `The ${it.name} does not stick.`)) { it.told = 1; it.met = true; }
      }
    },
  };
}
