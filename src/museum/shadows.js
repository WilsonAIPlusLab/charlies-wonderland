import * as THREE from 'three';
import { box, matte, mesh, metal, table, touchBox, wood } from './things.js';

// A real light and a real shadow. The lamp is level with the table, so shadows stand on the table and grow upwards.
// During the story thin rays are drawn as well: each one stops at the toy or goes on to the cloth, just as light does.
const TOP = 0.7, SCREEN = -0.8, LAMP = 1.95, NEAR = 1.1, FAR = -0.35, BEAM = TOP + 0.05, S = THREE.MathUtils.smoothstep;
const PUPPETS = [
  { name: 'dinosaur', color: '#6cb85c', dark: '#3f8a3c', eye: [0.215, 0.515, 0.018], stripes: [[-0.22, 0.125], [-0.12, 0.19], [-0.03, 0.225], [0.05, 0.25]],
    pts: [[-0.46, 0.17], [-0.34, 0.13], [-0.22, 0.16], [-0.12, 0.26], [0, 0.31], [0.08, 0.38], [0.1, 0.49], [0.14, 0.56], [0.22, 0.58], [0.32, 0.545], [0.35, 0.5], [0.33, 0.475], [0.23, 0.465], [0.31, 0.445], [0.3, 0.42], [0.21, 0.41], [0.18, 0.35], [0.25, 0.33], [0.27, 0.28], [0.235, 0.285], [0.22, 0.305], [0.17, 0.3], [0.14, 0.2], [0.13, 0.11], [0.16, 0.03], [0.21, 0.02], [0.2, 0], [0.09, 0], [0.07, 0.08], [0.04, 0.13], [-0.02, 0.12], [-0.05, 0.05], [0, 0.02], [-0.01, 0], [-0.12, 0], [-0.12, 0.07], [-0.16, 0.11], [-0.28, 0.09], [-0.4, 0.13]] },
  { name: 'bunny', color: '#e8a0b8', dark: '#b9607f', eye: [0.155, 0.385, 0.017], stripes: [[0.055, 0.56], [0.06, 0.51]],
    pts: [[-0.2, 0], [-0.22, 0.1], [-0.27, 0.12], [-0.28, 0.18], [-0.22, 0.2], [-0.17, 0.27], [-0.08, 0.31], [0.02, 0.33], [0.05, 0.4], [0.02, 0.5], [0, 0.6], [0.03, 0.66], [0.07, 0.62], [0.1, 0.52], [0.12, 0.46], [0.13, 0.55], [0.17, 0.63], [0.2, 0.6], [0.19, 0.5], [0.17, 0.44], [0.22, 0.4], [0.25, 0.35], [0.23, 0.3], [0.17, 0.27], [0.15, 0.2], [0.13, 0.1], [0.17, 0.04], [0.16, 0], [0.06, 0], [0.04, 0.08], [0, 0.06], [0.01, 0]] },
  { name: 'rocket', color: '#4b97e2', dark: '#e0463c', eye: [0, 0.4, 0.045], smooth: false, stripes: [[0, 0.17], [0, 0.24]],
    pts: [[-0.2, 0.02], [-0.19, 0.14], [-0.1, 0.25], [-0.105, 0.38], [-0.09, 0.48], [-0.055, 0.57], [0, 0.65], [0.055, 0.57], [0.09, 0.48], [0.105, 0.38], [0.1, 0.25], [0.19, 0.14], [0.2, 0.02], [0.1, 0.09], [0.06, 0.09], [0.07, 0.03], [0.035, 0.055], [0, 0], [-0.035, 0.055], [-0.07, 0.03], [-0.06, 0.09], [-0.1, 0.09]] },
];
const outline = (s) => (s.smooth === false ? s.pts.map(([x, y]) => new THREE.Vector2(x, y)) : new THREE.SplineCurve([...s.pts, s.pts[0]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(s.pts.length * 6).slice(0, -1));
const inside = (q, x, y) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if (q[i].y > y !== q[j].y > y && x < ((q[j].x - q[i].x) * (y - q[i].y)) / (q[j].y - q[i].y) + q[i].x) c = !c; return c; };

export function createShadows({ sound, say, small }) {
  const root = new THREE.Group(), frame = wood('#b97f45'); root.add(table(3.1, 3.1, TOP, 0.65));
  root.add(box(3, 2.16, 0.05, matte('#fffaf0', 1, 'cloth'), 0, TOP + 1.08, SCREEN - 0.03, 0.02), box(3.24, 0.1, 0.13, frame, 0, TOP + 2.2, SCREEN, 0.03), box(3.1, 0.07, 0.14, frame, 0, TOP + 0.02, SCREEN - 0.02, 0.02));
  for (const s of [-1, 1]) root.add(box(0.1, 2.25, 0.13, frame, s * 1.5, TOP + 1.12, SCREEN, 0.03), mesh(new THREE.SphereGeometry(0.075, 28, 20), frame, s * 1.5, TOP + 2.32, SCREEN));

  /* flashlight */
  const torch = new THREE.Group(), yellow = Object.assign(matte('#ffb91f', 0.4), { emissive: new THREE.Color('#ffa010'), emissiveIntensity: 0.22 }), black = matte('#23252e', 0.6), chrome = metal('#dfe5ea'), glow = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
  const grip = Object.assign(matte('#c9820c', 0.6), { emissive: new THREE.Color('#8a5200'), emissiveIntensity: 0.25 }), turn = (pts, m) => { const c = mesh(new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)).sort((a, b) => a.y - b.y), 44).rotateX(Math.PI / 2), m); c.castShadow = false; torch.add(c); };
  turn([[0.001, 0.52], [0.06, 0.52], [0.078, 0.5], [0.08, 0.2], [0.09, 0.17], [0.125, 0.07], [0.135, 0.05]], yellow); turn([[0.137, 0.075], [0.143, 0.05], [0.143, 0.005], [0.12, 0]], chrome); turn([[0.12, 0.004], [0.001, 0.012]], glow);
  for (let i = 0; i < 5; i++) turn([[0.079, 0.27 + i * 0.045], [0.086, 0.28 + i * 0.045], [0.079, 0.29 + i * 0.045]], grip);
  const knob = box(0.045, 0.025, 0.09, black, 0, 0.088, 0.21, 0.01); knob.castShadow = false; torch.add(knob); torch.position.set(0, TOP + 0.15, LAMP); root.add(torch);
  const lamp = new THREE.SpotLight('#ffe9b8', 0, 0, 0.6, 0.12, 0);
  lamp.position.set(0, BEAM, LAMP - 0.02); lamp.target.position.set(0, TOP + 0.85, SCREEN);
  lamp.castShadow = true; lamp.shadow.mapSize.setScalar(small ? 1024 : 2048); lamp.shadow.camera.near = 0.3; lamp.shadow.camera.far = 6; lamp.shadow.bias = -0.0015; lamp.shadow.radius = 3;
  root.add(lamp, lamp.target);

  /* wooden puppets with a hole for an eye, so a spot of light comes through it */
  const toy = new THREE.Group(), hit = touchBox(0.9, 0.8, 0.5, 0, 0.3, 0), edges = PUPPETS.map(outline);
  const puppets = PUPPETS.map((s, i) => {
    const g = new THREE.Group(), shape = new THREE.Shape(edges[i]); shape.holes.push(new THREE.Path().absarc(s.eye[0], s.eye[1], s.eye[2], 0, Math.PI * 2, true));
    g.add(mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3 }).translate(0, 0, -0.011), matte(s.color, 0.65, 'wood')));
    const mark = matte(s.dark, 0.6); s.stripes.forEach(([x, y]) => { const m = s.name === 'rocket' ? box(0.16, 0.028, 0.044, mark, x, y, 0, 0.008) : mesh(new THREE.CapsuleGeometry(0.012, 0.05, 6, 12), mark, x, y, 0); m.scale.z = s.name === 'rocket' ? 1 : 1.75; m.rotation.z = s.name === 'dinosaur' ? 0.5 : 0; g.add(m); });
    if (s.name === 'rocket') { const ring = mesh(new THREE.TorusGeometry(s.eye[2] + 0.008, 0.012, 10, 36), chrome, s.eye[0], s.eye[1], 0.012); g.add(ring); }
    g.visible = !i; toy.add(g); return g;
  });
  toy.add(box(0.54, 0.035, 0.18, wood('#d9ab6c'), 0, 0, 0, 0.012), hit); toy.position.set(0, TOP + 0.017, 0.2); root.add(toy);

  /* rays, drawn during the story */
  const RAYS = 27, rays = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0045, 0.0045, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: '#ffd75e', transparent: true, opacity: 0, depthWrite: false }), RAYS), from = new THREE.Vector3(0, BEAM, LAMP - 0.04), to = new THREE.Vector3(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), unit = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), size = new THREE.Vector3(1, 1, 1);
  rays.frustumCulled = false; rays.raycast = () => {}; root.add(rays); let rayGoal = 0;

  /* a sundial with its own sun, put up during the story: colors that show in the dark */
  const flat = (c) => new THREE.MeshBasicMaterial({ color: c }), dial = new THREE.Group(), disc = (r, h, c, y) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64), flat(c)); m.position.y = y; dial.add(m); return m; };
  disc(0.78, 0.09, '#a5835a', 0); disc(0.74, 0.1, '#e8cf9f', 0.002);
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI, m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.004, 0.014), flat('#8b6a42')); m.position.set(Math.cos(a) * 0.62, 0.054, Math.sin(a) * 0.62); m.rotation.y = -a; dial.add(m); }
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.3, 16), flat('#7a4a2a')); stick.position.y = 0.2; const dark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), flat('#4a3c46')); dark.position.y = 0.056;
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 36, 24), flat('#ffc62e')); dial.add(stick, dark, sun); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, m = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.045, 4, 8), sun.material); m.position.set(Math.sin(a) * 0.165, Math.cos(a) * 0.165, 0); m.rotation.z = -a; sun.add(m); }
  dial.position.set(0, TOP + 0.62, 0.9); dial.rotation.x = 0.32; dial.visible = false; root.add(dial); let dialGoal = 0, dialNow = 0, hour = 0.12, hourGoal = 0.12;

  const goal = new THREE.Vector2(0, 0.2), p = new THREE.Vector3(), grab = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(TOP + 0.2)), tag = new THREE.Vector3();
  let which = 0, hop = 1, told = '', holding = false, lampOn = true, power = 1, seen = new Set();
  const on = (ray) => ray.ray.intersectPlane(plane, p) && p.sub(root.position);
  const place = (x, z) => { goal.y = THREE.MathUtils.clamp(z, FAR, NEAR); const side = 0.9 * ((LAMP - goal.y) / (LAMP - FAR)); goal.x = THREE.MathUtils.clamp(x, -side, side); };
  const tellSize = () => { const s = goal.y > 0.75 ? 'big' : goal.y < 0 ? 'small' : ''; if (s) seen.add(s); if (s && s !== told) say(s === 'big' ? 'Close to the light, the shadow is big!' : 'Far from the light, the shadow is small!'); told = s; };
  const swap = (i) => { puppets[which].visible = false; which = i % puppets.length; puppets[which].visible = true; hop = 0; };
  const shine = (yes) => { lampOn = yes; };
  const grows = () => (LAMP - SCREEN) / (LAMP - toy.position.z);

  return {
    root, name: 'Shadows', color: '#3b3a78', dark: true, hello: 'A flashlight and a wooden toy! Press Big shadow, and watch the wall!',
    ask: ['Where did the shadow come from?', 'How can you make it bigger?', 'Where does it go when the light is off?', 'Why is there a bright dot for the eye?'],
    home: 'Turn off the lights and shine a flashlight at the wall. Make animals with your hands. On a sunny day, draw around your shadow with chalk in the morning, and again at noon.',
    science: 'Light travels in straight lines, so something solid leaves a dark region behind it: a shadow. Close to a small lamp the toy blocks a wider part of the spreading beam, so its shadow is larger. The light here and the shadow on the cloth are worked out the same way. The sun is so far away that its rays are almost parallel, so outdoors the length of a shadow depends on how high the sun is: long in the morning and late afternoon, shortest around noon. Egyptian workers marked the hours with sundials more than 3,200 years ago.',
    show: () => [toy.position.clone().setY(TOP + 0.3), toy.position.clone().set(0, TOP + 0.3, goal.y > 0.4 ? FAR : NEAR)],
    names: [['Flashlight', () => (dialNow > 0.3 ? null : tag.set(0.42, TOP + 0.02, LAMP + 0.05))], ['Toy', () => (dialNow > 0.3 ? null : tag)?.copy(toy.position).add(p.set(-0.52, 0.12, 0.05))], ['Shadow', () => (dialNow > 0.3 || power < 0.5 ? null : tag.set(toy.position.x * grows() + (grows() > 2.4 ? 0.95 : 0.5 * grows() + 0.12), TOP + 0.3 * Math.min(2.4, grows()), SCREEN + 0.05))]],
    next: () => (!lampOn ? 'light' : hop < 1 || Math.abs(toy.position.z - goal.y) > 0.05 ? null : !seen.has('big') ? 'big' : !seen.has('small') ? 'small' : !seen.has('dark') ? 'light' : 'toy'),
    view: { at: [0, 1.42, 0.5], w: 3.3, h: 3.3, pitch: 0.36 },
    icon: '<circle cx="20" cy="20" r="16" fill="#ffe9a8"/><path d="M13 32c-4-6 0-12 4-13-3-7-3-12-1-13s4 5 4 11c0-6 2-12 4-11s2 6-1 13c4 1 8 7 4 13z" fill="#2a1d1f"/>',
    facts: ['The wooden toy stops the light. Behind the toy it stays dark. That dark shape is the shadow!', 'Close to the light, the toy blocks more light. That makes a bigger shadow!', 'The eye is a hole. Light goes through it, so there is a bright dot in the shadow.', 'Outside, the sun makes your shadow. It is long in the morning and short in the middle of the day.'],
    story: [
      { say: 'This is the story of a dark shape that can follow you around.', do() { swap(1); shine(true); told = ''; place(0, 0.2); rayGoal = 0; dialGoal = 0; }, hold: 2, see: { at: [0, 1.4, 0], w: 2.7, h: 2.3, pitch: 0.2 } },
      { say: 'Light travels in straight lines. It zooms out of the flashlight, all the way to the cloth.', do() { rayGoal = 1; sound.whoosh(0.4); }, hold: 3, see: { at: [0.1, 1.25, 0.6], w: 3.1, h: 2.7, pitch: 0.62 } },
      { say: 'But light cannot go through a wooden toy! It stops. Behind the toy there is a dark place: a shadow.', hold: 3 },
      { say: 'Near the light, the toy blocks more of it. Look how big the shadow grows!', do() { place(0, NEAR); sound.pop(0.7); }, hold: 3.5 },
      { say: 'Far from the light, it blocks only a little. The shadow is small.', do() { place(0, FAR); sound.pop(1.4); }, hold: 3 },
      { say: 'Outside, the sun is our light. In the morning it is low, and shadows are long.', do() { rayGoal = 0; dialGoal = 1; hour = hourGoal = 0.09; }, hold: 3, see: { at: [0, 1.62, 0.9], w: 2.5, h: 1.75, pitch: 0.42 } },
      { say: 'In the middle of the day the sun is high, and shadows are short. Then they grow long again.', do() { hourGoal = 0.5; }, hold: 4 },
      { say: 'More than three thousand years ago, people in Egypt told the time with a stick and its shadow. Clever!', do() { hourGoal = 0.9; }, hold: 4 },
      { say: 'And when there is no light at all, the shadow is gone. Click!', do() { dialGoal = 0; place(0, 0.2); setDark(); }, hold: 2.5, see: null },
      { say: 'Light on, and it is back! Where is your shadow right now?', do() { shine(true); sound.click(); }, hold: 2 },
    ],
    actions: [
      { id: 'big', label: 'Big shadow', icon: '<path d="M8 32 32 8M17 7h16v16M7 19v14h14" stroke-width="4"/>', run() { place(0, NEAR); tellSize(); sound.pop(0.7); } },
      { id: 'small', label: 'Small shadow', icon: '<path d="M5 35l12-12M7 22h11v11M35 5 23 17M22 7v11h11" stroke-width="4"/>', run() { place(0, FAR); tellSize(); sound.pop(1.4); } },
      { id: 'light', label: 'Light', icon: '<path d="M12 5h16v7l-4 6v17h-8V18l-4-6z" fill="#ffc62e"/><path d="M12 12h16M20 22v5"/>', run() { shine(!lampOn); if (lampOn) seen.add('dark'); sound.click(); say(lampOn ? 'Light on! Look, the shadow is back.' : 'Light off. Where did the shadow go?'); } },
      { id: 'toy', label: 'New toy', icon: '<path d="M20 3c6 5 8 12 7 20l5 5v7l-7-4H15l-7 4v-7l5-5c-1-8 1-15 7-20z" fill="#3d8fe0"/><circle cx="20" cy="16" r="3.500" fill="#fff"/>', run() { swap(which + 1); sound.pop(); say(`A ${PUPPETS[which].name}! Look at its shadow.`); } },
    ],
    toy, lamp,
    down(ray) { if (on(ray)) { holding = true; grab.set(goal.x - p.x, goal.y - p.z); } },
    move(ray) { if (holding && on(ray)) place(p.x + grab.x, p.z + grab.y); },
    up() { if (holding) { holding = false; tellSize(); } },
    tap(ray) { if (ray.intersectObject(hit)[0]) { hop = 0; sound.pop(); } },
    leave() { rayGoal = dialGoal = 0; holding = false; shine(true); seen.clear(); },
    update(dt, t, active, dim) {
      const e = 1 - Math.exp(-9 * dt), telling = document.body.classList.contains('telling'); if (!telling) rayGoal = dialGoal = 0;
      toy.position.x += (goal.x - toy.position.x) * e; toy.position.z += (goal.y - toy.position.z) * e;
      hop = Math.min(1, hop + dt * 2.2); toy.position.y = TOP + 0.017 + Math.sin(hop * Math.PI) * 0.16;
      power += ((lampOn ? 1 : 0) - power) * Math.min(1, dt * 16); glow.color.setScalar(0.15 + 0.85 * power);
      lamp.intensity = 4.2 * dim * power;
      lamp.shadow.autoUpdate = dim > 0.02; // costs nothing while nobody is looking
      const o = (rays.material.opacity += (rayGoal * power * 0.75 - rays.material.opacity) * (1 - Math.exp(-4 * dt))); rays.visible = o > 0.01;
      if (rays.visible) for (let i = 0; i < RAYS; i++) {
        to.set(((i % 9) - 4) * 0.3, TOP + [0.28, 0.75, 1.3][Math.floor(i / 9)], SCREEN + 0.03); const k = (from.z - toy.position.z) / (from.z - to.z), x = from.x + (to.x - from.x) * k - toy.position.x, y = from.y + (to.y - from.y) * k - toy.position.y;
        if (inside(edges[which], x, y)) to.lerpVectors(from, to, k - 0.004); unit.subVectors(to, from); size.z = unit.length(); rays.setMatrixAt(i, m4.compose(from, q4.setFromUnitVectors(Z, unit.normalize()), size)); size.z = 1;
      }
      if (rays.visible) rays.instanceMatrix.needsUpdate = true;
      dialNow += (dialGoal - dialNow) * (1 - Math.exp(-5 * dt)); dial.visible = dialNow > 0.01;
      if (dial.visible) {
        dial.scale.setScalar(Math.max(0.001, S(dialNow, 0, 1))); hour += Math.max(-0.16 * dt, Math.min(0.16 * dt, hourGoal - hour)); const a = Math.PI * hour, h = Math.sin(a), c = -Math.cos(a);
        sun.position.set(c * 0.98, 0.08 + h * 0.66, -0.34); sun.rotation.z = t * 0.3; dark.rotation.y = Math.atan2(-c * 0.98, 0.34); dark.scale.set(0.045, 1, Math.min(0.7, 0.08 + 0.11 / Math.max(0.12, h)));
      }
    },
  };
  function setDark() { shine(false); sound.click(); }
}
