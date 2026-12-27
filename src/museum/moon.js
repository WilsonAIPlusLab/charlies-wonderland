import * as THREE from 'three';
import { box, bumps, card, cutout, matte, mesh, metal, narrator, rock, surface, table, touchBox, wood } from './things.js';

// The same jump in two places. Both astronauts push off equally hard; only the pull of the ground differs (the Moon
// pulls one sixth as hard), so one goes six times as high. And on the Moon there is no air to hold a feather up, so a
// feather and a hammer land together, as they did when David Scott of Apollo 15 dropped them there in 1971.
const TOP = 0.55, G = 5, PUSH = 1.5, LIFT = 1.45, BACK = -0.62, S = THREE.MathUtils.smoothstep, V = (x, y, z) => new THREE.Vector3(x, y, z);
const PLACES = [{ id: 'earth', name: 'Earth', g: G, air: 1, x: -0.93 }, { id: 'moon', name: 'Moon', g: G * 0.165, air: 0, x: 0.93 }];
const cap = (r, l, m, x, y, z = 0) => mesh(new THREE.CapsuleGeometry(r, l, 8, 20), m, x, y, z), ring = (r, t, m, x, y, z) => mesh(new THREE.TorusGeometry(r, t, 10, 28).rotateX(Math.PI / 2), m, x, y, z);

