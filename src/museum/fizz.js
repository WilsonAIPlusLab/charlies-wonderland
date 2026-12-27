import * as THREE from 'three';
import { box, bumps, card, glass, matte, mesh, narrator, print, rock, surface, table, touchBox, water } from './things.js';

// Baking soda and vinegar. Neither does anything alone. Together they turn into gas and make foam, using each other up,
// so the amount of foam depends on both: when one runs out the fizzing stops, and adding more of it starts it again.
// The foam is white, as it really is; only red food coloring makes it look like lava.
const TOP = 0.6, HIGH = 1.02, RIM = 0.26, TAU = Math.PI * 2, N = 1100, S = THREE.MathUtils.smoothstep, V = (x, y, z) => new THREE.Vector3(x, y, z);
const slope = (k) => [RIM + 0.03 + 0.86 * k ** 1.45, TOP + HIGH * (1 - k)]; // from the rim (0) to the foot (1)
const lathe = (pts, mat, x, y, z, n = 56) => mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n), mat, x, y, z);

const TONGUES = [1.75, 0.75, 2.85, 0.05, 3.9, 5.2]; // it runs down in streams, most of them on the side we see

export function createFizz({ sound, say, spray }) {
  const root = new THREE.Group(), talk = narrator(say), c = new THREE.Color(); root.add(table(3.7, 2.3, TOP, 0.1));

  /* the mountain: ridges and gullies, gray rock above and green below */
  const prof = [[0.001, TOP + 0.66], [0.14, TOP + 0.68], [0.2, TOP + 0.85], [RIM - 0.02, TOP + HIGH - 0.02], [RIM + 0.03, TOP + HIGH]]; for (let i = 1; i <= 44; i++) prof.push(slope(i / 44));
  const hill = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 200), hp = hill.attributes.position, cols = [], shades = ['#6d9c4b', '#86795f', '#7b6557', '#5d4c46', '#4a3d3c'].map((s) => new THREE.Color(s));
  const swell = (a, q) => { const x = Math.cos(a), z = Math.sin(a), out = S(q, RIM, 0.55); return 1 + out * (0.11 * bumps(x * 2.2, z * 2.2, q * 2, 2) - 0.07 * Math.abs(bumps(x * 6, z * 6, q * 1.4, 2))) + 0.03 * bumps(x * 9 * q + 3, z * 9 * q, q * 9, 3); };
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i), q = Math.hypot(x, z), a = Math.atan2(z, x), k = swell(a, q), up = (y - TOP) / HIGH, r = q > 0.01 ? bumps(x * 4, y * 5, z * 4, 3) : 0;
    hp.setXYZ(i, x * k, y + 0.05 * r * S(q, 0.2, 0.4), z * k);
    const h = Math.min(3.999, Math.max(0, (up + r * 0.22) * 4.1)), j = Math.floor(h); c.lerpColors(shades[j], shades[j + 1], h - j); if (q < RIM) c.multiplyScalar(0.62); cols.push(c.r, c.g, c.b);
  }
  hill.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); hill.computeVertexNormals();
  root.add(mesh(hill, surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), 'soil')));
  [[-0.95, 0.72, 0.09], [0.86, 0.86, 0.07], [1.18, -0.1, 0.12], [-1.2, -0.25, 0.1], [0.28, 1.1, 0.05], [-0.42, 1.12, 0.06]].forEach(([x, z, r], i) => { const m = rock(r, ['#7d7268', '#8c8175', '#6c625b'][i % 3], i + 2); m.position.set(x, TOP + r * 0.42, z); m.rotation.y = i * 2; root.add(m); });
  const white = matte('#ffffff', 1, 'soil'), powder = mesh(new THREE.SphereGeometry(0.19, 36, 18, 0, TAU, 0, Math.PI / 2), white, 0, TOP + 0.68, 0);
  const pool = mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), water('#eef6f4', 0.85)); root.add(powder, pool);

  /* baking soda: the box it comes in, a bowl of it and a spoon */
  const packet = new THREE.Group(), front = print(0.44, 0.56, '#ffffff', [['BAKING', 0.3, 0.17, '#e4572e'], ['SODA', 0.5, 0.21, '#e4572e'], ['for cakes', 0.76, 0.1, '#3f6fb5']]); front.position.set(0, 0.32, 0.112);
  packet.add(box(0.48, 0.64, 0.22, '#f2a33a', 0, 0.32, 0, 0.015), front, box(0.5, 0.035, 0.235, '#e4572e', 0, 0.64, 0, 0.012)); packet.position.set(-1.45, TOP, -0.18); packet.rotation.y = 0.3; root.add(packet);
  root.add(lathe([[0.001, 0], [0.16, 0], [0.17, 0.02], [0.26, 0.08], [0.33, 0.2], [0.335, 0.225], [0.315, 0.225], [0.25, 0.1], [0.16, 0.045], [0.001, 0.04]], matte('#3f8fd8', 0.3), -1.28, TOP, 0.68));
  const heapGeo = new THREE.SphereGeometry(0.29, 48, 20, 0, TAU, 0, Math.PI / 2), hq = heapGeo.attributes.position; for (let i = 0; i < hq.count; i++) hq.setY(i, hq.getY(i) * 0.52 * (1 + 0.16 * bumps(hq.getX(i) * 9, 1, hq.getZ(i) * 9, 3))); heapGeo.computeVertexNormals(); root.add(mesh(heapGeo, white, -1.28, TOP + 0.13, 0.68));
  const spoon = new THREE.Group(), tin = new THREE.MeshStandardMaterial({ color: '#cdd4dc', roughness: 0.22, metalness: 1, side: THREE.DoubleSide, envMapIntensity: 1.4 }), cup = mesh(new THREE.SphereGeometry(0.11, 36, 16, 0, TAU, Math.PI / 2, Math.PI / 2), tin); cup.scale.set(1.2, 0.7, 1);
  const load = mesh(new THREE.SphereGeometry(0.1, 28, 14, 0, TAU, 0, Math.PI / 2), white); load.scale.set(1.15, 0.8, 0.95); const stick = mesh(new THREE.CapsuleGeometry(0.02, 0.4, 6, 16).rotateZ(Math.PI / 2 - 0.12), tin, -0.33, 0.025, 0); stick.scale.z = 1.4; spoon.add(cup, load, stick); root.add(spoon);

  /* vinegar: clear, in a glass bottle with a label */
  const jug = new THREE.Group(), wall = lathe([[0.001, 0], [0.185, 0], [0.2, 0.03], [0.2, 0.36], [0.17, 0.45], [0.075, 0.53], [0.07, 0.62], [0.085, 0.63], [0.085, 0.655], [0.06, 0.655]], glass('#eaf8f4', 0.28), 0, 0, 0), inside = lathe([[0.001, 0.02], [0.178, 0.02], [0.185, 0.05], [0.185, 0.33], [0.001, 0.33]], water('#f3f1d8', 0.62), 0, 0, 0);
  wall.renderOrder = 3; wall.castShadow = false; const tag = print(0.27, 0.19, '#fffdf4', [['VINEGAR', 0.42, 0.33, '#4f8a3a'], ['sour!', 0.78, 0.2, '#8a7a4a']]); tag.position.set(0, 0.2, 0.207); tag.renderOrder = 4;
  jug.add(inside, wall, tag); root.add(jug);

  /* red food coloring, in a little bottle with a dropper tip */
  const drop = new THREE.Group(), redGlass = water('#d3122a', 0.92); drop.add(lathe([[0.001, 0], [0.085, 0], [0.095, 0.02], [0.095, 0.17], [0.045, 0.23], [0.001, 0.23]], redGlass, 0, 0, 0), lathe([[0.05, 0.22], [0.05, 0.27], [0.03, 0.29], [0.012, 0.38], [0.001, 0.385]], matte('#ffffff', 0.35), 0, 0, 0)); root.add(drop);

  const over = TOP + HIGH + 0.42, REST = { soda: [V(-1.25, TOP + 0.33, 0.68), V(-0.1, over, 0.12)], vinegar: [V(1.42, TOP, 0.4), V(0.42, over - 0.05, 0.12)], red: [V(0.98, TOP, 0.98), V(0.2, over + 0.12, 0.12)] }, TOOL = { soda: spoon, vinegar: jug, red: drop };
  for (const k in TOOL) TOOL[k].position.copy(REST[k][0]);
  const hits = [['soda', touchBox(0.95, 0.85, 1.3, -1.4, TOP + 0.35, 0.35)], ['red', touchBox(0.42, 0.5, 0.5, 0.98, TOP + 0.2, 1.0)], ['vinegar', touchBox(0.6, 0.95, 0.7, 1.45, TOP + 0.35, 0.35)]]; hits.forEach(([, h]) => root.add(h));

  /* a picture of the inside of a real volcano, put up during the story */
  const chart = new THREE.Group(), hot = new THREE.MeshStandardMaterial({ color: '#c22a08', emissive: '#ff5a10', emissiveIntensity: 0.75, roughness: 1, envMapIntensity: 0.1 });
  const paper = card(2.5, 1.7, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.6); sky.addColorStop(0, '#8fd0f2'); sky.addColorStop(1, '#e2f4fb'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    ['#7f6a58', '#6b574a', '#58463d', '#45362f'].forEach((s, i) => { g.fillStyle = s; g.fillRect(0, h * (0.58 + i * 0.105), w, h); });
    g.fillStyle = '#6fa04c'; g.fillRect(0, h * 0.565, w, h * 0.025);
    [['#8a7563', 1], ['#75604f', 0.72], ['#8a7563', 0.46]].forEach(([s, k]) => { g.fillStyle = s; g.beginPath(); g.moveTo(w * (0.5 - 0.31 * k), h * 0.59); g.quadraticCurveTo(w * (0.5 - 0.1 * k - 0.02), h * 0.44, w * 0.468, h * 0.16); g.lineTo(w * 0.532, h * 0.16); g.quadraticCurveTo(w * (0.5 + 0.1 * k + 0.02), h * 0.44, w * (0.5 + 0.31 * k), h * 0.59); g.fill(); });
  }, 640); paper.material.transparent = false; const pipe = mesh(new THREE.CylinderGeometry(0.055, 0.075, 1, 24).translate(0, 0.5, 0), hot, 0, -0.42, 0.01), room = mesh(new THREE.SphereGeometry(0.34, 40, 24), hot, 0, -0.56, 0); room.scale.set(1.5, 0.62, 0.22); pipe.scale.z = 0.35;
  const gas = Array.from({ length: 16 }, (_, i) => { const m = mesh(new THREE.SphereGeometry(0.018 + (i % 4) * 0.006, 14, 10), matte('#ffe6a0', 0.3)); m.userData.k = i / 16; chart.add(m); return m; });
  chart.add(box(2.62, 1.82, 0.06, '#ffffff', 0, 0, -0.035, 0.03), paper, room, pipe); chart.position.set(0, TOP + 0.98, 1.0); chart.rotation.x = -0.18; chart.visible = false; root.add(chart); let chartGoal = 0, chartNow = 0, push = 0;

  /* foam: every blob is pushed out over the rim and slides down the mountain */
  const foam = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 11, 8), new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.3 }), N), blobs = Array.from({ length: N }, () => ({ on: false })), m4 = new THREE.Matrix4();
  foam.castShadow = foam.receiveShadow = true; foam.frustumCulled = false; root.add(foam); const pale = new THREE.Color('#fffaf2'), lava = new THREE.Color('#ee1f08');
  for (let i = 0; i < N; i++) foam.setColorAt(i, pale);
  let soda = 0, vinegar = 0, red = 0, job = null, next = 0, due = 0, hiss = 0, foamed = 0, quiet = 9, rateNow = 0;
  const queue = [], p = new THREE.Vector3();
  const add = (what) => { if (queue.length < 4) { queue.push(what); sound.pop({ soda: 0.9, vinegar: 1.2, red: 1.5 }[what]); } };
  function empty() { soda = vinegar = red = 0; queue.length = 0; foamed = 0; blobs.forEach((b) => { if (b.on) b.age = Math.max(b.age, b.life - 0.5); }); talk.reset(); }
  return {
    root, name: 'Fizzy volcano', color: '#62bfe8', hello: 'A pretend volcano! Can you make it fizz? First, put in the baking soda!',
    ask: ['What do you think will happen when they mix?', 'What if we only use baking soda?', 'Where does the red color come from?', 'How could we make it fizz again?'],
    home: 'Stand a cup in the sink with a spoon of baking soda in it. Add a drop of food coloring, then pour in a little white vinegar. Keep vinegar away from eyes.',
    science: 'Baking soda (sodium bicarbonate) is a base and vinegar is a weak acid (acetic acid in water). Mixed, they react and make carbon dioxide gas, water and a salt called sodium acetate. The gas makes the foam. When either one is used up, the reaction stops. Food coloring only changes the color. A real volcano works differently: melted rock rises from below, and gas dissolved in it, mostly steam, swells into bubbles that push it out.',
    show: () => [REST[soda > 0.3 ? 'vinegar' : 'soda'][0].clone().add(V(0, 0.1, 0))],
    names: [['Baking soda', V(-1.28, TOP, 1.13)], ['Vinegar', V(1.44, TOP, 0.78)], ['Food coloring', V(0.9, TOP, 1.22)]].map(([n, at]) => [n, () => (chartGoal ? null : at)]),
    next: () => (rateNow > 0.02 || job || queue.length ? null : soda < 0.3 ? 'soda' : 'vinegar'),
    view: { at: [0, 1.3, 0.15], w: 3.8, h: 2.2, pitch: 0.36 },
    facts: ['The white powder is baking soda. Vinegar is a sour liquid. Together they make a gas, and the gas makes bubbles!', 'The gas is called carbon dioxide. The bubbles in soda pop are made of it too!', 'It needs both. When one is used up, the fizz stops.', 'The foam is really white. Red food coloring makes it look like lava.', 'A real volcano is different. It pushes out hot, melted rock!'],
    story: [
      { say: 'This is the story of a mountain with fire inside.', do() { empty(); chartGoal = 1; push = 0; }, hold: 1.5, see: { at: [0, 1.5, 0.6], w: 3.1, h: 2, pitch: 0.2 } },
      { say: 'Deep under the ground, it is so hot that rock melts. Melted rock is called magma.', hold: 3 },
      { say: 'There is gas in the magma. The gas makes bubbles, and they push the magma up, up, up!', do() { push = 1; }, hold: 4 },
      { say: 'And then, whoosh! The volcano erupts! When magma comes out, we call it lava.', do() { push = 2; sound.whoosh(1); }, hold: 3 },
      { say: 'Real lava is much too hot to touch. So let us make a pretend one, with things from the kitchen.', do() { chartGoal = 0; }, see: null, hold: 2 },
      { say: 'This white powder is baking soda. It helps cakes puff up. In it goes!', do() { add('soda'); add('soda'); }, hold: 4, see: { at: [-0.5, 1.3, 0.3], w: 2.8, h: 1.9, pitch: 0.4 } },
      { say: 'Now some red food coloring, so it looks like lava.', do() { add('red'); }, hold: 2.4, see: null },
      { say: 'This is vinegar. It tastes very sour! What will happen when they meet?', do() { add('vinegar'); }, hold: 2.5 },
      { say: 'Fizz! The two change into something new: a gas called carbon dioxide.', do() { add('vinegar'); }, hold: 3, see: { at: [0, 1.5, 0.3], w: 1.9, h: 1.3, pitch: 0.45 } },
      { say: 'The gas blows thousands of bubbles, and they climb out of the mountain. Bubbles push, just like in a real volcano!', do() { add('soda'); add('vinegar'); }, hold: 3, see: null },
    ],
    actions: [
      { id: 'soda', label: 'Baking soda', icon: '<path d="M5 20h30c-1 9-7 14-15 14S6 29 5 20z" fill="#3f8fd8"/><path d="M9 20c2-9 20-9 22 0z" fill="#fff"/>', run: () => add('soda') },
      { id: 'red', label: 'Red color', icon: '<path d="M20 5c6 9 10 13 10 19a10 10 0 0 1-20 0C10 18 14 14 20 5z" fill="#e0263c"/><path d="M15 25c0 3 2 5 4 5" stroke="#fff"/>', run: () => add('red') },
      { id: 'vinegar', label: 'Vinegar', icon: '<path d="M16 4h8v8c5 3 6 6 6 10v13H10V22c0-4 1-7 6-10z" fill="#fff"/><path d="M10 22h20v13H10z" fill="#e9e6b4"/>', run: () => add('vinegar') },
      { id: 'clean', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { empty(); sound.drain(); talk.speak('All clean! Let us do it again.'); } },
    ],
    get state() { return { soda, vinegar, red, foamed, blobs: blobs.filter((b) => b.on).length }; },
    tap(ray) { const h = ray.intersectObjects(hits.map((o) => o[1]))[0]; if (h) add(hits.find((o) => o[1] === h.object)[0]); },
    leave() { chartGoal = 0; },
    update(dt, t, active) {
      talk.tick(dt);
      if (!job && queue.length) job = { what: queue.shift(), t: 0 };
      if (job) {
        job.t += dt; const { what } = job, [a, b] = REST[what], tool = TOOL[what], go = S(job.t, 0, 0.55) - S(job.t, 1.45, 2), tip = S(job.t, 0.6, 0.85) - S(job.t, 1.25, 1.5), pouring = job.t > 0.8 && job.t < 1.3;
        tool.position.lerpVectors(a, b, go); tool.position.y += Math.sin(Math.min(1, go) * Math.PI) * 0.25;
        if (what === 'soda') { tool.rotation.set(tip * 2.4, 0, 0); load.visible = job.t < 0.85 || job.t > 1.9; } else tool.rotation.z = tip * (what === 'red' ? 2.7 : 1.75);
        if (pouring) {
          if (!job.told) { job.told = true; what === 'vinegar' ? sound.pour() : what === 'soda' ? sound.brush() : sound.plop(); }
          if (what === 'soda') soda = Math.min(4, soda + dt * 2); else if (what === 'vinegar') vinegar = Math.min(4, vinegar + dt * 2); else red = Math.min(1, red + dt * 1.6);
          p.copy(tool.position).add(root.position); if (what === 'vinegar') { p.x -= 0.5; p.y -= 0.1; } else if (what === 'red') { p.x -= 0.15; p.y -= 0.32; } else p.y -= 0.05;
          if (what !== 'red' || Math.random() < dt * 14) spray(p, { n: what === 'red' ? 1 : 2, color: { soda: '#ffffff', vinegar: '#e8f2ea', red: '#d3122a' }[what], up: -0.3, out: what === 'red' ? 0.02 : 0.16 });
        }
        if (job.t > 2) { tool.position.copy(a); tool.rotation.set(0, 0, 0); load.visible = true; job = null; }
      }
      const rate = rateNow = soda > 0 && vinegar > 0 ? Math.min(soda / dt, vinegar / dt, 0.12 + 0.75 * Math.min(soda, vinegar)) : 0;
      soda = Math.max(0, soda - rate * dt); vinegar = Math.max(0, vinegar - rate * dt); foamed += rate * dt; quiet = rate > 0 ? 0 : quiet + dt;
      if (rate && active && (hiss += dt) > 0.16) { hiss = 0; sound.fizz(); }
      powder.visible = soda > 0.01; powder.scale.set(0.6 + 0.1 * soda, 0.25 + 0.3 * soda, 0.6 + 0.1 * soda);
      const lvl = Math.min(1, vinegar * 0.28); pool.visible = vinegar > 0.01; pool.position.y = TOP + 0.69 + lvl * 0.24; pool.scale.setScalar(0.15 + lvl * 0.07); pool.material.color.set('#eef6f4').lerp(lava, red);
      due += rate * 420 * dt;
      while (due >= 1) { due--; const k = next++ % N, b = blobs[k]; Object.assign(b, { on: true, age: 0, life: 4.5 + Math.random() * 3.5, a: (Math.random() < 0.8 ? TONGUES[Math.floor(Math.random() * TONGUES.length)] + (Math.random() + Math.random() - 1) * 0.42 : Math.random() * TAU), k: -0.5 - Math.random() * 0.2, v: 0.3 + Math.random() * 0.32, end: 0.35 + Math.random() * 0.75, s: 0.026 + Math.random() ** 3 * 0.075 }); foam.setColorAt(k, c.lerpColors(pale, lava, Math.min(1, red * (0.8 + Math.random() * 0.25))).multiplyScalar(0.93 + Math.random() * 0.07)); foam.instanceColor.needsUpdate = true; }
      let any = false;
      blobs.forEach((b, i) => {
        if (!b.on) { foam.setMatrixAt(i, m4.makeScale(0, 0, 0)); return; }
        any = true; b.age += dt; if (b.age > b.life) b.on = false;
        if (b.k < b.end) b.k += b.v * dt * (b.k < 0 ? 1.5 : 1 - 0.6 * (b.k / b.end));
        let q, y; if (b.k < 0) { q = 0.17 * (1 + b.k); y = TOP + HIGH + 0.05 + b.k * 0.5; if (b.k > -0.25) { q = 0.12 + (b.k + 0.25) * 0.75; y += (b.k + 0.25) * 0.25; } } else { [q, y] = slope(Math.min(1, b.k)); q = q * swell(b.a, q) + Math.max(0, b.k - 1) * 0.8 + 0.015; y = Math.max(TOP, y) + 0.025; }
        const s = b.s * S(b.age, 0, 0.4) * (1 - S(b.age, b.life - 1.2, b.life)) * (1 + 0.08 * Math.sin(t * 6 + i));
        foam.setMatrixAt(i, m4.makeScale(s, s * 0.9, s).setPosition(Math.cos(b.a) * q, y, Math.sin(b.a) * q));
      });
      foam.instanceMatrix.needsUpdate = true; foam.visible = any;
      chartNow += (chartGoal - chartNow) * (1 - Math.exp(-5 * dt)); chart.visible = chartNow > 0.01;
      if (chart.visible) {
        chart.scale.setScalar(Math.max(0.001, chartNow)); const rise = push === 0 ? 0.12 : 1.02; pipe.scale.y += (rise - pipe.scale.y) * (1 - Math.exp(-1.3 * dt)); hot.emissiveIntensity = 0.75 + 0.15 * Math.sin(t * 5);
        gas.forEach((m) => { const k = (m.userData.k + t * (push ? 0.32 : 0.1)) % 1, top = push ? 1 : 0.2; m.position.set(Math.sin(m.userData.k * 40 + t * 2) * (k < 0.25 ? 0.3 - k : 0.035), -0.66 + k * top * 1.24, 0.09); m.visible = true; });
        if (push === 2 && active && Math.random() < dt * 40) { p.copy(chart.position).add(root.position); p.y += 0.6; p.z += 0.05; spray(p, { n: 3, color: ['#ff5a1f', '#ffb02e'][Math.floor(Math.random() * 2)], up: 1.9, out: 0.6 }); }
      }
      if (!active) return;
      if (rate > 0.3) { if (talk.remark('fizz', red > 0.2 ? 'Fizz! It looks like red lava! It is bubbles full of gas.' : 'Fizz! Look at all the bubbles! They are full of gas.')) foamed = Math.max(foamed, 0.01); }
      else if (!job && !queue.length && quiet > 0.8) {
        if (!foamed && soda > 0.3) talk.remark('dry', 'Just baking soda. Nothing happens. Now pour in the vinegar!');
        else if (!foamed && vinegar > 0.3) talk.remark('wet', 'Just vinegar. Nothing happens. Now add baking soda!');
        else if (!foamed && red > 0.2) talk.remark('red', 'Red drops! That is only color. What makes it fizz?');
        else if (foamed && quiet > 2) talk.remark('end' + Math.round(foamed), soda > 0.3 ? 'The fizz stopped. The vinegar is all used up!' : vinegar > 0.3 ? 'The fizz stopped. The baking soda is all used up!' : 'The fizz stopped. They are both used up! Shall we make more?');
      }
    },
  };
}
