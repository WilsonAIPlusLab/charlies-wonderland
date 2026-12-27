import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, bumps, matte, mesh, narrator, rock, surface, table, touchBox, water } from './things.js';

// Where rain comes from. There are exactly N drops of water here and none is ever made or lost: each one is in the sea,
// going up as vapor (really invisible, drawn here as white dots), in the cloud, falling, or running down the hill. The sun lifts them; a full (or cooled) cloud lets go.
const TOP = 0.6, N = 90, S = THREE.MathUtils.smoothstep, SEA_X = -0.95, HILL_X = 0.95, CLOUD = new THREE.Vector3(0.72, TOP + 1.85, -0.1), FULL = 42;
const hill = (x, z) => { const d = Math.hypot((x - HILL_X) / 0.95, (z + 0.12) / 0.85); return 0.07 + 0.85 * Math.exp(-d * d * 3.2); };

export function createRain({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.8, 1.9, TOP, 0));
  /* land that slopes from the hill to a hollow holding the sea */
  const lg = new THREE.PlaneGeometry(3.6, 1.7, 110, 50).rotateX(-Math.PI / 2), lp = lg.attributes.position, cols = [], c = new THREE.Color(), bay = (x, z) => Math.hypot((x - SEA_X) / 0.92, z / 0.98);
  const land = (x, z) => TOP + 0.13 + hill(x, z) * (1 + 0.1 * bumps(x * 3, 4, z * 3, 3)) + 0.012 * bumps(x * 6, 1, z * 6, 2) - 0.07 * (1 - S(bay(x, z), 0, 0.9)) + 0.12 * S(bay(x, z), 0.75, 1.05) - 0.045 * Math.exp(-(((z - path(x)) / 0.07) ** 2)) * S(x, -0.3, 0.1) * S(1.0 - x, 0, 0.2);
  const path = (x) => 0.12 + 0.16 * Math.sin(x * 4.2);
  for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), z = lp.getZ(i), y = land(x, z); lp.setY(i, y); c.set('#f0d59a').lerp(new THREE.Color('#79c463'), S(bay(x, z), 0.98, 1.14)).lerp(new THREE.Color('#4f9e48'), 0.35 + 0.35 * bumps(x * 5, 7, z * 5, 3) * S(bay(x, z), 1, 1.2)).lerp(new THREE.Color('#9b8672'), S(y + 0.05 * bumps(x * 7, 2, z * 7, 2), TOP + 0.72, TOP + 0.9)); cols.push(c.r, c.g, c.b); }
  lg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); lg.computeVertexNormals(); root.add(mesh(lg, surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), 'soil')), box(3.6, 0.12, 1.7, '#e8cf9c', 0, TOP + 0.04, 0, 0.01));
  const cut = []; const wall = (x1, z1, x2, z2) => { for (let i = 0; i < 60; i++) { const [a, b, e, f] = [i / 60, i / 60, (i + 1) / 60, (i + 1) / 60], xa = x1 + (x2 - x1) * a, za = z1 + (z2 - z1) * b, xb = x1 + (x2 - x1) * e, zb = z1 + (z2 - z1) * f; cut.push(xa, TOP, za, xb, TOP, zb, xb, land(xb, zb), zb, xa, TOP, za, xb, land(xb, zb), zb, xa, land(xa, za), za); } };
  wall(-1.8, 0.85, 1.8, 0.85); wall(1.8, 0.85, 1.8, -0.85); wall(-1.8, -0.85, -1.8, 0.85); // the earth, seen where the land is cut off
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cut, 3)); cg.computeVertexNormals(); root.add(mesh(cg, matte('#b98a58', 0.95, 'soil')));
  const sg = new THREE.RingGeometry(0.001, 1, 64, 14).rotateX(-Math.PI / 2), sp = sg.attributes.position, seaMat = water('#0c62b8', 0.9), sea = mesh(sg, seaMat, SEA_X, 0, 0); sea.castShadow = false; root.add(sea);
  /* the stream bed fills when it rains */
  const bank = [], NB = 60; for (let i = 0; i <= NB; i++) { const x = 0.82 - (i / NB) * 1.06, w = 0.035 + 0.045 * (i / NB); for (const s of [-1, 1]) bank.push(x, land(x, path(x)) + 0.02, path(x) + s * w); }
  const bg = new THREE.BufferGeometry(), bi = []; for (let i = 0; i < NB; i++) { const a = i * 2; bi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } bg.setAttribute('position', new THREE.Float32BufferAttribute(bank, 3)); bg.setIndex(bi); bg.computeVertexNormals(); const streamMat = water('#4aa9ea', 0); streamMat.side = THREE.DoubleSide; const stream = mesh(bg, streamMat); stream.castShadow = false; root.add(stream);
  /* fir trees and stones */
  const fir = matte('#3f8a45', 0.9, 'leaf'), bark = matte('#7a5637', 0.9, 'wood');
  for (const [x, z, h] of [[1.55, -0.55, 0.42], [0.3, -0.62, 0.36], [1.68, -0.25, 0.32], [0.52, -0.7, 0.28], [1.32, -0.72, 0.34]]) { const y = land(x, z), cones = [0, 1, 2, 3].map((i) => { const g = new THREE.ConeGeometry(h * (0.3 - i * 0.055), h * 0.42, 18, 3), q = g.attributes.position; for (let j = 0; j < q.count; j++) { const k = 1 + 0.16 * Math.sin(Math.atan2(q.getZ(j), q.getX(j)) * 7 + i); q.setX(j, q.getX(j) * k); q.setZ(j, q.getZ(j) * k); } return g.translate(0, h * (0.36 + i * 0.19), 0); }), g = mergeGeometries(cones); g.computeVertexNormals(); root.add(mesh(g, fir, x, y, z), mesh(new THREE.CylinderGeometry(h * 0.045, h * 0.06, h * 0.3, 10), bark, x, y + h * 0.12, z)); }
  [[-0.02, 0.42, 0.05], [0.12, -0.18, 0.04], [0.62, 0.32, 0.045], [-1.68, 0.72, 0.06], [-1.6, -0.72, 0.05]].forEach(([x, z, r], i) => { const m = rock(r, '#8f8b86', i + 2); m.position.set(x, land(x, z) + r * 0.3, z); root.add(m); });
  /* sun, cloud, flowers */
  const sun = new THREE.Group(), glow = new THREE.MeshStandardMaterial({ color: '#ffc91f', emissive: '#ffb300', emissiveIntensity: 0, roughness: 0.6 }), rays = new THREE.Group(); sun.position.set(-1.38, TOP + 1.95, -0.35); sun.add(mesh(new THREE.SphereGeometry(0.25, 36, 24), glow), rays);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r = mesh(new THREE.ConeGeometry(0.045, 0.15, 14), glow, Math.cos(a) * 0.37, Math.sin(a) * 0.37, 0); r.rotation.z = a - Math.PI / 2; r.scale.z = 0.5; rays.add(r); } root.add(sun);
  const fluff = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#cfdcf0', emissiveIntensity: 0.28 }), cloud = new THREE.Group(); cloud.position.copy(CLOUD); root.add(cloud);
  const PUFF = [[0, 0.02, 0, 0.27], [-0.3, -0.03, 0.03, 0.21], [0.31, -0.02, 0, 0.22], [-0.14, 0.17, -0.04, 0.2], [0.16, 0.19, 0.02, 0.19], [-0.53, -0.09, 0, 0.13], [0.54, -0.08, 0.02, 0.14]], pg = new THREE.SphereGeometry(1, 26, 18), puffs = [];
  { const q = pg.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 + 0.06 * bumps(q.getX(i) * 2.4, q.getY(i) * 2.4, q.getZ(i) * 2.4, 3); q.setXYZ(i, q.getX(i) * k, q.getY(i) * k, q.getZ(i) * k); } pg.computeVertexNormals(); }
  for (const [x, y, z, r] of PUFF) { puffs.push([x, y, z, r]); for (let i = 0; i < 11; i++) { const a = i * 2.4, u = (i + 0.5) / 11, h = Math.sqrt(1 - u * u); puffs.push([x + Math.cos(a) * h * r * 0.6, y + u * r * 0.62, z + Math.sin(a) * h * r * 0.6, r * (0.5 + 0.14 * Math.abs(Math.sin(i * 5 + x * 9)))]); } } // heaped on top, flat underneath
  const heap = new THREE.InstancedMesh(pg, fluff, puffs.length); { const m = new THREE.Matrix4(); puffs.forEach(([x, y, z, r], i) => heap.setMatrixAt(i, m.makeScale(r, r * 0.92, r).setPosition(x, Math.max(y, -0.14 + r * 0.5), z))); } heap.castShadow = true; heap.frustumCulled = false; cloud.add(heap);
  const stalk = matte('#4f9a35', 0.8, 'leaf'), heart = matte('#ffd24a', 0.8);
  const flowers = [[0.5, 0.52, '#ff6fa8'], [0.95, 0.6, '#ffb31f'], [1.42, 0.5, '#a97bf0'], [1.6, 0.05, '#ff6fa8'], [0.36, -0.42, '#ffb31f'], [1.25, 0.66, '#ff7a3d']].map(([x, z, k]) => {
    const g = new THREE.Group(), head = new THREE.Group(); g.position.set(x, land(x, z) - 0.01, z); head.position.y = 0.2; head.rotation.x = 0.55;
    const petals = mergeGeometries(Array.from({ length: 8 }, (_, i) => new THREE.SphereGeometry(0.036, 14, 10).scale(1.15, 0.6, 0.3).rotateY(-0.35).translate(0.056, 0, 0.004).rotateZ(i * 0.785))), leaf = mergeGeometries([-1, 1].map((s) => new THREE.SphereGeometry(0.045, 12, 8).scale(1, 0.18, 0.4).rotateZ(s * 0.6).translate(s * 0.04, 0.075, 0)));
    g.add(mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.2, 8), stalk, 0, 0.1, 0), mesh(leaf, stalk), head); const mid = mesh(new THREE.SphereGeometry(0.03, 14, 10), heart, 0, 0, 0.008); mid.scale.z = 0.6; head.add(mesh(petals, matte(k, 0.6)), mid); root.add(g); return g;
  });
  const drops = Array.from({ length: N }, (_, i) => ({ at: 'sea', p: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), t: 0, i }));
  const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshPhysicalMaterial({ roughness: 0.15, clearcoat: 1 }), N), m4 = new THREE.Matrix4(), wet = new THREE.Color('#2f8fe8'), air = new THREE.Color('#ffffff'); inst.frustumCulled = false; inst.castShadow = true; root.add(inst); for (let i = 0; i < N; i++) inst.setColorAt(i, wet);
  const count = (at) => drops.reduce((n, d) => n + (d.at === at), 0);
  let shining = false, heat = 0, due = 0, pouring = false, leak = 0, grown = 0, rains = 0, tale = false, patter = 0, level = 1, big = 0, grey = 0;
  const hits = [touchBox(0.95, 0.95, 0.5, -1.38, TOP + 1.95, -0.3), touchBox(1.5, 0.75, 0.8, CLOUD.x, CLOUD.y, 0)]; root.add(...hits);
  function shine() { tale = false; shining = !shining; sound.pop(shining ? 1.4 : 0.8); talk.hurry(); talk.speak(shining ? 'The sun warms the water. Watch what goes up!' : 'The sun is resting. The water stays down.'); }
  function pour() { pouring = true; sound.whoosh(0.5); }
  function cool() { tale = false; if (count('cloud') < 4) { talk.hurry(); talk.speak('No water in the cloud yet. Can the sun help?'); sound.pop(0.7); return; } pour(); talk.hurry(); talk.speak('Brrr, cold air! The tiny drops join up. Here comes the rain!'); }
  function reset() { drops.forEach((d) => { d.at = 'sea'; d.t = 0; }); shining = pouring = false; due = leak = grown = rains = 0; tale = false; talk.reset(); }
  return {
    root, name: 'Make it rain', color: '#8fd0f5', rugColor: '#6fbdf2', hello: 'This is the sea, and there is a hill. Where does rain come from? Press Sun!',
    ask: ['Where do you think the water is going?', 'What is happening to the cloud?', 'Where does the rain go after it lands?'],
    home: 'On a sunny day, draw around a puddle with chalk. Come back after lunch. Where did the water go?',
    science: 'Sunlight warms the sea, and water at the surface evaporates: it becomes water vapor, an invisible gas. (Our white dots only show where it goes.) The salt stays behind. Higher up the air is colder, and the vapor condenses on tiny specks of dust and salt into the very small droplets we see as a cloud. When droplets join and grow heavy enough, they fall as rain. The rain soaks into the ground, is taken up by plants, or runs in rivers back to the sea, so the same water goes round again and again.',
    names: [['Sun', [-1.38, TOP + 1.44, -0.1]], ['Sea', [-0.95, TOP + 0.08, 0.9]], ['Cloud', () => (big > 0.15 ? new THREE.Vector3(CLOUD.x + 0.3 + 0.6 * Math.sqrt(big), CLOUD.y + 0.05, 0) : null)], ['Water vapor', () => (count('up') > 7 ? new THREE.Vector3(-0.72, TOP + 1.02, 0.2) : null)], ['Stream', () => (count('run') > 7 ? new THREE.Vector3(0.25, TOP + 0.1, 0.9) : null)]],
    next: () => (pouring || count('fall') + count('run') > 6 ? null : count('cloud') > 16 ? 'cool' : shining ? null : 'sun'),
    show: () => [shining || count('cloud') > 8 ? CLOUD : sun.position],
    view: { at: [0, 1.62, 0], w: 3.8, h: 2.6, pitch: 0.3 },
    facts: ['The sun warms the sea, and some water goes up into the air. It is called water vapor. Real vapor cannot be seen!', 'High up it is cold. The vapor turns back into tiny drops of water. Lots and lots of them make a cloud!', 'When the drops join up and get heavy, they fall as rain.', 'The rain runs down the hill, back to the sea. It is the same water, going round and round!'],
    story: [
      { say: 'This is the story of a little drop of water. Its home is the big, salty sea.', do() { reset(); tale = true; }, hold: 1.5, see: { at: [-0.85, TOP + 0.25, 0.1], w: 2, h: 1.1, pitch: 0.35 } },
      { say: 'The sun comes out and warms the sea. Up, up, up goes some of the water!', do() { shining = true; }, hold: 3.5, see: null },
      { say: 'Now it is water vapor. It floats in the air, and nobody can see it. We drew white dots to help.', hold: 3 },
      { say: 'The salt stays behind in the sea. That is why rain is not salty!', hold: 2 },
      { say: 'High in the sky it is cold. The vapor turns back into tiny drops. Look, a cloud!', hold: 3, see: { at: [0.72, TOP + 1.55, 0], w: 2, h: 1.5, pitch: 0.12 } },
      { say: 'The tiny drops bump and join. Soon they are too heavy to float, and down they come. Rain!', do() { shining = false; pour(); }, hold: 3, see: null },
      { say: 'The flowers get a drink. The rest runs down the hill, all the way back to the sea.', hold: 4, see: { at: [0.3, TOP + 0.45, 0.1], w: 2.6, h: 1.5, pitch: 0.34 } },
      { say: 'Then the sun comes out, and it starts again! Water has gone round like this for billions of years.', do() { shining = true; }, hold: 3, see: null },
      { say: 'So the rain on your nose may once have fallen on a dinosaur!', do() { tale = false; }, hold: 1.5 },
    ],
    actions: [
      { id: 'sun', label: 'Sun', icon: '<circle cx="20" cy="20" r="8" fill="#ffc91f"/><path d="M20 3v5M20 32v5M3 20h5M32 20h5M8 8l3.500 3.500M28.500 28.500L32 32M32 8l-3.500 3.500M11.500 28.500L8 32" stroke-width="3"/>', run: shine },
      { id: 'cool', label: 'Cold air', icon: '<path d="M10 20c-6 0-6-9 1-9 1-7 13-8 15-1 8-1 9 10 2 10z" fill="#dfe7f2"/><path d="M11 26l-2 7M20 26l-2 7M29 26l-2 7" stroke="#2f8fe0" stroke-width="3.500"/>', run: cool },
      { id: 'again', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { reset(); sound.pop(0.8); talk.speak('All the water is back in the sea. What will the sun do?'); } },
    ],
    get state() { return { sea: count('sea'), up: count('up'), cloud: count('cloud'), fall: count('fall'), run: count('run'), shining, pouring, rains, grown }; },
    tap(ray) { const h = ray.intersectObjects(hits)[0]; if (h) h.object === hits[0] ? shine() : cool(); },
    update(dt, t, active) {
      talk.tick(dt); heat += ((shining ? 1 : 0) - heat) * (1 - Math.exp(-3 * dt)); glow.emissiveIntensity = heat * 0.55; rays.scale.setScalar(0.82 + heat * (0.22 + 0.04 * Math.sin(t * 5))); rays.rotation.z += dt * heat * 0.5;
      const inSea = count('sea'), inCloud = count('cloud');
      due += dt * heat * 6.5 * (inSea > 14 ? 1 : 0); // the warmer, the faster it lifts off
      while (due > 1) { due--; const d = drops.find((q) => q.at === 'sea'); if (!d) break; const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 0.65; d.at = 'up'; d.t = 0; d.life = 3 + Math.random(); d.from.set(SEA_X + Math.cos(a) * r, TOP + 0.2, Math.sin(a) * r * 0.9); d.to.set(CLOUD.x + (Math.random() - 0.5) * 0.7, CLOUD.y - 0.05, CLOUD.z); }
      if (inCloud >= FULL && !pouring && !tale) { pouring = true; if (active) talk.remark('full' + (rains > 2 ? 'x' : rains), 'The cloud is full and heavy. Here comes the rain!'); }
      if (pouring) {
        leak += dt * (tale ? 7 : 14); while (leak > 1) { leak--; const d = drops.find((q) => q.at === 'cloud'); if (!d) break; d.at = 'fall'; d.v = -0.4; d.p.set(CLOUD.x + (Math.random() - 0.4) * 1.05, CLOUD.y - 0.15, CLOUD.z + (Math.random() - 0.4) * 0.7); }
        if (active && (patter += dt) > 0.13) { patter = 0; sound.patter(); } if (!inCloud) { pouring = false; rains++; }
      }
      for (const d of drops) {
        let s = 0;
        if (d.at === 'up') { d.t += dt / d.life; const k = Math.min(1, d.t); d.p.set(d.from.x + (d.to.x - d.from.x) * S(k, 0.25, 1) + Math.sin(t * 3 + d.i) * 0.035, d.from.y + (d.to.y - d.from.y) * k ** 0.85, d.from.z + (d.to.z - d.from.z) * k); s = 0.024 * S(k, 0, 0.1); if (k >= 1) d.at = 'cloud'; }
        else if (d.at === 'fall') { d.v -= 4.5 * dt; d.p.y += d.v * dt; s = 0.03; const y = land(d.p.x, d.p.z); if (d.p.y < y + 0.02) { d.at = 'run'; d.p.y = y; d.v = 0.1; grown = Math.min(1, grown + 1 / 70); } }
        else if (d.at === 'run') { const near = 1 - Math.exp(-2.5 * dt); d.v = Math.min(0.62, d.v + dt * 0.4); d.p.x -= d.v * dt; d.p.z += (path(d.p.x) - d.p.z) * near; d.p.y = land(d.p.x, d.p.z) + 0.018; s = 0.036; if (d.p.x < SEA_X + 0.72) { d.at = 'sea'; } }
        inst.setMatrixAt(d.i, m4.makeScale(s, d.at === 'fall' ? s * 1.6 : s * 0.9, s).setPosition(d.p)); inst.setColorAt(d.i, d.at === 'up' ? air : wet);
      }
      inst.instanceMatrix.needsUpdate = inst.instanceColor.needsUpdate = true;
      const soft = 1 - Math.exp(-3 * dt); level += (inSea / N - level) * soft; big += (Math.min(1, inCloud / FULL) - big) * soft; grey += ((inCloud > 26 || pouring ? 1 : 0) * big - grey) * soft;
      sea.position.y = TOP + 0.177 + 0.055 * level; sea.scale.set(0.88, 1, 0.84); cloud.scale.setScalar(0.02 + 1.08 * Math.sqrt(Math.max(0, big))); cloud.visible = big > 0.01; streamMat.opacity += (0.85 * Math.min(1, count('run') / 8) - streamMat.opacity) * soft; stream.visible = streamMat.opacity > 0.02;
      for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), z = sp.getZ(i); sp.setY(i, 0.007 * Math.sin(x * 9 + t * 1.5) + 0.006 * Math.sin(z * 13 - t * 1.2 + x * 4)); } sp.needsUpdate = true; sg.computeVertexNormals(); cloud.position.y = CLOUD.y + Math.sin(t * 0.8) * 0.02; fluff.color.set('#ffffff').lerp(c.set('#8f9bb0'), grey);
      flowers.forEach((f, i) => { f.scale.setScalar(0.25 + 1.05 * S(grown, i * 0.08, 0.55 + i * 0.08)); f.rotation.z = Math.sin(t * 1.3 + i) * 0.05; });
      if (!active) return;
      if (inCloud > 14 && !pouring) talk.remark('grow', 'The water went up, up, up! Now the cloud is growing.');
      if (count('run') > 10) talk.remark('run', 'The rain runs down the hill, back to the sea!'); if (rains && !pouring && grown > 0.4) talk.remark('flower', 'Look, the flowers got a drink! They are growing.');
    },
  };
}
