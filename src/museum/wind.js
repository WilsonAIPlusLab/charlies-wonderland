import * as THREE from 'three';
import { box, card, matte, mesh, metal, narrator, table, things, touchBox, wood } from './things.js';

// A fan and four things. The air pushes on each (`sail`: how much push for its weight) and the table holds it back
// (`grip`). Something moves only when the push beats the grip, and the wind gets weaker farther from the fan.
const GOODS = [
  { id: 'beachBall', name: 'beach ball', sail: 0.75, grip: 0.1, half: 0.19, size: 0.9, rolls: true },
  { id: 'stone', name: 'stone', sail: 0.04, grip: 1.5, half: 0.13, size: 1.1 },
  { id: 'cup', name: 'paper cup', sail: 0.62, grip: 1.45, half: 0.13, size: 1, make: paperCup },
  { id: 'feather', name: 'feather', sail: 2.4, grip: 0.45, half: 0.02, size: 1.1 },
];
const TOP = 0.65, FROM = -0.98, END = 1.72, LANES = [-0.52, -0.1, 0.33, 0.72], POWER = [0, 1.45, 2.9];

// an empty paper cup, standing on its rim
function paperCup() {
  const g = new THREE.Group(), white = matte('#fdfaf3', 0.8), lathe = (pts, m) => mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 44), m); white.side = THREE.DoubleSide;
  g.add(lathe([[0.001, 0.112], [0.072, 0.112], [0.074, 0.13], [0.08, 0.13], [0.108, -0.118]], white), lathe([[0.0865, 0.09], [0.1025, -0.055]], matte('#e8573f', 0.7)), lathe([[0.0925, 0.036], [0.0965, 0.0]], matte('#ffd76a', 0.7)), mesh(new THREE.TorusGeometry(0.109, 0.009, 10, 44).rotateX(Math.PI / 2), white, 0, -0.121, 0)); for (const i of [1, 2]) g.children[i].material.side = THREE.DoubleSide; g.children[1].scale.set(1.012, 1, 1.012); g.children[2].scale.set(1.03, 1, 1.03); return g;
}

