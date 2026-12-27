import * as THREE from 'three';
import { box, bumps, matte, mesh, metal, narrator, surface, table, touchBox, water, wood } from './things.js';

// A look inside. The heart rate climbs while the child runs and comes back down slowly afterwards, as a real one does;
// every beat you see, hear and count is that rate, and the blood only moves when the heart pushes it.
// Beside the child stands the same heart, big and cut open. We look at it from the front, so its right side is on our left:
// blood from the body comes in there and goes to the lungs, comes back to the left side with oxygen, and goes out to the body.
const TOP = 0.4, TAU = Math.PI * 2, S = THREE.MathUtils.smoothstep, MOVES = { sleep: { rate: 85, pace: 0 }, walk: { rate: 115, pace: 1.7 }, run: { rate: 170, pace: 3.1 } };
const KX = -0.72, HX = 0.74, HY = TOP + 1.05, P3 = (l) => l.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z)), spline = (l) => new THREE.CatmullRomCurve3(P3(l)), DRIP = '#2f5fd0';
const ball = (r, m, x, y, z, a = 1, b = 1, c = 1) => { const o = mesh(new THREE.SphereGeometry(r, 36, 26), m, x, y, z); o.scale.set(a, b, c); return o; };
const limb = (r, l, m, y) => mesh(new THREE.CapsuleGeometry(r, l, 8, 20), m, 0, y, 0);

