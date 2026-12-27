import * as THREE from 'three';
import { box, bumps, glass, matte, mesh, table, things, touchBox, water as wet, wood } from './things.js';

// Sink or float: real buoyancy. `density` is compared with water (1); `half` is half the height.
// Set one is everyday things. Set two changes only the size, because children often expect big things to sink:
// every stone sinks, even the tiny one, and all the wood floats, even the big log.
const DAILY = [
  { id: 'duck', name: 'rubber duck', why: 'It is full of air.', density: 0.3, half: 0.13 },
  { id: 'stone', name: 'stone', why: 'Stone is heavy for its size.', density: 2.6, half: 0.12 },
  { id: 'apple', name: 'apple', why: 'There are tiny pockets of air inside.', density: 0.8, half: 0.135 },
  { id: 'key', name: 'brass key', why: 'Metal is very heavy for its size.', density: 8.5, half: 0.025, lying: 1 },
  { id: 'log', name: 'log', why: 'Wood is light for its size.', density: 0.55, half: 0.115 },
  { id: 'spoon', name: 'steel spoon', why: 'Metal is very heavy for its size.', density: 7.8, half: 0.03, lying: 1 },
];
const SIZES = [['stone', 'tiny stone', 0.45], ['log', 'big log', 1.25], ['stone', 'stone', 0.85], ['log', 'log', 0.8], ['stone', 'big stone', 1.3], ['log', 'tiny log', 0.42]]
  .map(([id, name, size]) => ({ id, name, size, why: id === 'log' ? 'Wood is light for its size, big or little.' : 'Stone is heavy for its size, big or little.', density: id === 'log' ? 0.55 : 2.6, half: (id === 'log' ? 0.115 : 0.12) * size }));
const TOP = 0.8, W = 3, D = 0.9, H = 1.05, LEVEL = TOP + 0.8, FLOOR = TOP + 0.04, TANK_Z = -0.3, TRAY_Z = 0.72;

const telling = () => document.body.classList.contains('telling'), Cap = (s) => s[0].toUpperCase() + s.slice(1);

/* a dugout canoe: one log, hollowed out, with adze marks inside; the kind of boat found at Pesse */
function canoe() {
  const g = new THREE.Group(), L = 0.62, across = 14, along = 48, bark = wood('#8a5a34', 0.8), inner = wood('#c08a52', 0.85), pos = (u, v, k) => {
    const x = (u * 2 - 1) * L, blunt = Math.pow(Math.max(0, 1 - Math.abs(u * 2 - 1) ** 5), 0.5), a = Math.PI * (1 + v), r = 0.135 * blunt * k, rough = 1 + 0.05 * bumps(x * 14, v * 9, k * 5, 2);
    return [x * (k < 1 ? 0.93 : 1), Math.sin(a) * r * 0.95 * rough + (k < 1 ? 0.004 : 0), Math.cos(a) * r * 1.1 * rough];
  };
  const sheet = (k, mat) => { const geo = new THREE.PlaneGeometry(1, 1, along, across), p = geo.attributes.position, u = geo.attributes.uv; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...pos(u.getX(i), u.getY(i), k)); geo.computeVertexNormals(); mat.side = THREE.DoubleSide; return mesh(geo, mat); };
  g.add(sheet(1, bark), sheet(0.8, inner));
  for (const v of [0, 1]) { const rim = new THREE.PlaneGeometry(1, 1, along, 1), p = rim.attributes.position, u = rim.attributes.uv; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...pos(u.getX(i), v, u.getY(i) > 0.5 ? 1 : 0.8)); rim.computeVertexNormals(); g.add(mesh(rim, inner)); }
  // a wooden traveler with a paddle
  const skin = matte('#b9794f', 0.7, 'skin'), hide = matte('#8b5b3a', 0.9, 'cloth'), hair = matte('#2c211d', 0.9, 'fur');
  const body = mesh(new THREE.CapsuleGeometry(0.05, 0.08, 8, 20), hide, 0.02, 0.05, 0), head = mesh(new THREE.SphereGeometry(0.045, 28, 20), skin, 0.02, 0.165, 0), top = mesh(new THREE.SphereGeometry(0.049, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0.013, 0.172, 0); top.rotation.z = 0.35;
  const row = new THREE.Group(); row.position.set(0.09, 0.09, 0.03); row.add(mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.42, 12), inner), mesh(new THREE.SphereGeometry(0.045, 20, 14).scale(0.75, 1.6, 0.2), inner, 0, -0.24, 0)); row.rotation.x = -0.75;
  for (const z of [0.05, -0.045]) { const arm = mesh(new THREE.CapsuleGeometry(0.014, 0.075, 6, 12), skin, 0.06, 0.09 + (z > 0 ? 0 : 0.03), z); arm.rotation.z = 1.1; g.add(arm); }
  g.add(body, head, top, row); g.scale.setScalar(1.25); g.userData.row = row; return g;
}