export function createWind({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(4.1, 1.9, TOP, 0.1));
  LANES.forEach((z, i) => root.add(box(2.95, 0.012, 0.34, ['#d5f2ea', '#bfe9de'][i % 2], 0.42, TOP + 0.004, z, 0.005)));
  root.add(box(0.06, 0.12, 1.75, wood('#c98f55', 0.6), END + 0.2, TOP + 0.06, 0.1, 0.02));
  /* fan */
  const fan = new THREE.Group(), pale = matte('#f4f8fb', 0.3), blue = matte('#2a78cf', 0.35), chrome = metal('#dde3e9', 0.2); fan.position.set(-1.62, TOP + 0.62, 0.1); fan.rotation.y = -0.32; root.add(fan);
  const hoop = (q, x, w = 0.007) => mesh(new THREE.TorusGeometry(q, w, 8, 72).rotateY(Math.PI / 2), chrome, x, 0, 0), wire = [[0.17, 0.115], [0.36, 0.085], [0.5, 0]];
  fan.add(mesh(new THREE.TorusGeometry(0.515, 0.026, 14, 80).rotateY(Math.PI / 2), blue, 0, 0, 0), ...wire.slice(0, 2).map(([q, x]) => hoop(q, x)), hoop(0.27, 0.103), hoop(0.44, 0.052));
  const wires = new THREE.InstancedMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.12, 0.09], [0.115, 0.17], [0.103, 0.27], [0.085, 0.36], [0.052, 0.44], [0, 0.51]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 14, 0.005, 6), chrome, 24), turnTo = new THREE.Matrix4(); wires.castShadow = true;
  for (let i = 0; i < 24; i++) wires.setMatrixAt(i, turnTo.makeRotationX((i / 24) * Math.PI * 2)); fan.add(wires, mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.025, 36).rotateZ(Math.PI / 2), blue, 0.125, 0, 0));
  const lathe = (pts, m, x, y, z) => mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(40), 40), m, x, y, z), motor = lathe([[0.001, 0], [0.08, 0.01], [0.13, 0.07], [0.135, 0.2], [0.1, 0.24], [0.001, 0.24]], blue, -0.3, 0, 0); motor.rotation.z = -Math.PI / 2; fan.add(motor);
  root.add(lathe([[0.001, 0.07], [0.05, 0.075], [0.16, 0.06], [0.27, 0.035], [0.285, 0.01], [0.27, 0], [0.001, 0]].reverse(), blue, -1.76, TOP, 0.06), mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.56, 24), chrome, -1.8, TOP + 0.33, 0.04), mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 24), matte('#ffd23f', 0.3), -1.68, TOP + 0.066, 0.2));
  const blades = new THREE.Group(); fan.add(blades); const leafS = new THREE.Shape(); leafS.moveTo(-0.035, 0.05); leafS.bezierCurveTo(-0.16, 0.18, -0.19, 0.4, -0.04, 0.455); leafS.bezierCurveTo(0.09, 0.47, 0.13, 0.33, 0.035, 0.05); leafS.closePath();
  const leafG = new THREE.ExtrudeGeometry(leafS, { depth: 0.008, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 18 }), lp = leafG.attributes.position; for (let i = 0; i < lp.count; i++) lp.setZ(i, lp.getZ(i) + lp.getX(i) * 0.42 - 0.02 * Math.cos(lp.getX(i) * 9)); leafG.rotateY(Math.PI / 2); leafG.computeVertexNormals();
  for (let i = 0; i < 4; i++) { const b = mesh(leafG, pale); b.rotation.x = (i / 4) * Math.PI * 2; blades.add(b); } blades.add(mesh(new THREE.SphereGeometry(0.075, 28, 18).scale(0.7, 1, 1), blue));
  // ribbons on the grille show the wind itself
  const ribbons = [['#ff5a5f', 0.3, -0.18], ['#ffc91f', 0.38, 0.12], ['#8a5fd0', 0.1, 0.34]].map(([c, y, z]) => { const m = mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 6, 16, true), matte(c, 0.6)); m.frustumCulled = false; root.add(m); return { m, y: TOP + 0.62 + y, z: 0.1 + z }; });

  const items = GOODS.map((spec, i) => {
    const body = new THREE.Group(), look = (spec.make ?? things[spec.id])(), hit = touchBox(0.5, 0.45, 0.42, 0, 0.05, 0); look.scale.setScalar(spec.size); body.add(look, hit); root.add(body);
    return { ...spec, body, look, hit, x: FROM, v: 0, z: LANES[i], back: false };
  });
  /* for the story: a beach seen from the side, with the air going round between the warm land and the cool sea */
  const chart = new THREE.Group(), beach = card(3.0, 1.75, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.75); sky.addColorStop(0, '#79c4ee'); sky.addColorStop(1, '#dff3fb'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const sea = g.createLinearGradient(0, h * 0.7, 0, h); sea.addColorStop(0, '#3fa6d8'); sea.addColorStop(1, '#17597f'); g.fillStyle = sea; g.fillRect(0, h * 0.72, w * 0.6, h);
    g.strokeStyle = '#ffffffa0'; g.lineWidth = 4; for (let j = 0; j < 3; j++) { g.beginPath(); for (let x = 0; x < w * (0.5 - j * 0.03); x += 8) g.lineTo(x, h * (0.745 + j * 0.06) + Math.sin(x * 0.07 + j) * 4); g.stroke(); }
    g.fillStyle = '#e9c98a'; g.beginPath(); g.moveTo(w * 0.42, h); g.quadraticCurveTo(w * 0.5, h * 0.74, w * 0.64, h * 0.7); g.lineTo(w, h * 0.66); g.lineTo(w, h); g.fill(); g.fillStyle = '#c79c5c'; g.beginPath(); g.moveTo(w * 0.52, h); g.quadraticCurveTo(w * 0.62, h * 0.84, w, h * 0.8); g.lineTo(w, h); g.fill();
    g.fillStyle = '#6faa4c'; g.beginPath(); g.moveTo(w * 0.78, h * 0.692); g.quadraticCurveTo(w * 0.88, h * 0.55, w, h * 0.56); g.lineTo(w, h * 0.665); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w * 0.17, h * 0.69); g.lineTo(w * 0.17, h * 0.47); g.quadraticCurveTo(w * 0.24, h * 0.6, w * 0.245, h * 0.69); g.fill(); g.fillStyle = '#d8433b'; g.beginPath(); g.moveTo(w * 0.1, h * 0.7); g.lineTo(w * 0.26, h * 0.7); g.lineTo(w * 0.235, h * 0.76); g.lineTo(w * 0.125, h * 0.76); g.fill(); g.strokeStyle = '#6b4a30'; g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.163, h * 0.7); g.lineTo(w * 0.163, h * 0.45); g.stroke();
  }, 640); beach.material.transparent = false; beach.position.z = 0.035; const sunny = new THREE.MeshStandardMaterial({ color: '#ffb400', emissive: '#ffb000', emissiveIntensity: 0.6, roughness: 0.6 }), sunBall = mesh(new THREE.SphereGeometry(0.14, 32, 20).scale(1, 1, 0.4), sunny, 0.75, 0.62, 0.06);
  const rays = Array.from({ length: 10 }, (_, i) => { const m = mesh(new THREE.CapsuleGeometry(0.011, 0.06, 4, 10), sunny, 0.75 + Math.sin(i * 0.628) * 0.22, 0.62 + Math.cos(i * 0.628) * 0.22, 0.06); m.rotation.z = -i * 0.628; return m; });
  // the arrows are the air: red where it is warm, blue where it is cool
  const arrowS = new THREE.Shape([[-0.09, -0.022], [0.01, -0.022], [0.01, -0.06], [0.1, 0], [0.01, 0.06], [0.01, 0.022], [-0.09, 0.022]].map(([x, y]) => new THREE.Vector2(x, y))), arrowG = new THREE.ExtrudeGeometry(arrowS, { depth: 0.012, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2 });
  const loop = new THREE.CatmullRomCurve3([[-0.85, -0.12], [-0.3, -0.2], [0.35, -0.16], [0.72, 0.0], [0.68, 0.27], [0.2, 0.4], [-0.5, 0.42], [-0.98, 0.2]].map(([x, y]) => new THREE.Vector3(x, y, 0.07)), true), cool = new THREE.Color('#2f7fe0'), hot = new THREE.Color('#e8402a'), tint = new THREE.Color();
  const airs = Array.from({ length: 13 }, (_, i) => { const m = mesh(arrowG, matte('#2f7fe0', 0.6)); m.userData.k = i / 13; m.castShadow = false; return m; }), v = new THREE.Vector3(), tan = new THREE.Vector3();
  chart.add(box(3.1, 1.85, 0.06, wood('#c98f55', 0.6), 0, 0, 0, 0.02), beach, sunBall, ...rays, ...airs); chart.rotation.x = -0.3; chart.visible = false; root.add(chart); let part = 0, chartNow = 0, flow = 0;
  const tag = new THREE.Vector3();
  const fanHit = touchBox(0.8, 1.3, 1.3, -1.62, TOP + 0.6, 0.1); root.add(fanHit);
  let power = 0, air = 0, spin = 0, puff = 0, blown = 0, seen = {};
  const p = new THREE.Vector3();
  function set(n) { if (n) seen[n] = false; power = power === n ? 0 : n; blown = 0; talk.reset(); sound.click(); talk.speak(['The wind stops.', 'A soft wind! What will move?', 'A strong wind! What will move now?'][power]); }
  function home() { seen = {}; power = 0; blown = 0; talk.reset(); items.forEach((i) => { i.back = true; i.v = 0; }); sound.pop(1.2); }
  return {
    root, name: 'Windy day', color: '#4cc9b0', hello: 'A fan makes wind! What will the wind move? Press Soft wind!',
    ask: ['Which one do you think will move the most?', 'Why does the stone stay?', 'What else could the wind move?'],
    home: 'Blow through a straw at a feather, a paper cup and a crayon on the table. Which ones can you move?',
    science: 'Wind is moving air, and moving air pushes on whatever is in its way. Something starts to move when that push beats the grip of the table, so light things with a lot of surface go first and a heavy stone stays. Outdoors, wind comes from uneven heating by the Sun. Land warms faster than the sea, the warm air over it expands and rises, and cooler, heavier air flows in from the sea. That is a sea breeze.',
    names: items.map((it, i) => [{ feather: 'Feather', beachBall: 'Beach ball', cup: 'Paper cup', stone: 'Stone' }[it.id], () => (chart.visible || it.x > FROM + 0.05 ? null : tag.set(it.x + [0.75, 1.3, 0.75, 1.3][i], TOP + 0.02, it.z))]),
    next: () => (items.some((i) => i.back) || (power && !seen[power]) ? null : power === 2 ? 'home' : power === 1 || seen[1] ? 'strong' : 'soft'),
    story: [
      { say: 'Where does the wind come from? It starts far away, with the Sun!', do() { home(); part = 1; }, hold: 2 },
      { say: 'On a sunny day at the beach, the sand gets warm fast. The sea stays cool.', hold: 2 },
      { say: 'The warm sand warms the air above it. Warm air is lighter, so it floats up, up, up!', do() { part = 2; }, hold: 4, see: { at: [0.55, 1.7, 0.2], w: 2.1, h: 1.5, pitch: 0.3 } },
      { say: 'Then cool air from the sea slides in to take its place.', do() { part = 3; }, hold: 4, see: { at: [-0.2, 1.6, 0.2], w: 2.6, h: 1.6, pitch: 0.3 } },
      { say: 'Do you feel it? That moving air is the wind! At the beach, we call it a sea breeze.', do() { part = 4; }, hold: 3, see: null },
      { say: 'We can make wind too. This fan pushes the air with its blades.', do() { part = 0; }, hold: 2, see: { at: [-1.1, 1.2, 0.1], w: 2.4, h: 1.5, pitch: 0.35 } },
      { say: 'A soft wind lifts the feather, and rolls the beach ball away.', do() { power = 0; set(1); }, hold: 4, see: null },
      { say: 'A strong wind pushes harder. There goes the paper cup! But the stone is too heavy.', do() { power = 0; set(2); }, hold: 4 },
      { say: 'Wind can do real work. It pushes sailboats over the sea, and it turns windmills.', hold: 2 },
      { say: 'So when the wind blows your hair, remember: the Sun got it moving!', do: home, hold: 2 },
    ],
    show: () => [new THREE.Vector3(-1.5, TOP + 0.62, 0.2)],
    view: { at: [0, 1.0, 0.1], w: 4.2, h: 2.1, pitch: 0.56 },
    facts: ['Wind is air that moves. You cannot see it, but look at the ribbons!', 'Light things are easy to push. The stone is heavy, so it stays.', 'A strong wind pushes harder than a soft wind.', 'The Sun makes the wind. It warms some places more than others, and that gets the air moving.'],
    actions: [
      { id: 'soft', label: 'Soft wind', icon: '<path d="M4 20h20c6 0 6-9 0-9-3 0-4 2-4 4" stroke="#2f9be0" stroke-width="4"/>', run: () => set(1) },
      { id: 'strong', label: 'Strong wind', icon: '<path d="M3 16h21c7 0 7-11 0-11-3 0-5 2-5 4M3 23h28c7 0 7 11 0 11-3 0-5-2-5-4M3 30h13" stroke="#2f9be0" stroke-width="4"/>', run: () => set(2) },
      { id: 'home', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run: home },
    ],
    items,
    tap(ray) { if (ray.intersectObjects([fanHit, ...items.map((i) => i.hit)])[0]) { if (power === 2) home(); else set(power + 1); } },
    leave() { power = 0; part = 0; blown = 0; seen = {}; items.forEach((i) => { i.back = true; i.v = 0; }); },
    update(dt, t, active) {
      talk.tick(dt);
      if (part && !document.body.classList.contains('telling')) part = 0;
      chartNow += ((part ? 1 : 0) - chartNow) * (1 - Math.exp(-5 * dt)); chart.visible = chartNow > 0.01;
      if (chart.visible) {
        chart.scale.setScalar(Math.max(0.001, chartNow)); chart.position.set(0, TOP + 0.1 + 0.88 * chartNow, 0.62); if (part >= 2) flow += dt * 0.075; sunny.emissiveIntensity = 0.55 + 0.12 * Math.sin(t * 3);
        airs.forEach((m) => { const k = (m.userData.k + flow) % 1, x = loop.getPointAt(k, v).x; loop.getTangentAt(k, tan); m.position.copy(v); m.rotation.z = Math.atan2(tan.y, tan.x); const up = THREE.MathUtils.smoothstep(k, 0.24, 0.4) * (1 - THREE.MathUtils.smoothstep(k, 0.6, 0.85)); m.material.color.copy(tint.lerpColors(cool, hot, up)); m.visible = part >= 4 || !part || (part === 2 ? x > 0.3 : part === 3); });
      }
      air += (POWER[power] - air) * (1 - Math.exp(-2.2 * dt)); spin += air * 9 * dt; blades.rotation.x = spin;
      if (active && air > 0.3 && (puff += dt) > 0.28) { puff = 0; sound.whoosh(air / 2.9); }
      for (const it of items) {
        if (it.back) { it.x += (FROM - it.x) * (1 - Math.exp(-6 * dt)); if (it.x < FROM + 0.005) { it.x = FROM; it.back = false; } }
        else {
          const n = 3, h = dt / n;
          for (let i = 0; i < n; i++) {
            const u = air * Math.exp(-(it.x - FROM) * 0.42) - it.v, push = it.sail * u * Math.abs(u);
            if (it.v < 0.001 && push <= it.grip) { it.v = 0; continue; }
            it.v = Math.max(0, it.v + (push - it.grip) * h); it.x += it.v * h;
            if (it.x > END) { it.x = END; it.v = 0; }
          }
        }
        const flutter = it.id === 'feather' ? Math.min(1, it.v * 1.4) : 0;
        it.body.position.set(it.x, TOP + 0.012 + it.half + flutter * (0.13 + 0.07 * Math.sin(t * 9)), it.z);
        if (it.rolls) it.look.rotation.z = -(it.x - FROM) / it.half;
        else if (flutter) it.look.rotation.set(Math.sin(t * 11) * 0.5 * flutter, Math.sin(t * 5) * 0.4 * flutter, Math.sin(t * 8) * 0.35 * flutter);
        else if (it.id === 'cup') it.look.rotation.set(0, -(it.x - FROM) * 0.6, Math.min(0.16, it.v * 0.12) * Math.sin(t * 17)); // it slides and shivers
      }
      for (const [i, r] of ribbons.entries()) {
        if (!active && air < 0.01 && r.still) continue; r.still = !active;
        // the same tube is bent anew each frame: ring after ring of 7 points along the ribbon
        const lift = Math.min(1, air / 1.6), at = r.m.geometry.attributes.position, nor = r.m.geometry.attributes.normal;
        p.set(-1.53, r.y, r.z);
        for (let j = 0; j <= 16; j++) { const k = j / 2, a = -1.5 * (1 - lift) + Math.sin(t * (7 + air * 3) - k * 0.9 + i * 2) * 0.35 * lift * (k / 8 + 0.2); const cx = Math.cos(a), sy = Math.sin(a);
          for (let n = 0; n < 7; n++) { const w = (n / 6) * Math.PI * 2, u = Math.cos(w), v = Math.sin(w), o = j * 7 + n; nor.setXYZ(o, -sy * u, cx * u, v); at.setXYZ(o, p.x - sy * u * 0.014, p.y + cx * u * 0.014, p.z + v * 0.014); }
          p.x += cx * 0.026; p.y += sy * 0.026; }
        at.needsUpdate = nor.needsUpdate = true;
      }
      if (!active) return;
      if (power) blown += dt;
      if (blown > 3.2) seen[power] = true;
      if (blown > 3.2) { if (power === 1) talk.remark('soft', 'The feather and the beach ball blow away! The cup and the stone stay.'); else talk.remark('strong', 'The strong wind pushes the paper cup too! But the stone is too heavy.'); }
    },
  };
}