export function createHeart({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.2, 1.6, TOP, 0), box(1.25, 0.07, 0.95, '#6d7bea', KX, TOP + 0.03, 0.02, 0.03));
  const kid = new THREE.Group(); kid.position.set(KX, TOP + 0.07, 0); root.add(kid);
  const skin = matte('#c98a5e', 0.7, 'skin'), hair = matte('#3a2a24', 0.95, 'fur'), pants = matte('#2f6fd6', 0.85, 'cloth'), shoe = matte('#ffc91f', 0.5), shirt = new THREE.MeshStandardMaterial({ color: '#fff3e2', transparent: true, opacity: 0.32, roughness: 0.3, depthWrite: false, side: THREE.DoubleSide });
  /* the chest is a window */
  const chest = mesh(new THREE.CapsuleGeometry(0.33, 0.3, 14, 40), shirt, 0, 1.0, 0); chest.scale.z = 0.72; chest.castShadow = false; chest.renderOrder = 4; kid.add(chest, mesh(new THREE.CylinderGeometry(0.31, 0.3, 0.2, 36), pants, 0, 0.6, 0)); kid.children[1].scale.z = 0.72;
  kid.add(box(0.36, 0.74, 0.03, '#fbe3cf', 0, 1.0, -0.17, 0.015), limb(0.085, 0.1, skin, 1.42));
  const head = new THREE.Group(); head.position.y = 1.72; kid.add(head); head.add(ball(0.27, skin, 0, 0, 0, 1, 1.02, 0.95), ball(0.285, hair, 0, 0.06, -0.055, 1.02, 0.98, 0.94), ball(0.05, skin, -0.27, -0.02, 0, 0.6, 1, 0.8), ball(0.05, skin, 0.27, -0.02, 0, 0.6, 1, 0.8), ball(0.032, matte('#bd7c51', 0.7, 'skin'), 0, -0.035, 0.262));
  for (let i = 0; i < 16; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 16) * 0.95, l = ball(0.085, hair, Math.sin(a) * q * 0.25, 0.2 + 0.09 * Math.sqrt(1 - q * q * 0.9) - q * 0.07, -0.03 + Math.cos(a) * q * 0.19, 1.1, 0.7, 1.1); head.add(l); } // soft curls
  for (const s of [-1, 1]) head.add(ball(0.045, matte('#e39a86', 0.8, 'skin'), s * 0.15, -0.075, 0.215, 1, 0.65, 0.35), box(0.075, 0.014, 0.012, hair, s * 0.1, 0.085, 0.252, 0.005));
  const eyes = [-1, 1].map((s) => { const e = ball(0.033, matte('#1c1518', 0.2), s * 0.1, 0.02, 0.24, 1, 1.2, 0.6); head.add(e); return e; }), mouth = mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 24, Math.PI).rotateZ(Math.PI), matte('#8e3f35'), 0, -0.085, 0.235); mouth.rotation.x = -0.25; head.add(mouth);
  const limbs = [-1, 1].map((s) => {
    const arm = new THREE.Group(), fore = new THREE.Group(), leg = new THREE.Group(), shin = new THREE.Group(); arm.position.set(s * 0.345, 1.22, 0); arm.rotation.z = s * 0.2; arm.add(limb(0.075, 0.2, skin, -0.14), fore); fore.position.y = -0.3; fore.add(limb(0.066, 0.18, skin, -0.12), ball(0.082, skin, 0, -0.28, 0));
    leg.position.set(s * 0.15, 0.54, 0); leg.add(limb(0.115, 0.12, pants, -0.1), shin); shin.position.y = -0.24; shin.add(limb(0.08, 0.1, skin, -0.1), box(0.17, 0.11, 0.28, shoe, 0, -0.24, 0.05, 0.045)); kid.add(arm, leg); return { arm, fore, leg, shin, s };
  });
  /* heart (a little to the side of the middle, tipped) and lungs */
  const red = matte('#e0263c', 0.35), pink = matte('#f0a0a8', 0.6, 'skin'), heart = new THREE.Group(); heart.position.set(0.055, 1.05, 0.1); heart.rotation.z = 0.35; kid.add(heart);
  const cone = [[0, -0.17], [0.05, -0.13], [0.1, -0.05], [0.115, 0.03], [0.09, 0.09], [0.04, 0.1], [0, 0.09]].map(([x, y]) => new THREE.Vector2(x, y));
  heart.add(mesh(new THREE.LatheGeometry(new THREE.SplineCurve(cone).getPoints(30).map((v) => v.setX(Math.max(0, v.x))), 36), red), ball(0.07, matte('#c51f35', 0.4), -0.06, 0.085, 0.02), ball(0.065, matte('#c51f35', 0.4), 0.06, 0.09, 0.01));
  const lungs = [-1, 1].map((s) => { const lg = new THREE.SphereGeometry(0.13, 40, 32), q = lg.attributes.position; // narrow on top, wide and hollowed below; two folds, and room for the heart on its left side
    for (let i = 0; i < q.count; i++) { const x = q.getX(i) / 0.13, y = q.getY(i) / 0.13, z = q.getZ(i) / 0.13, k = 1.05 - 0.32 * y - 0.05 * Math.exp(-(((y - 0.15 + x * s * 0.4) / 0.07) ** 2)) - (s > 0 ? 0.22 * Math.exp(-(((y + 0.35) / 0.4) ** 2)) * Math.max(0, -x * s) : 0); q.setXYZ(i, 0.13 * x * k, 0.13 * (y + (y < -0.5 ? 0.35 * (1 - Math.min(1, x * x + z * z)) : 0)), 0.13 * z * k); } lg.computeVertexNormals();
    const l = mesh(lg, pink, s * 0.175, 1.08, -0.03); l.rotation.z = s * 0.14; kid.add(l); return l; });
  /* vessels: out of the heart and back again, once up to the head and once down to the legs */
  const V = (l) => l.map((p) => new THREE.Vector3(...p)), loops = [[[0.03, 1.13, 0.12], [0.075, 1.3, 0.1], [0.06, 1.42, 0.09], [0, 1.45, 0.1], [-0.06, 1.42, 0.09], [-0.075, 1.3, 0.1], [-0.04, 1.13, 0.12]], [[0.09, 0.98, 0.14], [0.14, 0.86, 0.14], [0.13, 0.73, 0.14], [0, 0.69, 0.15], [-0.13, 0.73, 0.14], [-0.14, 0.88, 0.14], [-0.04, 1.0, 0.16]]].map((p) => new THREE.CatmullRomCurve3(V(p)));
  loops.forEach((c) => { const half = (a, b, m) => kid.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => c.getPointAt(a + ((b - a) * i) / 15))), 40, 0.021, 10), m)); half(0, 0.5, new THREE.MeshStandardMaterial({ color: '#ff5a6b', transparent: true, opacity: 0.5, roughness: 0.3, depthWrite: false })); half(0.5, 1, new THREE.MeshStandardMaterial({ color: '#5b86f0', transparent: true, opacity: 0.5, roughness: 0.3, depthWrite: false })); });
  const NB = 14, blood = new THREE.InstancedMesh(new THREE.SphereGeometry(0.019, 12, 10), new THREE.MeshStandardMaterial({ roughness: 0.3 }), NB * 2), m4 = new THREE.Matrix4(), col = new THREE.Color(), pv = new THREE.Vector3(); blood.frustumCulled = false; kid.add(blood);
  /* the big heart, cut open: thick muscle, two chambers on each side, four valves and the great vessels */
  const big = new THREE.Group(); big.position.set(HX, HY, 0); big.scale.setScalar(1.22); root.add(big);
  const sh = (l) => new THREE.Shape(new THREE.SplineCurve([...l, l[0]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(110));
  const RIGHT = [[-0.32, 0.12], [-0.26, 0.22], [-0.16, 0.2], [-0.115, 0.1], [-0.135, 0], [-0.03, -0.05], [0.015, -0.2], [0.045, -0.36], [-0.07, -0.3], [-0.19, -0.18], [-0.25, -0.07], [-0.235, 0], [-0.3, 0.04]], LEFT = [[0.1, 0.14], [0.14, 0.22], [0.25, 0.225], [0.315, 0.15], [0.28, 0.06], [0.245, 0.005], [0.285, -0.06], [0.275, -0.22], [0.2, -0.39], [0.135, -0.31], [0.11, -0.15], [0.12, -0.04], [0.155, 0.005], [0.12, 0.07]];
  const wallShape = sh([[-0.4, 0.13], [-0.31, 0.29], [-0.12, 0.27], [0.02, 0.24], [0.16, 0.29], [0.33, 0.28], [0.4, 0.12], [0.4, -0.08], [0.375, -0.28], [0.24, -0.5], [0.1, -0.5], [-0.09, -0.38], [-0.27, -0.2], [-0.35, -0.04]]); for (const l of [RIGHT, LEFT]) wallShape.holes.push(new THREE.Path(sh(l).getPoints()));
  const meat = surface(new THREE.MeshPhysicalMaterial({ color: '#b8323a', roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.25 }), 'skin'), redTube = matte('#d8263a', 0.4), blueTube = matte('#4d78dc', 0.4), valve = matte('#ffe9c9', 0.6); valve.side = THREE.DoubleSide;
  const muscle = mesh(new THREE.ExtrudeGeometry(wallShape, { depth: 0.13, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.03, bevelSegments: 5, curveSegments: 8 }), meat, 0, 0, -0.07); big.add(muscle);
  const back = mesh(new THREE.SphereGeometry(0.42, 48, 32), meat, 0.02, -0.08, -0.08); back.scale.set(0.9, 0.93, 0.42); { const q = back.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = Math.min(0, q.getZ(i)), k = 1 + 0.05 * bumps(x * 6, y * 6, z * 6, 2) - 0.22 * Math.max(0, -y / 0.42) * (1 - x); q.setXYZ(i, x * k + 0.12 * Math.max(0, -y), y, z); } back.geometry.computeVertexNormals(); } big.add(back);
  for (const [l, k] of [[RIGHT, '#3a5fc4'], [LEFT, '#d8203a']]) big.add(mesh(new THREE.ShapeGeometry(sh(l)), water(k, 0.96), 0, 0, -0.015)); // the chambers, full of blood
  const tube = (l, rad, m, n = 56) => big.add(mesh(new THREE.TubeGeometry(spline(l), n, rad, 20), m));
  tube([[-0.235, 0.18, -0.03], [-0.24, 0.4, -0.05], [-0.25, 0.64, -0.05]], 0.052, blueTube); tube([[-0.29, 0.02, -0.09], [-0.3, -0.25, -0.12], [-0.29, -0.6, -0.1]], 0.05, blueTube); // the great veins, from the head and from the legs
  tube([[0.1, 0.1, -0.16], [0.03, 0.33, -0.12], [-0.06, 0.55, -0.12], [0.04, 0.71, -0.13], [0.19, 0.66, -0.17], [0.24, 0.45, -0.24], [0.24, 0.05, -0.3], [0.24, -0.6, -0.26]], 0.062, redTube, 90); for (const [x, y] of [[-0.03, 0.68], [0.05, 0.75], [0.13, 0.73]]) tube([[x, y - 0.04, -0.13], [x + 0.005, y + 0.06, -0.13], [x * 1.4, y + 0.13, -0.12]], 0.022, redTube, 16); // the aorta
  tube([[-0.06, -0.02, 0.055], [-0.03, 0.16, 0.085], [0.05, 0.33, 0.06], [0.16, 0.42, 0.0], [0.34, 0.45, -0.04], [0.54, 0.43, -0.05]], 0.05, blueTube, 64); tube([[0.1, 0.4, 0.0], [-0.1, 0.46, -0.03], [-0.34, 0.44, -0.06], [-0.5, 0.42, -0.06]], 0.036, blueTube); // to both lungs
  for (const [y0, y1] of [[0.17, 0.27], [0.1, 0.12]]) tube([[0.3, y0, -0.05], [0.42, y1, -0.06], [0.55, y1 + 0.01, -0.06]], 0.032, redTube, 24); // and back from them
  const flaps = [[-0.185, 0, 0], [0.2, 0.005, 0]].flatMap(([x, y]) => [-1, 1].map((s) => { const g = new THREE.Group(), f = mesh(new THREE.SphereGeometry(0.03, 18, 12), valve, -s * 0.024, -0.004, 0.02); f.scale.set(1, 0.22, 1.1); g.position.set(x + s * 0.05, y, 0.0); g.add(f); g.userData.s = s; big.add(g); return g; }));
  const stand = metal('#b9c0c9'); root.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.66, 20), stand, HX - 0.02, TOP + 0.32, -0.22), mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.05, 44), wood('#b9803f'), HX - 0.02, TOP + 0.025, -0.16));
  /* its blood: blue half (short of oxygen) in and to the lungs, red half (full of oxygen) back and out. Real blood is always red */
  const TRIP = [spline([[-0.25, 0.62, 0.02], [-0.24, 0.35, 0.03], [-0.22, 0.12, 0.05], [-0.185, 0, 0.05], [-0.1, -0.2, 0.05], [-0.06, -0.12, 0.07], [-0.04, 0.12, 0.14], [0.05, 0.33, 0.12], [0.16, 0.43, 0.06], [0.34, 0.46, 0.02], [0.53, 0.44, 0.01]]), spline([[0.55, 0.28, -0.02], [0.42, 0.26, -0.01], [0.28, 0.17, 0.03], [0.2, 0.08, 0.05], [0.2, 0, 0.05], [0.2, -0.24, 0.05], [0.14, -0.1, 0.03], [0.07, 0.18, -0.06], [0.0, 0.42, -0.04], [-0.06, 0.56, -0.05], [0.04, 0.72, -0.05], [0.19, 0.67, -0.09], [0.25, 0.5, -0.16]])];
  const NC = 18, cells = new THREE.InstancedMesh(new THREE.SphereGeometry(0.017, 14, 10), new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.6 }), NC * 2); cells.frustumCulled = false; big.add(cells); for (let i = 0; i < NC * 2; i++) cells.setColorAt(i, col.set(i < NC ? '#8fb2ff' : '#ff8a8f'));
  const hero = mesh(new THREE.SphereGeometry(0.036, 24, 18), new THREE.MeshPhysicalMaterial({ color: '#ffc91f', emissive: '#ff9d00', emissiveIntensity: 0.35, roughness: 0.25, clearcoat: 1 })); hero.visible = false; big.add(hero); let trip = -1, tripTo = 0; // the drop followed in the story
  /* a sheet of paper rolled into a tube: the first stethoscope */
  const roll = new THREE.Group(), leafMat = matte('#fff6df', 0.9); leafMat.side = THREE.DoubleSide; const rolled = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.5, 40, 1, true).rotateX(Math.PI / 2), leafMat, 0, 0, 0.25), lines = matte('#8a7a66', 0.9); roll.add(rolled, box(0.012, 0.012, 0.5, lines, 0.03, 0.07, 0.25, 0.004), mesh(new THREE.TorusGeometry(0.076, 0.006, 8, 36), lines, 0, 0, 0.13), mesh(new THREE.TorusGeometry(0.076, 0.006, 8, 36), lines, 0, 0, 0.37)); roll.position.set(KX + 0.07, TOP + 1.12, 0.27); roll.rotation.set(0.15, 0.55, 0); roll.visible = false; root.add(roll); let rollGoal = 0, rollNow = 0;
  /* one light for every beat in the last few seconds: slow makes gaps, fast makes a crowd */
  const strip = box(2.3, 0.22, 0.05, '#ffffff', 0, TOP + 0.13, 0.68, 0.03); root.add(strip); const pips = Array.from({ length: 24 }, () => { const p = mesh(new THREE.SphereGeometry(0.05, 18, 14), red, 0, TOP + 0.13, 0.72); p.scale.z = 0.5; p.visible = false; root.add(p); return { p, age: 99 }; });
  let mode = 'sleep', rate = 85, phase = 0, beat = 9, flow = 0, stride = 0, pace = 0, next = 0, doze = 1, second = false, breath = 0, ran = false, first = true;
  function set(m, tale) { if (!tale) { trip = -1; rollGoal = 0; } if (m === mode && !first) return; first = false; mode = m; sound.pop(m === 'run' ? 1.4 : m === 'walk' ? 1.1 : 0.8); talk.reset(); talk.hurry(); talk.speak({ run: 'Run, run, run! What will the heart do?', walk: 'A little walk. Is the heart faster now?', sleep: ran ? 'Time to rest. Will the heart slow down?' : 'Shh, resting. The heart still beats!' }[m]); if (m === 'run') ran = true; }
  const hit = touchBox(3, 2.1, 0.9, 0, TOP + 1.05, 0.05); root.add(hit);
  return {
    root, name: 'My heart', color: '#ff9fa6', hello: 'Look, a heart! The big one is cut open. What happens when we run? Press Run!',
    ask: ['Can you feel your own heart? Put a hand on your chest.', 'Is it beating fast or slow?', 'Why do you think it speeds up?'],
    home: 'Roll a sheet of paper into a tube, put it on someone’s chest and listen, as the first stethoscope did. Then dance to one song and listen again.',
    science: 'The heart is a muscle with four chambers and works as two pumps side by side. The right side (on our left as we look at it) sends blood to the lungs, where it picks up oxygen and gives off carbon dioxide. The left side has thicker walls and pumps that blood to the whole body. Pictures show blood that is low in oxygen as blue, but real blood is always red: bright red with oxygen, dark red without. A child of four rests at very roughly 80 to 120 beats a minute, and running can take it well above 150, because working muscles need more oxygen.',
    names: [['Heart', [KX + 0.42, TOP + 1.42, 0.3]], ['Lungs', [KX - 0.44, TOP + 1.42, 0.3]], ['From body', [HX - 0.42, HY + 0.93, 0]], ['To lungs', [HX + 0.72, HY + 0.68, 0]], ['To body', [HX + 0.56, HY + 0.94, 0]]],
    next: () => (mode === 'run' ? (rate > 155 ? 'sleep' : null) : mode === 'sleep' && ran && rate > 98 ? null : 'run'),
    show: () => [new THREE.Vector3(KX + 0.05, TOP + 1.12, 0.2)],
    view: { at: [0, 1.44, 0], w: 3.4, h: 2.4, pitch: 0.12 },
    facts: ['Your heart is a pump. It pushes blood all around your body, day and night!', 'Air has oxygen in it, and your muscles need it. When you run, the heart pumps faster to bring them more.', 'Your heart is about as big as your fist. Make a fist and look!', 'The pink bags are lungs. They fill with air when you breathe in.', 'We paint some blood blue, to show it needs oxygen. Real blood is always red!'],
    story: [
      { say: 'This is the story of one little drop of blood. Look, we painted it gold!', do() { set('sleep', true); trip = 0; tripTo = 0.16; }, hold: 2.5, see: { at: [HX, HY + 0.05, 0], w: 1.7, h: 1.75, pitch: 0.1 } },
      { say: 'It comes back from your legs and toes. It gave them all its oxygen, the part of air you need.', do() { tripTo = 0.3; }, hold: 3 },
      { say: 'The right side of the heart squeezes. Thump! Off it goes, to the lungs.', do() { tripTo = 1; }, hold: 3.5, see: { at: [HX, HY + 0.1, 0], w: 1.3, h: 1.3, pitch: 0.1 } },
      { say: 'You breathe in, and the lungs fill with air. There the drop picks up new oxygen.', hold: 3, see: { at: [KX, TOP + 1.2, 0], w: 1.2, h: 1.1, pitch: 0.1 } },
      { say: 'Then back to the heart! The left side is extra strong. It pushes the drop out to your whole body.', do() { trip = Math.max(trip, 1); tripTo = 2; }, hold: 4.5, see: { at: [HX, HY + 0.1, 0], w: 1.5, h: 1.5, pitch: 0.1 } },
      { say: 'When you run, your muscles want more oxygen. So the heart beats faster, and faster!', do() { set('run', true); }, hold: 5.5, see: null },
      { say: 'Long ago, in 1816, a doctor named René Laennec wanted to hear a heart better.', do() { set('sleep', true); rollGoal = 1; }, hold: 2.5, see: { at: [KX + 0.05, TOP + 1.2, 0.1], w: 1.3, h: 1.2, pitch: 0.14 } },
      { say: 'He rolled some paper into a tube, and put his ear to it. Thump, thump! The first stethoscope!', hold: 3 },
      { say: 'Your heart is working right now. Put your hand on your chest. Can you feel it?', do() { rollGoal = 0; }, hold: 3, see: null },
    ],
    actions: [
      { id: 'sleep', label: 'Rest', icon: '<path d="M27 24A13 13 0 1 1 17 6a11 11 0 0 0 10 18z" fill="#ffe08a"/><path d="M27 6h8l-8 8h8" stroke-width="3"/>', run: () => set('sleep') },
      { id: 'walk', label: 'Walk', icon: '<circle cx="20" cy="7" r="4" fill="#c98a5e"/><path d="M20 13v11l-5 11M20 24l5 11M13 20l7-5 6 5" stroke-width="4"/>', run: () => set('walk') },
      { id: 'run', label: 'Run', icon: '<circle cx="25" cy="7" r="4" fill="#c98a5e"/><path d="M23 13l-5 10 7 4-3 9M18 23l-4 6H6M12 16l6-4 6 3 6 3" stroke-width="4"/>', run: () => set('run') },
    ],
    get state() { return { mode, rate: Math.round(rate) }; },
    leave() { trip = -1; rollGoal = 0; mode = 'sleep'; ran = false; first = true; talk.reset(); },
    tap(ray) { if (ray.intersectObject(hit)[0]) set({ sleep: 'run', walk: 'run', run: 'sleep' }[mode]); },
    update(dt, t, active) {
      talk.tick(dt); const M = MOVES[mode]; rate += (M.rate - rate) * (1 - Math.exp(-dt / (M.rate > rate ? 2.6 : 4))); pace += (M.pace - pace) * (1 - Math.exp(-4 * dt)); doze += ((mode === 'sleep' ? 1 : 0) - doze) * (1 - Math.exp(-4 * dt));
      phase += (dt * rate) / 60; beat += dt;
      if (phase >= 1) { phase -= 1; beat = 0; second = false; const p = pips[next++ % 24]; p.age = 0; p.p.visible = true; if (active) sound.lub(1); }
      const gap = Math.min(0.3, (60 / rate) * 0.36); if (!second && beat > gap) { second = true; if (active) sound.lub(1.35); }
      const push = Math.exp(-(((beat - 0.07) / 0.07) ** 2)), pop = 0.6 * Math.exp(-(((beat - gap) / 0.06) ** 2)); heart.scale.setScalar(1.12 - 0.2 * push + 0.06 * pop);
      const sq = 1.22 * (1 - 0.055 * push + 0.015 * pop); big.scale.set(sq, sq * (1 + 0.02 * push), sq); flaps.forEach((f) => (f.rotation.z = f.userData.s * (0.95 - 0.95 * S(push, 0.05, 0.5)))); // the valves shut as it squeezes, so blood goes only one way
      for (let i = 0; i < NC * 2; i++) { const k = (flow * 0.62 + (i % NC) / NC) % 1; TRIP[i < NC ? 0 : 1].getPointAt(k, pv); const z = S(k, 0, 0.04) * (1 - S(k, 0.96, 1)); cells.setMatrixAt(i, m4.makeScale(z, z, z).setPosition(pv)); } cells.instanceMatrix.needsUpdate = true;
      hero.visible = trip >= 0 && trip < 1.99; if (hero.visible) { trip = Math.min(tripTo, trip + dt * (0.04 + 2.1 * Math.exp(-beat * 7)) * 0.75); const j = trip >= 1 ? 1 : 0; TRIP[j].getPointAt(Math.min(0.999, trip - j), pv); hero.position.copy(pv); hero.position.z += 0.035; }
      rollNow += (rollGoal - rollNow) * (1 - Math.exp(-5 * dt)); roll.visible = rollNow > 0.02; roll.scale.setScalar(Math.max(0.01, rollNow));
      flow += dt * (0.05 + 2.1 * Math.exp(-beat * 7)) * 0.42; // blood surges with each push
      for (let i = 0; i < NB * 2; i++) { const k = (flow + (i % NB) / NB) % 1; loops[i < NB ? 0 : 1].getPointAt(k, pv); blood.setMatrixAt(i, m4.makeTranslation(pv.x, pv.y, pv.z)); blood.setColorAt(i, col.set(k < 0.5 ? '#ff1f3a' : DRIP)); } blood.instanceMatrix.needsUpdate = blood.instanceColor.needsUpdate = true;
      for (const p of pips) { p.age += dt; p.p.position.x = 1.05 - p.age * 0.46; if (p.p.position.x < -1.07) p.p.visible = false; const s = 1 + 0.5 * Math.exp(-p.age * 9); p.p.scale.set(s, s, 0.5); }
      breath += dt * (0.32 + ((rate - 80) / 90) * 0.55) * TAU; const air = 1 + 0.1 * Math.sin(breath); lungs.forEach((l) => l.scale.set(0.82 * air, 1.75 * (0.97 + 0.03 * air), 0.8 * air)); chest.scale.set(air * 0.03 + 0.97, 1, 0.7 + 0.03 * air);
      stride += dt * pace * TAU * 0.6; const go = pace / 3.1; kid.position.y = TOP + 0.07 + Math.abs(Math.sin(stride)) * 0.13 * go;
      for (const { arm, fore, leg, shin, s } of limbs) { const w = Math.sin(stride) * s; leg.rotation.x = -w * 0.75 * go - 0.15 * go; shin.rotation.x = Math.max(0, w) * 1.3 * go + 0.1 * go; arm.rotation.x = w * 0.9 * go; fore.rotation.x = -1.35 * go; }
      head.rotation.z = 0.2 * doze + Math.sin(stride) * 0.03 * go; const blink = Math.max(doze > 0.5 && !first ? 0.92 : 0, Math.max(0, 1 - Math.abs((t % 4) - 2) * 14)); eyes.forEach((e) => (e.scale.y = 1.2 * (1 - 0.9 * blink)));
      if (!active) return;
      if (mode === 'run' && rate > 155) talk.remark('fast', 'Thump thump thump! Running makes the heart go fast!'); if (mode === 'walk' && Math.abs(rate - 115) < 5) talk.remark('mid', 'Walking makes it a little faster.');
      if (mode === 'sleep' && ran && rate < 92) talk.remark('slow', 'Thump, thump. Nice and slow again. Now feel your own heart!');
    },
  };
}