export function createFloat({ sound, say, spray, setActions }) {
  const root = new THREE.Group();
  root.add(table(3.4, 2.1, TOP, 0.1), box(3.1, 0.06, 0.5, matte('#ff8a3d', 0.7, 'cloth'), 0, TOP + 0.02, TRAY_Z, 0.03));
  const pane = glass('#e2f5ff', 0.13);
  const walls = [[W, H, 0.03, 0, D / 2], [W, H, 0.03, 0, -D / 2], [0.03, H, D, -W / 2, 0], [0.03, H, D, W / 2, 0]];
  for (const [w, h, d, x, z] of walls) { const m = mesh(new THREE.BoxGeometry(w, h, d), pane, x, TOP + h / 2, TANK_Z + z); m.castShadow = false; m.renderOrder = 3; root.add(m); }
  const oak = wood('#d9a566', 0.55), rim = [[W + 0.06, 0.06, 0, -D / 2], [0.06, D, -W / 2, 0], [0.06, D, W / 2, 0]];
  for (const [w, d, x, z] of rim) root.add(box(w, 0.05, d, oak, x, TOP + H, TANK_Z + z, 0.02));
  root.add(box(W, 0.04, D, '#e9f6fb', 0, TOP + 0.02, TANK_Z, 0.01));
  const pebbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), matte('#ffffff', 0.7, 'stone'), 260), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), tone = new THREE.Color(); pebbles.receiveShadow = true;
  for (let i = 0; i < 260; i++) { const s = 0.02 + Math.random() * 0.022; pebbles.setMatrixAt(i, m4.compose(new THREE.Vector3((Math.random() - 0.5) * (W - 0.12), TOP + 0.038, TANK_Z + (Math.random() - 0.5) * (D - 0.12)), q4.setFromEuler(new THREE.Euler(0, Math.random() * 6, 0)), new THREE.Vector3(s * 1.3, s * 0.45, s))); pebbles.setColorAt(i, tone.set(['#d8c9a8', '#c2b190', '#e8dfca', '#a9a08f'][i % 4])); }
  root.add(pebbles); const boat = canoe(); boat.visible = false; boat.position.set(0.35, 3, TANK_Z); root.add(boat); let boatIn = false, wasTold = false, last = null;
  root.add(box(W, H, 0.03, '#f3fbff', 0, TOP + H / 2, TANK_Z - D / 2 - 0.02, 0.01)); // a white back, so the water looks blue in any room

  const seaMat = wet('#3fb2ee', 0.34), topMat = wet('#8fdcff', 0.5); seaMat.depthWrite = topMat.depthWrite = false; topMat.side = THREE.DoubleSide;
  const water = mesh(new THREE.BoxGeometry(W - 0.04, LEVEL - TOP - 0.03, D - 0.04), seaMat, 0, (LEVEL + TOP) / 2, TANK_Z);
  water.castShadow = false; water.renderOrder = 1;
  const sg = new THREE.PlaneGeometry(W - 0.04, D - 0.04, 60, 18).rotateX(-Math.PI / 2), sp = sg.attributes.position;
  const surface = mesh(sg, topMat, 0, LEVEL, TANK_Z);
  surface.castShadow = false; surface.renderOrder = 2;
  root.add(water, surface);

  const rings = [], p = new THREE.Vector3();
  const build = (list) => list.map((spec, i) => {
    const x = (i - 2.5) * 0.49, body = new THREE.Group().add(things[spec.id]()), hit = touchBox(0.46, 0.46, 0.46, 0, 0, 0);
    const home = new THREE.Vector3(x, TOP + 0.06 + spec.half, TRAY_Z);
    body.position.copy(home); body.rotation.y = spec.lying ? 0.35 : -0.35; body.children[0].scale.setScalar(spec.size ?? 1); body.add(hit); root.add(body);
    return { ...spec, body, hit, home, x, where: 'tray', t: 0, v: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), wet: false, told: true };
  });
  const sets = [build(DAILY), build(SIZES)];
  let shown = 0, items = sets[0], quiet = false, asked = null;
  sets[1].forEach((i) => (i.body.visible = false));

  const fly = (it, to, then) => { it.from.copy(it.body.position); it.to.copy(to); it.t = 0; it.where = 'fly'; it.then = then; };
  function drop(it, delay = 0) { if (it.where === 'tray') { last = it; fly(it, p.set(it.x, 2.25, TANK_Z), 'water'); it.t = -delay; it.wet = false; it.v = 0; it.told = false; sound.pop(); } }
  function fetch(it, delay = 0) { if (it.where === 'water') { if (last === it) last = null; fly(it, it.home, 'tray'); it.t = -delay; sound.pop(1.3); } }
  /* guess first, then look. There is no wrong answer and no score. */
  function guess() {
    if (asked) return;
    quiet = true;
    let left = items.filter((i) => i.where === 'tray');
    if (!left.length) { items.forEach((i) => fetch(i)); left = items.filter((i) => i.then === 'tray'); }
    asked = left[Math.floor(Math.random() * left.length)]; asked.guess = null;
    const it = asked; last = it;
    say(`What will the ${it.name} do? Float, or sink?`);
    const pick = (g) => () => { if (asked === it && it.where === 'ask') { it.guess = g; asked = null; quiet = false; it.where = 'water'; it.v = 0; it.t = 0; it.wet = false; it.told = false; setActions(null); } };
    setActions([
      { id: 'float', label: 'Float', icon: '<path d="M4 23q4-4 8 0t8 0 8 0 8 0v13H4z" fill="#49b4ee"/><circle cx="20" cy="15" r="8" fill="#ff8a3d"/>', run: pick('float') },
      { id: 'sink', label: 'Sink', icon: '<path d="M4 9q4-4 8 0t8 0 8 0 8 0v27H4z" fill="#49b4ee"/><circle cx="20" cy="28" r="8" fill="#ff8a3d"/>', run: pick('sink') },
    ]);
  }
  function show(n) { // put everything back on the tray, and set n in front
    last = null; items.forEach((i) => { i.where = 'tray'; i.settle = false; i.told = true; i.body.position.copy(i.home); i.body.rotation.z = 0; i.body.visible = false; });
    items = sets[(shown = n)]; items.forEach((i) => (i.body.visible = true));
  }
  function swap() {
    if (asked) return;
    show(1 - shown); items.forEach((i, k) => { i.body.visible = true; i.body.position.y += 0.5 + k * 0.1; i.settle = true; });
    sound.pop(); say(shown ? 'Big ones and little ones! What will happen?' : 'Look, different things!');
  }

  return {
    root, name: 'Sink or float', color: '#ffb52e', hello: 'A tank of water! Which things float, and which ones sink? Press Guess!',
    ask: ['What do you think will happen?', 'What is it made of?', 'What is the same about the things that float?', 'Which one surprised you?'],
    home: 'Fill the sink. Find five things in the kitchen, guess first, then drop them in.',
    show: () => { const it = asked ?? items.find((i) => i.where === 'tray') ?? items[0]; return [it.body.position]; },
    view: { at: [0, 1.3, 0.2], w: 3.5, h: 2.1, pitch: 0.36 },
    science: 'Water pushes up on anything in it, as hard as the weight of the water that thing moves out of the way (Archimedes worked this out about 2,250 years ago). Something floats if it weighs less than the same amount of water, so what counts is weight for size, called density, not weight alone. An apple is about a quarter air, so it floats. A steel ship floats because its hollow hull, full of air, pushes aside a very large amount of water. The Pesse canoe, the oldest boat found so far, is a hollowed pine log about 10,000 years old. It was found in 1955 during road building in the Netherlands.',
    names: [...sets.flat().map((it) => [Cap(it.name), () => (last === it && it.where !== 'tray' ? p.copy(it.body.position).setY(it.body.position.y + (it.body.position.y > LEVEL - 0.25 ? 0.3 : 0.24)) : null)]), ['Water', () => (telling() ? null : p.set(-1.28, TOP + 0.16, TANK_Z + D / 2))], ['Dugout canoe', () => (boatIn ? p.copy(boat.position).setY(boat.position.y + 0.5) : null)]],
    next: () => (asked || items.some((i) => i.where === 'fly' || (i.where === 'water' && !i.told)) ? null : items.some((i) => i.where === 'tray') ? 'guess' : 'swap'),
    story: [
      { say: 'This is the story of some very, very old boats.', do() { show(0); boatIn = false; }, hold: 1.5 },
      { say: 'Drop a stone in a river, and it sinks. Down it goes!', do() { quiet = true; drop(items[1]); }, hold: 3, see: { at: [-0.5, 1.35, 0], w: 2.2, h: 1.5, pitch: 0.25 } },
      { say: 'But a log floats! Even a great big one.', do() { drop(items[4]); }, hold: 3, see: { at: [0.2, 1.4, 0], w: 2.4, h: 1.6, pitch: 0.25 } },
      { say: 'Water pushes up on everything. Wood is light for its size, so the push holds it up.', hold: 3 },
      { say: 'Long ago, people cut down a tree and scooped out the middle. They had made a boat!', do() { fetch(items[4]); boatIn = true; boat.position.y = 2.9; boat.userData.v = 0; boat.userData.wet = false; }, hold: 3.5, see: { at: [0.35, 1.6, 0], w: 1.9, h: 1.3, pitch: 0.3 } },
      { say: 'Now it was full of air, and lighter than before. It could carry a person over the water!', hold: 3 },
      { say: 'People building a road found a boat like this. It is about ten thousand years old!', hold: 3 },
      { say: 'Today, big ships are made of steel. A steel spoon sinks. So why does a ship float?', do() { drop(items[5]); }, hold: 4, see: null },
      { say: 'Because it is hollow, just like those old boats. All that air inside makes it light for its size!', hold: 3, see: { at: [0.35, 1.5, 0], w: 2.2, h: 1.5, pitch: 0.28 } },
    ],
    facts: ['Water pushes up on things. You can feel it when you float in the pool!', 'It is not about big or little. A big log floats, and a tiny stone sinks.', 'An apple has tiny pockets of air inside. That is why it floats!', 'Stone is heavy for its size, so it sinks. Wood is light for its size, so it floats.'],
    actions: [
      { id: 'guess', label: 'Guess', icon: '<path d="M13 14c0-5 3-8 7.500-8S28 9 28 13c0 5-7 5-7 11" stroke-width="5"/><path d="M21 33h.1" stroke-width="6"/>', run: guess },
      { id: 'in', label: 'All in', icon: '<path d="M20 4v16M13 14l7 7 7-7" stroke-width="4"/><path d="M4 27q4-4 8 0t8 0 8 0 8 0v9H4z" fill="#49b4ee"/>', run() { quiet = true; items.filter((i) => i.where === 'tray').forEach((it, i) => drop(it, i * 0.22)); say('Splash! What do you see?'); } },
      { id: 'out', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { items.filter((i) => i.where === 'water').forEach((it, i) => fetch(it, i * 0.12)); } },
      { id: 'swap', label: 'New things', icon: '<circle cx="12" cy="26" r="8" fill="#9aa1ad"/><rect x="21" y="16" width="15" height="18" rx="4" fill="#b07a45"/><path d="M8 12c4-7 14-9 21-4M29 3v6h-6" stroke-width="3"/>', run: swap },
    ],
    leave() { boatIn = false; last = null; if (asked) { asked.where = 'tray'; asked.body.position.copy(asked.home); asked = null; } },
    tap(ray) {
      if (asked) return;
      const h = ray.intersectObjects(items.map((i) => i.hit))[0];
      if (!h) return;
      const it = items.find((i) => i.hit === h.object);
      quiet = false;
      it.where === 'tray' ? drop(it) : fetch(it);
    },
    get items() { return items; },
    update(dt, t) {
      const tell = telling(); if (wasTold && !tell) { boatIn = false; quiet = false; items.forEach((i) => fetch(i)); } wasTold = tell;
      if (boatIn || boat.visible) {
        const u = boat.userData; boat.visible = true;
        if (!boatIn) { boat.position.y += dt * 3; if (boat.position.y > 3) boat.visible = false; }
        else { const goal = LEVEL + 0.045, d = goal - boat.position.y; u.v = (u.v ?? 0) + (d > 0 ? d * 60 : -5) * dt; if (d > 0) u.v *= Math.exp(-5 * dt); boat.position.y += u.v * dt; if (d > 0 && !u.wet) { u.wet = true; sound.plop(0.8); rings.push({ x: boat.position.x, t: 0 }); } u.row.rotation.z = Math.sin(t * 2.2) * 0.3; boat.rotation.z = Math.sin(t * 1.4) * 0.035; boat.rotation.y = 0.12; }
      }
      for (const it of items) {
        const b = it.body;
        if (it === asked && it.where === 'tray') { it.where = 'ask'; it.t = 0; }
        if (it.where === 'ask') { p.set(it.x * 0.6, 2.12 + Math.sin(t * 2) * 0.03, TANK_Z + 0.1); b.position.lerp(p, 1 - Math.exp(-5 * dt)); continue; }
        if (it.settle) { b.position.lerp(it.home, 1 - Math.exp(-9 * dt)); if (b.position.distanceTo(it.home) < 0.004) { b.position.copy(it.home); it.settle = false; } }
        if (it.where === 'fly') {
          it.t += dt / 0.75;
          const k = THREE.MathUtils.clamp(it.t, 0, 1), s = k * k * (3 - 2 * k), q = 1 - s, up = 2.5;
          b.position.lerpVectors(it.from, it.to, 3 * s * s - 2 * s * s * s);
          b.position.y = q ** 3 * it.from.y + 3 * q * s * up + s ** 3 * it.to.y;
          b.rotation.z *= 1 - Math.min(1, dt * 6);
          if (k === 1) { it.where = it.then; it.t = 0; if (it.where === 'tray') sound.thud(); }
        } else if (it.where === 'water') {
          // weight pulls down; the water pushes up as hard as the part under water is big
          const n = 4;
          for (let i = 0; i < n; i++) {
            const under = THREE.MathUtils.clamp((LEVEL - b.position.y + it.half) / (2 * it.half), 0, 1), h = dt / n;
            it.v += (-9.8 + (9.8 * under) / it.density) * h;
            it.v *= Math.exp(-(it.density > 1 ? 4.5 : 3) * under * h);
            b.position.y += it.v * h;
          }
          if (!it.wet && b.position.y - it.half < LEVEL) {
            it.wet = true; sound.plop(it.density > 1 ? 0.8 : 1.2);
            rings.push({ x: b.position.x, t: 0 }); if (rings.length > 6) rings.shift();
            spray(p.set(b.position.x, LEVEL, TANK_Z).add(root.position), { n: 14, color: '#9be0ff', up: 2.2, out: 0.7 });
          }
          if (b.position.y < FLOOR + it.half) { if (it.v < -0.25) it.lying ? sound.clink(0.8) : sound.thud(); b.position.y = FLOOR + it.half; it.v = 0; }
          it.t += dt;
          const swing = it.density < 1 ? Math.sin(t * 1.7 + it.x * 4) * 0.07 + it.v * 0.15 : THREE.MathUtils.clamp(it.v * 0.35, -0.5, 0.5) * Math.sin(it.t * 7);
          b.rotation.z += (swing - b.rotation.z) * Math.min(1, dt * 8);
          if (!it.told && it.t > 1.5) { it.told = true; const does = it.density < 1 ? 'float' : 'sink';
            if (it.guess) { say(it.guess === does ? `You guessed ${does}. Yes, it ${does}s! ${it.why}` : `You guessed ${it.guess}. Look, it ${does}s! ${it.why}`); it.guess = null; }
            else if (!quiet) say(`The ${it.name} ${does}s! ${it.why}`); }
        }
      }
      for (const r of rings) r.t += dt;
      while (rings.length && rings[0].t > 3) rings.shift();
      for (let i = 0; i < sp.count; i++) {
        const x = sp.getX(i), z = sp.getZ(i);
        let y = Math.sin(x * 5 + t * 1.6) * 0.005 + Math.sin(z * 9 - t * 1.3 + x * 2) * 0.004;
        for (const r of rings) { const d = Math.hypot(x - r.x, z); y += Math.sin(d * 16 - r.t * 10) * 0.045 * Math.exp(-r.t * 1.6 - ((d - r.t * 0.7) ** 2) * 6); }
        sp.setY(i, y);
      }
      sp.needsUpdate = true; sg.computeVertexNormals();
    },
  };
}
