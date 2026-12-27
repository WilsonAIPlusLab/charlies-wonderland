import * as THREE from 'three';
import { box, card, glass, matte, mesh, metal, table, touchBox, water, wood } from './things.js';

// Gravity pulls the car down the ramp; rubbing slows it on the flat. A higher ramp really does send it farther.
const TOP = 0.55, FOOT = -0.65, LONG = 1.5, START = 1.27, G = 3.2, RUB = 0.98, RUB_RAMP = 0.15, STEP = 0.52;
const HEIGHTS = [0.32, 0.65, 1];
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five'], TINTS = ['#ffe39a', '#ffc9a3', '#ffb3c4', '#cdbcf5', '#a9d8f7'];

export function createRamp({ sound, say }) {
  const root = new THREE.Group();
  root.add(table(4.7, 1.3, TOP));
  TINTS.forEach((c, i) => {
    root.add(box(STEP - 0.02, 0.012, 0.8, c, FOOT + (i + 0.5) * STEP, TOP + 0.005, 0, 0.005));
    const n = card(0.34, 0.34, (g, w, h) => { g.font = '700 210px "Fredoka Variable", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2a1d1f'; g.fillText(i + 1, w / 2, h * 0.56); });
    n.rotation.x = -Math.PI / 2; n.position.set(FOOT + (i + 0.5) * STEP, TOP + 0.0135, 0.2); root.add(n);
  });
  /* a wooden ramp with side rails, planks across and a trestle underneath */
  const ramp = new THREE.Group(), plank = wood('#e0a552', 0.55), rail = matte('#d8433b', 0.4), beech = wood('#b9793f', 0.7); ramp.position.set(FOOT, TOP + 0.012, 0);
  ramp.add(box(LONG, 0.05, 0.56, plank, -LONG / 2, -0.025, 0, 0.012));
  for (const s of [-1, 1]) ramp.add(box(LONG + 0.02, 0.085, 0.045, rail, -LONG / 2, 0.02, s * 0.27, 0.02), mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 14).rotateX(Math.PI / 2), metal(), -0.09, 0.025, s * 0.294), mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 14).rotateX(Math.PI / 2), metal(), -LONG + 0.09, 0.025, s * 0.294));
  for (const x of [-0.35, -0.75, -1.15]) ramp.add(box(0.07, 0.035, 0.5, beech, x, -0.062, 0, 0.01));
  const legs = [-1, 1].map((s) => { const l = mesh(new THREE.BoxGeometry(0.075, 1, 0.075).translate(0, 0.5, 0), beech, 0, TOP, s * 0.2); root.add(l); return l; });
  const brace = box(0.05, 0.06, 0.42, beech, 0, 0, 0, 0.015); root.add(brace);
  root.add(ramp);

  /* a little tin car: a side view with wheel arches, cut out and rounded off */
  const car = new THREE.Group(), red = matte('#e0263c', 0.3), dark = matte('#2b2528', 0.8), chrome = metal('#e4e8ec', 0.18), shade = matte('#243247', 0.2), wheels = [];
  const side = new THREE.Shape(); side.moveTo(-0.19, 0.052); side.lineTo(-0.178, 0.052); side.absarc(-0.11, 0.055, 0.068, Math.PI, 0, true); side.lineTo(0.042, 0.052); side.absarc(0.11, 0.055, 0.068, Math.PI, 0, true); side.lineTo(0.196, 0.052);
  side.quadraticCurveTo(0.207, 0.1, 0.185, 0.128); side.quadraticCurveTo(0.13, 0.147, 0.075, 0.15); side.lineTo(-0.16, 0.152); side.quadraticCurveTo(-0.2, 0.145, -0.196, 0.1); side.closePath();
  const cab = new THREE.Shape(); cab.moveTo(-0.14, 0.145); cab.lineTo(0.085, 0.145); cab.quadraticCurveTo(0.05, 0.22, 0.02, 0.226); cab.lineTo(-0.08, 0.228); cab.quadraticCurveTo(-0.12, 0.222, -0.14, 0.145);
  const slab = (s, d, m, b = 0.014) => mesh(new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelSize: b * 0.7, bevelThickness: b, bevelSegments: 4, curveSegments: 14 }).translate(0, 0, b - d / 2), m);
  car.add(slab(side, 0.205, red), slab(cab, 0.172, shade), box(0.12, 0.016, 0.16, red, -0.032, 0.239, 0, 0.007), box(0.018, 0.09, 0.166, red, -0.036, 0.19, 0, 0.004), box(0.016, 0.022, 0.2, chrome, 0.203, 0.07, 0, 0.007), box(0.016, 0.022, 0.2, chrome, -0.2, 0.07, 0, 0.007));
  for (const z of [-0.066, 0.066]) car.add(mesh(new THREE.SphereGeometry(0.021, 18, 12).scale(0.5, 1, 1), matte('#fff3c4', 0.2), 0.194, 0.113, z), mesh(new THREE.SphereGeometry(0.014, 14, 10).scale(0.5, 1, 1), matte('#8d1420', 0.3), -0.2, 0.113, z));
  const tyre = new THREE.TorusGeometry(0.038, 0.018, 12, 28), hubs = new THREE.CylinderGeometry(0.03, 0.03, 0.036, 24).rotateX(Math.PI / 2), spoke = new THREE.BoxGeometry(0.046, 0.008, 0.04);
  for (const x of [-0.11, 0.11]) for (const z of [-0.095, 0.095]) {
    const w = new THREE.Group(); w.position.set(x, 0.056, z); w.add(mesh(tyre, dark), mesh(hubs, chrome));
    for (let i = 0; i < 3; i++) { const k = mesh(spoke, dark); k.rotation.z = (i * Math.PI) / 3; w.add(k); }
    car.add(w); wheels.push(w);
  }
  /* for the story: a bronze ball, and a water clock (water runs into a glass for as long as the ball rolls) */
  const bronze = mesh(new THREE.SphereGeometry(0.085, 40, 28), metal('#c08040', 0.3)), seam = mesh(new THREE.TorusGeometry(0.0855, 0.002, 6, 40), metal('#80502a', 0.5)); bronze.add(seam); bronze.visible = false; root.add(bronze);
  const clock = new THREE.Group(), wet = mesh(new THREE.CylinderGeometry(0.088, 0.078, 1, 32).translate(0, 0.5, 0), water('#4fb4e8', 0.75), 0, 0.02, 0), stream = mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 10).translate(0, -0.5, 0), water('#7fd0f5', 0.85), 0, 0.5, 0);
  const cupWall = mesh(new THREE.LatheGeometry([[0.001, 0], [0.085, 0], [0.1, 0.3], [0.094, 0.3], [0.08, 0.018], [0.001, 0.018]].map(([x, y]) => new THREE.Vector2(x, y)), 36), glass('#eaf6ff', 0.3)); cupWall.renderOrder = 3; cupWall.castShadow = false;
  clock.add(wet, stream, cupWall, box(0.05, 0.78, 0.05, beech, 0, 0.39, -0.17, 0.012), box(0.05, 0.05, 0.22, beech, 0, 0.52, -0.09, 0.012), box(0.3, 0.03, 0.3, beech, 0, -0.005, -0.05, 0.012),
    mesh(new THREE.LatheGeometry([[0.001, 0.0], [0.09, 0], [0.13, 0.26], [0.12, 0.26], [0.082, 0.014], [0.001, 0.014]].map(([x, y]) => new THREE.Vector2(x, y)), 36), Object.assign(metal('#c9774a', 0.3), { side: THREE.DoubleSide }), 0, 0.545, 0), mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 12), metal('#c9774a'), 0, 0.52, 0)); clock.position.set(0.55, TOP + 0.015, -0.42); clock.visible = false; root.add(clock);
  root.add(car);
  const banner = (c, y) => { const g = new THREE.PlaneGeometry(0.24, 0.15, 16, 4).translate(0.12, y - 0.08, 0), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, 0.022 * Math.sin(a.getX(i) * 26)); g.computeVertexNormals(); const m = matte(c, 0.8, 'cloth'); m.side = THREE.DoubleSide; return mesh(g, m); };
  // every height keeps its own flag, as tall as the hill, so the three can be compared
  const flags = HEIGHTS.map((tall, i) => {
    const f = new THREE.Group(), y = 0.18 + tall * 0.42, c = ['#ffd21c', '#ff8a3d', '#e0323c'][i];
    f.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, y, 10), matte('#fff'), 0, y / 2, 0), banner(c, y), mesh(new THREE.SphereGeometry(0.02, 16, 12), chrome, 0, y + 0.01, 0), mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.03, 24), beech, 0, 0.015, 0));
    f.position.set(0, TOP + 0.01, -0.5); f.visible = false; root.add(f); return f;
  });

  const hit = touchBox(4.6, 2, 1.4, 0, TOP + 0.6, 0); root.add(hit);
  let step = 1, h = HEIGHTS[1], goal = h, mode = 'top', q = -START, v = 0, wait = 0, last = null, hum = 0, tale = false, wetness = 0, tried = {};
  const tag = new THREE.Vector3(), p = new THREE.Vector3(), from = new THREE.Vector3();
  const pose = (s) => { // s < 0 is up the ramp, s > 0 along the flat
    const a = Math.asin(h / LONG);
    const up = Math.min(s, 0), lean = THREE.MathUtils.smoothstep(-s, -0.1, 0.12);
    car.position.set(FOOT + (s < 0 ? up * Math.cos(a) : s), TOP + 0.012 - up * Math.sin(a), 0);
    car.rotation.z = -a * lean;
    if (tale) { bronze.position.set(car.position.x + Math.sin(a) * lean * 0.085, car.position.y + 0.085, 0); }
  };
  const back = () => { mode = 'back'; wait = 0; from.copy(car.position); v = 0; };
  function setStep(n) {
    n = THREE.MathUtils.clamp(n, 0, 2);
    if (n === step) return say(n ? 'That is as high as it goes!' : 'That is as low as it goes!');
    step = n; goal = HEIGHTS[n]; sound.pop(0.8 + n * 0.3); if (mode !== 'top') back();
    say(['A low ramp. How far will it roll now?', 'A middle ramp. How far will it roll now?', 'A high ramp! How far will it roll now?'][n]);
  }
  function lift(n) { step = n; goal = HEIGHTS[n]; if (mode !== 'top') back(); }
  function stage(on) { tale = on; car.visible = !on; bronze.visible = clock.visible = on; wetness = 0; }
  function fresh() { flags.forEach((f) => (f.visible = false)); last = null; tried = {}; go.again = false; step = 1; goal = HEIGHTS[1]; if (mode !== 'top') back(); }
  function go() { if (mode === 'top') { mode = 'run'; v = 0; sound.pop(); } else if (mode === 'done') { back(); go.again = true; } }

  return {
    root, name: 'Roll down the hill', color: '#5cb3f5', hello: 'A car at the top of a ramp! How far will it roll? Press Go!',
    ask: ['Which number do you think it will reach?', 'What could you change to make it go farther?', 'What do the three flags tell you?'],
    home: 'Lean a big book on a cushion and roll a toy car. Then try a higher cushion.',
    science: 'Gravity pulls the car down the slope, so it keeps speeding up until it reaches the flat. A higher start gives it more energy, so it arrives faster and rolls farther. On the flat, friction in the axles and between the wheels and the table (rolling resistance) slowly takes that energy away until the car stops. Galileo described rolling a bronze ball down a grooved board in a book of 1638. He timed it by weighing water, and found that in twice the time the ball goes four times as far.',
    names: [['Toy car', () => (car.visible ? tag.copy(car.position).setY(car.position.y + 0.42) : null)], ['Ramp', [-1.45, TOP, 0.56]], ['Water clock', () => (tale ? tag.set(0.55, TOP + 0.98, -0.42) : null)]],
    next: () => (mode === 'run' || mode === 'back' ? null : !tried[step] ? 'go' : !tried[2] ? 'up' : !tried[0] ? 'low' : 'go'),
    story: [
      { say: 'Long ago, in Italy, there lived a man named Galileo. He wondered: how do things fall?', do() { fresh(); stage(true); lift(0); }, hold: 2 },
      { say: 'But falling things are so fast! It was hard to see what they did on the way.', hold: 1.5, see: { at: [-1.7, 1.05, 0], w: 2.2, h: 1.4, pitch: 0.3 } },
      { say: 'So he had a clever idea. He rolled a ball down a ramp. That is slower, and easier to watch.', do: go, hold: 4, see: { at: [-0.7, 0.95, 0], w: 3.4, h: 1.6, pitch: 0.35 } },
      { say: 'He had no watch to time it. So he let water run into a cup, just as long as the ball rolled.', do() { wetness = 0; go(); }, hold: 5, see: { at: [0, 1.0, -0.1], w: 2.6, h: 1.5, pitch: 0.3 } },
      { say: 'Then he weighed the water. More water meant more time!', hold: 2, see: { at: [0.55, 1.0, -0.2], w: 1.5, h: 1.1, pitch: 0.25 } },
      { say: 'What did he find out? The ball rolls faster, and faster, and faster!', do() { lift(2); go.again = true; }, hold: 4.6, see: null },
      { say: 'Gravity does that. It keeps on pulling the ball, all the way down the hill.', do: go, hold: 4.5, see: { at: [-1.1, 1.1, 0], w: 2.9, h: 1.7, pitch: 0.3 } },
      { say: 'On the flat, rubbing slows it down, little by little. The rubbing is called friction.', hold: 1.5, see: null },
      { say: 'Galileo tried it again and again, many, many times. That is how we find things out!', do() { stage(false); lift(1); }, hold: 2 },
    ],
    show: () => [car.position.clone().setY(car.position.y + 0.12)],
    view: { at: [0, 1.0, 0], w: 4.8, h: 2.2, pitch: 0.42 },
    icon: '<path d="M3 34h34L3 14z" fill="#f2a51d"/><g transform="rotate(30 20 15)"><path d="M9 17v-5h5l3-5h8l3 5h4v5z" fill="#e0323c"/><circle cx="14" cy="18" r="3" fill="#2b2528"/><circle cx="27" cy="18" r="3" fill="#2b2528"/></g>',
    facts: ['Gravity pulls the car down the ramp. Gravity pulls you down the slide, too!', 'A higher ramp gives the car more speed, so it rolls farther.', 'The wheels rub as they turn. Rubbing is called friction, and it slows the car down.'],
    actions: [
      { id: 'go', label: 'Go!', icon: '<circle cx="20" cy="20" r="16" fill="#3aa678"/><path d="M15 11l14 9-14 9z" fill="#fff"/>', run: go },
      { id: 'up', label: 'Higher', icon: '<path d="M4 35h32L4 5z" fill="#f2a51d"/><path d="M29 19V5M23 10l6-6 6 6" stroke-width="3.500"/>', run: () => setStep(step + 1) },
      { id: 'low', label: 'Lower', icon: '<path d="M4 35h32L4 23z" fill="#f2a51d"/><path d="M27 4v14M21 13l6 6 6-6" stroke-width="3.500"/>', run: () => setStep(step - 1) },
      { id: 'again', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { fresh(); sound.pop(0.8); say('The flags are gone. How far will it roll now?'); } },
    ],
    get state() { return { mode, q, v, h }; },
    tap(ray) { if (ray.intersectObject(hit)[0]) go(); },
    leave() { stage(false); fresh(); },
    update(dt) {
      if (tale && !document.body.classList.contains('telling')) { stage(false); fresh(); }
      h += (goal - h) * (1 - Math.exp(-7 * dt));
      const a = Math.asin(h / LONG);
      ramp.rotation.z = -a; wet.scale.y = 0.004 + wetness; stream.visible = tale && mode === 'run'; stream.scale.y = 0.46 - wetness;
      for (const l of legs) { l.position.x = FOOT - (LONG - 0.12) * Math.cos(a); l.scale.y = Math.max(0.02, (LONG - 0.12) * Math.sin(a) - 0.04); }
      brace.position.set(legs[0].position.x, TOP + legs[0].scale.y * 0.35, 0);
      if (mode === 'top') { q = -START; pose(q); }
      else if (mode === 'run') {
        for (let i = 0; i < 4; i++) { v += (q < 0 ? G * Math.sin(a) - RUB_RAMP : -RUB) * (dt / 4); if (v <= 0) { v = 0; break; } q += v * (dt / 4); }
        pose(q); wheels.forEach((w) => (w.rotation.z -= (v * dt) / 0.055)); bronze.rotation.z -= (v * dt) / 0.085; wetness = Math.min(0.24, wetness + dt * 0.055);
        if ((hum += v * dt) > 0.12) { hum = 0; sound.roll(); }
        if (v === 0) {
          mode = 'done'; wait = 0; tried[step] = 1; if (tale) return;
          const n = Math.min(5, Math.floor(q / STEP) + 1), more = last !== null && n > last, less = last !== null && n < last;
          say(`It rolled to number ${WORDS[n]}!${more ? ' That is farther!' : less ? ' Not as far.' : ''}`); last = n;
          flags[step].visible = true; flags[step].position.x = FOOT + q;
        }
      } else if (mode === 'done') { if ((wait += dt) > (tale ? 9 : 4)) back(); }
      else {
        wait += dt / 0.8; const k = Math.min(1, wait);
        pose(-START); p.copy(car.position); car.position.lerpVectors(from, p, k * k * (3 - 2 * k)); car.position.y += Math.sin(k * Math.PI) * 0.5;
        car.rotation.z *= k; if (tale) bronze.position.copy(car.position).setY(car.position.y + 0.085);
        if (k === 1) { mode = 'top'; if (go.again) { go.again = false; go(); } }
      }
    },
  };
}