/* a Moon suit: soft white cloth in folds, a gold sun visor, a life-support pack with hoses, gloves and boots */
const cloth = matte('#f4f3ee', 0.85, 'cloth'), pack = matte('#dcdcd8', 0.7), grey = matte('#7d828c', 0.55), gold = new THREE.MeshPhysicalMaterial({ color: '#d99a2b', metalness: 0.85, roughness: 0.14, clearcoat: 1, envMapIntensity: 1.6 }), steel = metal('#c4cad2');
function astronaut(stripe) {
  const g = new THREE.Group(), c = matte(stripe, 0.6), body = new THREE.Group(); g.add(body);
  const visor = mesh(new THREE.SphereGeometry(0.128, 36, 24), gold, 0, 0.705, 0.045); visor.scale.set(1, 0.8, 0.95);
  const chest = cap(0.135, 0.13, cloth, 0, 0.43); chest.scale.z = 0.88;
  body.add(chest, mesh(new THREE.SphereGeometry(0.15, 40, 28), matte('#ffffff', 0.35), 0, 0.71, 0), visor, ring(0.112, 0.018, steel, 0, 0.585, 0), box(0.25, 0.34, 0.13, pack, 0, 0.47, -0.16, 0.035), box(0.23, 0.07, 0.11, pack, 0, 0.68, -0.17, 0.02), box(0.15, 0.09, 0.05, grey, 0, 0.45, 0.125, 0.015), ring(0.137, 0.014, grey, 0, 0.31, 0));
  for (const s of [-1, 1]) { body.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * 0.05, 0.47, 0.145), V(s * 0.13, 0.41, 0.135), V(s * 0.165, 0.45, 0.02), V(s * 0.12, 0.47, -0.12)]), 24, 0.011, 8), grey), mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 12).rotateX(Math.PI / 2), s < 0 ? c : steel, s * 0.035, 0.455, 0.153)); }
  const limbs = [-1, 1].map((s) => {
    const arm = new THREE.Group(), leg = new THREE.Group(); arm.position.set(s * 0.15, 0.53, 0); leg.position.set(s * 0.075, 0.3, 0);
    arm.add(cap(0.05, 0.15, cloth, 0, -0.1), ring(0.051, 0.011, c, 0, -0.06, 0), ring(0.044, 0.012, steel, 0, -0.2, 0), cap(0.045, 0.03, grey, 0, -0.245), cap(0.016, 0.03, grey, -s * 0.035, -0.235, 0.025)); for (const y of [-0.105, -0.13]) arm.add(ring(0.05, 0.006, cloth, 0, y, 0));
    leg.add(cap(0.064, 0.11, cloth, 0, -0.11), ring(0.064, 0.007, cloth, 0, -0.12, 0), ring(0.064, 0.007, cloth, 0, -0.145, 0), box(0.125, 0.1, 0.2, pack, 0, -0.24, 0.025, 0.04), box(0.135, 0.032, 0.215, grey, 0, -0.284, 0.027, 0.014)); body.add(arm, leg); return { arm, leg, s };
  });
  return { g, body, limbs };
}
/* a geologist's hammer: a square face on one side, a pick on the other */
function hammer() {
  const g = new THREE.Group(), grip = matte('#2f5fb8', 0.6), pick = cutout([[-0.035, 0.022], [0.035, 0.022], [0.09, 0.012], [0.135, -0.022], [0.09, -0.014], [0.035, -0.022], [-0.035, -0.022]], 0.03, steel, false); pick.position.set(0, 0.115, 0);
  g.add(mesh(new THREE.CylinderGeometry(0.0115, 0.0135, 0.25, 16), steel, 0, 0, 0), cap(0.02, 0.09, grip, 0, -0.085), pick, box(0.075, 0.046, 0.046, steel, -0.06, 0.115, 0, 0.006)); g.rotation.z = 0.35; const o = new THREE.Group(); o.add(g); return o;
}
/* a falcon's tail feather, brown with pale bars */
function feather() {
  const m = card(0.4, 0.13, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.beginPath(); c.moveTo(w * 0.16, h * 0.5); c.bezierCurveTo(w * 0.3, h * 0.02, w * 0.8, -h * 0.02, w * 0.98, h * 0.42); c.bezierCurveTo(w * 0.86, h * 0.98, w * 0.36, h * 0.92, w * 0.16, h * 0.5); c.closePath(); c.save(); c.clip(); c.fillStyle = '#7a563a'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e6d2ae'; c.lineWidth = h * 0.085; for (let i = 0; i < 9; i++) { const x = w * (0.25 + i * 0.083); c.beginPath(); c.moveTo(x - h * 0.22, 0); c.lineTo(x, h * 0.5); c.lineTo(x - h * 0.22, h); c.stroke(); }
    c.strokeStyle = '#4b321f66'; c.lineWidth = 1.5; for (let i = 0; i < 46; i++) { const x = w * (0.16 + i * 0.019); c.beginPath(); c.moveTo(x - h * 0.3, 0); c.lineTo(x, h * 0.5); c.lineTo(x - h * 0.3, h); c.stroke(); } c.restore();
    c.strokeStyle = '#f5ead2'; c.lineWidth = h * 0.05; c.lineCap = 'round'; c.beginPath(); c.moveTo(w * 0.015, h * 0.53); c.quadraticCurveTo(w * 0.5, h * 0.5, w * 0.95, h * 0.44); c.stroke();
  }, 220);
  m.material.side = THREE.DoubleSide; m.material.alphaTest = 0.4; m.material.transparent = false; m.castShadow = true; const p = (m.geometry = new THREE.PlaneGeometry(0.4, 0.13, 16, 4)).attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.35 * p.getX(i) ** 2 - 1.6 * p.getY(i) ** 2); m.geometry.computeVertexNormals(); m.rotation.set(-0.5, 0, 0.12); const o = new THREE.Group(); o.add(m); return o;
}
const CRATERS = [[-0.64, 0.5, 0.17], [0.66, -0.3, 0.15], [0.05, 0.62, 0.1], [-0.72, -0.35, 0.12], [0.78, 0.52, 0.11], [0.12, -0.42, 0.07], [-0.3, 0.7, 0.05], [0.4, 0.68, 0.06]];
/* the ground: flat under the astronaut, with real dents and rims on the Moon */
function ground(moon) {
  const g = new THREE.PlaneGeometry(1.8, 1.36, 110, 84).rotateX(-Math.PI / 2), p = g.attributes.position, cols = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i) + 0.08, calm = S(Math.hypot(x + 0.36, z - 0.08), 0.12, 0.3) * S(Math.hypot((x - 0.43) * 0.7, z - 0.12), 0.1, 0.24); let y = bumps(x * 4, moon ? 1 : 7, z * 4, 4) * (moon ? 0.02 : 0.012) * calm, dark = 0;
    if (moon) for (const [cx, cz, r] of CRATERS) { const d = Math.hypot(x - cx, z - cz) / r; if (d < 1.7) { y += d < 1 ? r * (0.34 * d * d - 0.24) : r * 0.1 * Math.max(0, 1.7 - d) / 0.7; dark += d < 0.9 ? 0.16 : -0.1 * (1.7 - d); } }
    p.setY(i, y); moon ? c.set('#a9a8a6').multiplyScalar(1 - dark + 0.12 * bumps(x * 9, 3, z * 9, 3)) : c.set('#6fb351').lerp(new THREE.Color('#9ccb5c'), 0.5 + 0.5 * bumps(x * 3, 2, z * 3, 2)); cols.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals(); return mesh(g, surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'soil'), 0, TOP + 0.074, 0.08);
}
function earthSky(c, w, h) {
  const f = c.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#4fa6e8'); f.addColorStop(0.8, '#d3ecfb'); c.fillStyle = f; c.fillRect(0, 0, w, h);
  for (const [cx, cy, k] of [[0.26, 0.17, 1], [0.74, 0.33, 0.75], [0.35, 0.5, 0.5]]) for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26), x = w * (cx + Math.cos(a) * r * 0.17 * k), y = h * cy + Math.sin(a) * r * w * 0.055 * k - (1 - r) * w * 0.03, q = w * 0.055 * k, s = c.createRadialGradient(x, y - q * 0.2, 0, x, y, q); s.addColorStop(0, '#ffffffee'); s.addColorStop(1, '#ffffff00'); c.fillStyle = s; c.fillRect(x - q, y - q, q * 2, q * 2); }
  [['#8fbf8a', 0.83, 0.03], ['#74ae62', 0.89, 0.02]].forEach(([s, y, a], j) => { c.fillStyle = s; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 6) c.lineTo(x, h * (y - a * Math.sin(x / w * 5 + j * 2) - a * 0.4 * Math.sin(x / w * 13))); c.lineTo(w, h); c.fill(); });
}
function moonSky(c, w, h) { // in sunshine the Moon's sky is black and no stars can be seen
  c.fillStyle = '#07080f'; c.fillRect(0, 0, w, h); const x = w * 0.74, y = h * 0.16, r = w * 0.105, s = c.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.2, x, y, r); s.addColorStop(0, '#5aa7f0'); s.addColorStop(1, '#1b4f9c'); c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip(); c.fillStyle = s; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.fillStyle = '#5d9a4f'; for (const [a, b, p, q, t] of [[-0.35, -0.25, 0.38, 0.3, 0.4], [-0.05, 0.4, 0.2, 0.38, -0.3], [0.62, -0.1, 0.22, 0.45, 0.2]]) { c.beginPath(); c.ellipse(x + a * r, y + b * r, p * r, q * r, t, 0, 7); c.fill(); }
  c.strokeStyle = '#ffffffc8'; c.lineCap = 'round'; for (const [a, b, l, t] of [[-0.7, -0.62, 0.9, 0.13], [-0.8, 0.1, 0.7, 0.11], [0.05, 0.12, 0.75, 0.1], [-0.4, 0.72, 0.9, 0.14]]) { c.lineWidth = t * r; c.beginPath(); c.moveTo(x + a * r, y + b * r); c.quadraticCurveTo(x + (a + l / 2) * r, y + (b - 0.18) * r, x + (a + l) * r, y + (b + 0.05) * r); c.stroke(); }
  const n = c.createLinearGradient(x - r, 0, x + r, 0); n.addColorStop(0.45, '#00000000'); n.addColorStop(1, '#000000c0'); c.fillStyle = n; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore();
  [['#5d5c5e', 0.8, 0.055], ['#83817f', 0.88, 0.022]].forEach(([k, b, a], j) => { const f = c.createLinearGradient(0, h * (b - a * 1.6), 0, h); f.addColorStop(0, k); f.addColorStop(1, '#a9a8a6'); c.fillStyle = f; c.beginPath(); c.moveTo(0, h); for (let q = 0; q <= w; q += 6) c.lineTo(q, h * (b - a * Math.sin(q / w * 4.2 + j * 1.8 + 0.4) - a * 0.35 * Math.sin(q / w * 9))); c.lineTo(w, h); c.fill(); });
}

export function createMoon({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.8, 1.7, TOP, 0));
  const sides = PLACES.map((spec, i) => {
    const { x, g } = spec, set = new THREE.Group(); set.position.x = x; root.add(set);
    const sky = card(1.8, 2.45, i ? moonSky : earthSky, 900); sky.position.set(0, TOP + 1.27, BACK + 0.02); sky.material.transparent = false;
    set.add(box(1.84, 2.5, 0.06, '#ffffff', 0, TOP + 1.26, BACK - 0.03, 0.03), sky, box(1.8, 0.07, 1.36, i ? '#8f8e8d' : '#7a5a3c', 0, TOP + 0.03, 0.08, 0.02), ground(i));
    if (i) [[-0.1, -0.35, 0.05], [0.72, 0.18, 0.06], [-0.78, 0.12, 0.045], [0.4, 0.5, 0.03], [-0.45, 0.46, 0.028], [0.3, -0.4, 0.035]].forEach(([a, b, r], k) => { const m = rock(r, ['#8b8a89', '#a09e9b'][k % 2], k + 3); m.position.set(a, TOP + 0.08 + r * 0.35, b); set.add(m); });
    else {
      const blades = new THREE.InstancedMesh(new THREE.ConeGeometry(0.008, 0.085, 4).translate(0, 0.04, 0), matte('#ffffff', 0.8), 420), o = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
      for (let j = 0; k < 420 && j < 4000; j++) { const a = Math.sin(j * 12.9898) * 0.88, b = 0.08 + Math.cos(j * 78.233) * 0.66; if (Math.hypot(a + 0.36, b - 0.08) < 0.24 || Math.hypot((a - 0.43) * 0.6, b - 0.12) < 0.2) continue; o.position.set(a, TOP + 0.07, b); o.rotation.set(Math.sin(j) * 0.35, j, Math.cos(j * 3) * 0.35); o.scale.setScalar(0.55 + 0.5 * Math.abs(Math.sin(j * 7))); o.updateMatrix(); blades.setMatrixAt(k, o.matrix); blades.setColorAt(k++, c.set('#4d9436').lerp(new THREE.Color('#8cc750'), Math.abs(Math.sin(j * 5)))); }
      blades.receiveShadow = true; set.add(blades);
    }
    const man = astronaut(i ? '#ff7a3d' : '#2f8fe0'); man.g.position.set(-0.36, TOP + 0.07, 0.08); set.add(man.g);
    const mark = box(0.5, 0.025, 0.02, '#ff4f7b', -0.36, 0, BACK + 0.06, 0.008); mark.visible = false; set.add(mark); // how high the feet got
    set.add(box(0.85, 0.035, 0.09, wood('#d9a566'), 0.42, TOP + 0.07 + LIFT + 0.24, BACK + 0.08, 0.01));
    const fall = ['feather', 'hammer'].map((id, k) => { const o = id === 'hammer' ? hammer() : feather(); o.position.set(0.22 + k * 0.42, 0, 0.12); set.add(o); return { id, o, y: LIFT, v: 0, mode: 'up', half: k ? 0.15 : 0.06, k: k ? 0.02 : 26, time: 0 }; });
    const hit = touchBox(0.8, 2.3, 1, x - 0.42, TOP + 1.15, 0.2), hit2 = touchBox(0.95, 2.3, 1, x + 0.45, TOP + 1.15, 0.2); root.add(hit, hit2);
    return { ...spec, g, man, mark, fall, hit, hit2, y: 0, v: 0, up: false, crouch: 0, squash: 0, peak: 0, jumps: 0 };
  });
  let last = null; // which of the two experiments was done last
  const [E, M] = sides, landed = (s) => s.fall.every((f) => f.mode === 'down');
  const jump = (s) => { last = 'jump'; if (!s.up && !s.crouch) { s.crouch = 0.001; s.mark.visible = false; s.peak = 0; } };
  function drop(s) { last = 'drop'; if (s.fall.some((f) => f.mode === 'fall')) return; s.fall.forEach((f) => { f.again = f.mode === 'down'; f.mode = f.again ? 'lift' : 'fall'; f.v = 0; f.time = 0; }); }
  function reset() { last = null; talk.reset(); sides.forEach((s) => { Object.assign(s, { y: 0, v: 0, up: false, crouch: 0, squash: 0, peak: 0, jumps: 0 }); s.mark.visible = false; s.fall.forEach((f) => { f.mode = 'lift'; f.again = false; f.v = 0; }); }); }
  const near = { at: [0.93, 1.75, 0], w: 1.9, h: 2.4, pitch: 0.1 }, home = { at: [-0.93, 1.75, 0], w: 1.9, h: 2.4, pitch: 0.1 };
  return {
    root, name: 'Jump on the Moon', color: '#7f8ff0', hello: 'One astronaut on Earth, one on the Moon! Who jumps higher? Press Jump!',
    ask: ['Who do you think will jump higher?', 'What is different on the Moon?', 'Which lands first, the feather or the hammer?'],
    home: 'Jump as high as you can and mark it on the wall. On the Moon the same push would take you about six times as high! Then drop a sock and a sheet of paper. Crumple the paper and try again.',
    science: 'The Moon has much less mass than the Earth, and its gravity at the ground is about one sixth as strong. The same push therefore lifts a jumper about six times as high (real astronauts jumped less, because their suits were heavy and stiff). In 1971, on Apollo 15, David Scott dropped a hammer and a falcon feather together on the Moon and they landed at the same time. Without air to slow them, all things fall equally fast, as Galileo had worked out. On Earth, air holds back a light, wide feather much more than a hammer.',
    names: [['Earth', [-0.93, TOP + 0.02, 0.86]], ['Moon', [0.93, TOP + 0.02, 0.86]], ['Feather', () => (E.fall[0].mode === 'up' ? V(-0.62, TOP + LIFT + 0.42, 0) : null)], ['Hammer', () => (M.fall[1].mode === 'up' ? V(1.52, TOP + LIFT - 0.1, 0.12) : null)]],
    next: () => (sides.some((s) => s.up || s.crouch || s.fall.some((f) => f.mode === 'fall' || f.mode === 'lift')) ? null : last === 'jump' ? 'drop' : 'jump'),
    show: () => { const s = sides.find((o) => !o.jumps) ?? M; return [V(s.x - 0.36, TOP + 0.55, 0.2)]; },
    view: { at: [0, 1.7, 0], w: 3.8, h: 2.75, pitch: 0.14 },
    facts: ['The pull that brings you back down is called gravity. The Moon pulls much less than the Earth, so jumps are big and slow!', 'On Earth, air holds the feather up. The Moon has no air, so the feather falls just like the hammer.', 'Astronauts wear suits on the Moon because there is no air to breathe.', 'There is no wind or rain on the Moon. Astronaut footprints are still there!'],
    story: [
      { say: 'Look up at night and find the Moon. People have really walked on it!', do: reset, hold: 2, see: { at: [1.1, 2.3, 0], w: 1.5, h: 1.2, pitch: 0.06 } },
      { say: 'In 1971, an astronaut named David Scott stood there, in a big white suit full of air.', hold: 2, see: { at: [0.6, 1.1, 0], w: 1.1, h: 1.1, pitch: 0.12 } },
      { say: 'The ground pulls everything down. That pull is called gravity. On Earth it is strong. Hop!', do: () => jump(E), hold: 3, see: home },
      { say: 'The Moon pulls much less. The very same jump goes high, and slow!', do: () => jump(M), hold: 5, see: near },
      { say: 'David Scott held up a hammer and a falcon feather. Which one would land first?', hold: 2.5, see: { at: [1.3, 2.05, 0], w: 1.2, h: 1, pitch: 0.1 } },
      { say: 'Here on Earth, air pushes against the feather. The hammer lands first, and the feather floats down.', do: () => drop(E), hold: 4, see: home },
      { say: 'But the Moon has no air at all. He opened his hands, and let go!', do: () => { M.fall.forEach((f) => (f.wait = 2.6)); drop(M); }, hold: 5.2, see: near },
      { say: 'They landed together! Long, long before, a scientist named Galileo had said that they would.', hold: 2, see: { at: [1.35, 0.9, 0.1], w: 1.2, h: 0.9, pitch: 0.2 } },
      { say: 'Four hundred years ago he had only his ideas. David Scott showed it on the Moon, for everyone to see.', do: reset, hold: 1, see: null },
    ],
    actions: [
      { id: 'jump', label: 'Jump', icon: '<path d="M20 28V5M11 14l9-9 9 9" stroke-width="5"/><path d="M6 35h28" stroke-width="4"/>', run() { sides.forEach(jump); sound.pop(); } },
      { id: 'drop', label: 'Drop both', icon: '<path d="M5 6c10-3 15 4 14 15C9 21 3 15 5 6z" fill="#8a6241"/><path d="M6 7l12 13" stroke="#fff"/><path d="M29 8v17M24 8h8l4 3" stroke-width="4"/><path d="M12 26v8M8 31l4 4 4-4M29 29v5M25 31l4 4 4-4" stroke-width="3"/>', run() { talk.reset(); sides.forEach((s) => { s.jumps = 0; drop(s); }); sound.pop(0.8); talk.speak('A feather and a hammer! Which one lands first?'); } },
      { id: 'again', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { reset(); sound.pop(0.8); talk.speak('Ready! Who will jump higher?'); } },
    ],
    sides, get state() { return { last, falls: sides.map((s) => s.fall.map((f) => f.mode)), peaks: sides.map((s) => +s.peak.toFixed(2)) }; },
    tap(ray) { const h = ray.intersectObjects(sides.flatMap((s) => [s.hit, s.hit2]))[0]; if (!h) return; const s = sides.find((o) => o.hit === h.object || o.hit2 === h.object); sound.pop(); if (s.hit === h.object) jump(s); else { talk.reset(); sides.forEach((o) => (o.jumps = 0)); drop(s); } },
    update(dt, t, active) {
      talk.tick(dt);
      for (const s of sides) {
        if (s.crouch) { s.crouch += dt / 0.3; if (s.crouch >= 1) { s.crouch = 0; s.up = true; s.v = PUSH; if (active) sound.boing(s.air ? 1 : 0.7); } }
        if (s.up) { s.v -= s.g * dt; s.y += s.v * dt; s.peak = Math.max(s.peak, s.y); if (s.y <= 0) { s.y = 0; s.up = false; s.squash = 1; s.jumps++; s.mark.visible = true; if (active) sound.thud(); } }
        s.squash *= Math.exp(-7 * dt); s.mark.position.y = TOP + 0.08 + s.peak;
        const low = Math.sin(Math.min(1, s.crouch) * Math.PI * 0.5) * 0.14 + s.squash * 0.1, air = s.up ? S(s.y, 0, 0.12) : 0;
        s.man.g.position.y = TOP + 0.07 + s.y; s.man.body.scale.set(1 + low * 0.5, 1 - low, 1 + low * 0.5);
        for (const { arm, leg, s: q } of s.man.limbs) { arm.rotation.z = q * (0.28 + air * 1.9 + Math.sin(t * 2 + q) * 0.03); leg.rotation.z = q * air * 0.3; leg.rotation.x = air * -0.25; }
        for (const f of s.fall) {
          if (f.mode === 'lift') { f.y += (LIFT - f.y) * (1 - Math.exp(-6 * dt)); if (LIFT - f.y < 0.01) { f.y = LIFT; f.mode = f.again ? 'fall' : 'up'; f.v = 0; } }
          else if (f.mode === 'fall' && f.wait > 0) f.wait -= dt;
          else if (f.mode === 'fall') { const n = 4, h = dt / n; for (let i = 0; i < n; i++) { f.v += (-s.g + s.air * f.k * f.v * f.v) * h; f.y += f.v * h; } f.time += dt; if (f.y <= 0) { f.y = 0; f.mode = 'down'; if (active) f.id === 'hammer' ? sound.thud() : sound.pop(1.6); } }
          const flutter = f.id === 'feather' && s.air && f.mode === 'fall' ? 1 : 0, lie = f.mode === 'down' ? 1 : f.mode === 'lift' ? 1 - f.y / LIFT : 0;
          f.o.position.y = TOP + 0.07 + f.half * (1 - lie * 0.72) + f.y; f.o.rotation.set(f.id === 'hammer' ? -1.25 * lie : -0.85 * lie, 0.25, Math.sin(t * 5) * 0.4 * flutter); f.o.position.x = (f.id === 'hammer' ? 0.64 : 0.22) + Math.sin(t * 2.5) * 0.05 * flutter;
        }
      }
      if (!active) return;
      const still = !E.up && !M.up && !E.crouch && !M.crouch;
      if (still && E.jumps && M.jumps) talk.remark('both', 'The Moon jump was much higher! The pink lines show it.');
      else if (E.up && E.jumps === 0 && !M.up) talk.remark('e', 'A little jump on Earth!'); else if (M.up && M.y > 0.6) talk.remark('m', 'Whee! So high and so slow on the Moon!');
      if (landed(E) && landed(M)) talk.remark('fall', 'On Earth the feather floats down. On the Moon they land together!');
      else if (landed(M) && E.fall[0].mode === 'up') talk.remark('fm', 'Together! The feather and the hammer landed at the same time.'); else if (landed(E) && M.fall[0].mode === 'up') talk.remark('fe', 'The hammer landed first. Now try it on the Moon!');
    },
  };
}
