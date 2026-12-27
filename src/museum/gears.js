import * as THREE from 'three';
import { box, card, matte, mesh, metal, rock, table, touchBox, wood } from './things.js';

// Turning gears. Everything follows from the number of teeth: touching gears turn opposite ways,
// and the gear with half as many teeth goes around twice as often. Without the middle gear nothing is passed on.
const TOP = 0.8, M = 0.074, FACE = -0.18, TAU = Math.PI * 2;
const DIST = (a, b) => (M * (a + b)) / 2;
const at = ([x, y], angle, r) => [x + Math.cos(angle) * r, y + Math.sin(angle) * r];
const A = [-1.03, 1.98], B_ANGLE = -0.1, BIG_ANGLE = -0.3, SMALL_ANGLE = 0.95;
const B = at(A, B_ANGLE, DIST(16, 12)), BIG = at(B, BIG_ANGLE, DIST(12, 16)), SMALL = at(B, SMALL_ANGLE, DIST(12, 8));

const brass = metal('#e0b048', 0.25), paint = matte('#fffdf6', 0.5), V = (x, y, z) => new THREE.Vector3(x, y, z);
function gear(teeth, color, made) {
  const r = (M * teeth) / 2, inR = r - M * 0.52, outR = r + M * 0.42, step = TAU / teeth, s = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const c = i * step; // a tooth is centred on angle 0
    for (const [a, q] of [[-0.31, inR], [-0.14, outR], [0.14, outR], [0.31, inR]]) { const n = c + a * step, x = Math.cos(n) * q, y = Math.sin(n) * q; i || a > -0.31 ? s.lineTo(x, y) : s.moveTo(x, y); }
  }
  s.closePath();
  // round windows between the spokes, as on real gears, which makes them lighter
  const holes = teeth > 10 ? 5 : 0; for (let i = 0; i < holes; i++) { const a = ((i + 0.5) / holes) * TAU; s.holes.push(new THREE.Path().absarc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.185, 0, TAU, true)); }
  const mat = made ?? matte(color, 0.42), g = new THREE.Group();
  g.add(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelSize: 0.008, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 20 }).translate(0, 0, -0.06), mat));
  g.add(mesh(new THREE.LatheGeometry([[0.001, 0.115], [0.045, 0.115], [0.055, 0.105], [0.06, 0.085], [0.1, 0.08], [0.105, 0.06], [0.105, -0.06], [0.001, -0.06]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 36).rotateX(Math.PI / 2), brass));
  // one white stripe and dot, so it is easy to see how far each gear has turned
  if (!made) g.add(box(r * 0.5, 0.045, 0.016, paint, r * 0.52, 0, 0.074, 0.007), mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.016, 28).rotateX(Math.PI / 2), paint, r * 0.76, 0, 0.074));
  return { g, teeth, r, turn: 0, slip: 0 };
}
// the angle of gear `b` when its teeth sit in the gaps of gear `a`, with b lying in direction `dir` from a
const meshed = (a, turnA, b, dir) => dir + Math.PI + (a.teeth * (dir - turnA) - Math.PI) / b.teeth;

export function createGears({ sound, say }) {
  const root = new THREE.Group(); root.add(table(3.7, 1.5, TOP, 0.1));
  const oak = wood('#c98f55', 0.65); root.add(box(3.4, 2.04, 0.06, wood('#f3dfb8', 0.8), 0, TOP + 1.08, FACE - 0.17, 0.02), box(3.56, 0.09, 0.14, oak, 0, TOP + 2.13, FACE - 0.17, 0.02), box(3.56, 0.09, 0.14, oak, 0, TOP + 0.045, FACE - 0.17, 0.02), box(0.09, 2.14, 0.13, oak, -1.735, TOP + 1.08, FACE - 0.17, 0.02), box(0.09, 2.14, 0.13, oak, 1.735, TOP + 1.08, FACE - 0.17, 0.02));
  const red = gear(16, '#de2f3a'), yellow = gear(12, '#f7b210'), big = gear(16, '#2477cc'), small = gear(8, '#2a9f5a');
  const spots = [[red, A], [yellow, B], [big, BIG], [small, SMALL]];
  for (const [o, [x, y]] of spots) {
    o.home = new THREE.Vector3(x, y, FACE); o.g.position.copy(o.home); root.add(o.g);
    root.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.26, 20).rotateX(Math.PI / 2), metal('#9aa3b0', 0.3), x, y, FACE - 0.05));
    o.hit = touchBox(o.r * 2 + 0.1, o.r * 2 + 0.1, 0.3, x, y, FACE); root.add(o.hit);
  }
  /* handle */
  const crank = mesh(new THREE.LatheGeometry(new THREE.SplineCurve([[0.001, 0], [0.04, 0], [0.055, 0.03], [0.05, 0.1], [0.07, 0.19], [0.06, 0.24], [0.001, 0.26]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40), 32).rotateX(Math.PI / 2), wood('#5b3524', 0.4), -red.r * 0.8, 0, 0.085); red.g.add(box(red.r * 0.86, 0.09, 0.03, brass, -red.r * 0.42, 0, 0.082, 0.014), crank);
  /* for the story: the wreck under the sea, the lump the divers found, and a clean bronze gear like those inside it */
  const stage = new THREE.Group(), sea = card(3.2, 1.98, (g, w, h) => {
    const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#6fd0e6'); d.addColorStop(0.5, '#2487ad'); d.addColorStop(1, '#0f4a6e'); g.fillStyle = d; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff1c'; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(w * (0.08 + i * 0.16), 0); g.lineTo(w * (0.14 + i * 0.16), 0); g.lineTo(w * (0.02 + i * 0.17), h * 0.85); g.lineTo(w * (-0.08 + i * 0.17), h * 0.85); g.fill(); }
    g.fillStyle = '#c9a76a'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.82); g.bezierCurveTo(w * 0.3, h * 0.74, w * 0.6, h * 0.9, w, h * 0.78); g.lineTo(w, h); g.fill();
    g.save(); g.translate(w * 0.7, h * 0.74); g.rotate(-0.16); g.fillStyle = '#5b4030'; g.beginPath(); g.moveTo(-w * 0.22, -h * 0.13); g.quadraticCurveTo(-w * 0.17, h * 0.1, 0, h * 0.1); g.quadraticCurveTo(w * 0.18, h * 0.09, w * 0.24, -h * 0.17); g.quadraticCurveTo(0, -h * 0.03, -w * 0.22, -h * 0.13); g.fill(); g.strokeStyle = '#3c2a20'; g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-w * (0.19 - i * 0.012), -h * (0.06 - i * 0.04)); g.quadraticCurveTo(0, h * (0.0 + i * 0.03), w * (0.2 - i * 0.02), -h * (0.09 - i * 0.045)); g.stroke(); } g.lineWidth = 12; g.strokeStyle = '#5b4030'; g.beginPath(); g.moveTo(0, -h * 0.05); g.lineTo(-w * 0.015, -h * 0.4); g.stroke(); g.restore();
    const pot = (x, y, k, a) => { g.save(); g.translate(w * x, h * y); g.rotate(a); g.scale(k, k); g.fillStyle = '#c26a3e'; g.beginPath(); g.moveTo(-9, -52); g.lineTo(9, -52); g.quadraticCurveTo(8, -36, 24, -22); g.quadraticCurveTo(28, 14, 0, 46); g.quadraticCurveTo(-28, 14, -24, -22); g.quadraticCurveTo(-8, -36, -9, -52); g.fill(); g.strokeStyle = '#c26a3e'; g.lineWidth = 5; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(q * 9, -47); g.quadraticCurveTo(q * 27, -46, q * 21, -22); g.stroke(); } g.restore(); }; pot(0.4, 0.83, 1.1, 1.2); pot(0.47, 0.88, 0.9, -1.4); pot(0.92, 0.84, 1, 0.5);
    g.strokeStyle = g.fillStyle = '#12304a'; g.lineCap = 'round'; const X = w * 0.24, Y = h * 0.36, L = (n, ...q) => { g.lineWidth = n; g.beginPath(); g.moveTo(X + q[0], Y + q[1]); for (let i = 2; i < q.length; i += 2) g.lineTo(X + q[i], Y + q[i + 1]); g.stroke(); }; // a diver going down
    g.lineWidth = 3; g.strokeStyle = '#e9d9b0'; g.beginPath(); g.moveTo(X - 40, 0); g.quadraticCurveTo(X + 6, Y * 0.5, X - 22, Y - 14); g.stroke(); g.strokeStyle = '#12304a'; L(28, -22, -8, 34, 24); L(12, -20, -8, -62, -34, -100, -28); L(12, -16, -14, -48, -58, -86, -66); L(10, 34, 24, 74, 26, 98, 46); g.fillStyle = '#d99b3a'; g.beginPath(); g.arc(X + 58, Y + 42 - 6, 19, 0, 7); g.fill(); g.fillStyle = '#bfeaf5'; g.beginPath(); g.arc(X + 64, Y + 40, 9, 0, 7); g.fill();
    g.fillStyle = '#ffffff70'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(X + 58 + Math.sin(i * 2) * 9, Y - i * 17, 3 + (i % 3) * 2, 0, 7); g.fill(); }
  }, 620); sea.material.transparent = false; sea.position.z = 0.035; stage.add(box(3.3, 2.08, 0.06, oak, 0, 0, 0, 0.02), sea); stage.position.set(0, TOP + 1.08, 0.28); stage.visible = false; root.add(stage);
  const find = new THREE.Group(), crust = rock(0.36, '#5f8f7c', 4), bump = rock(0.17, '#7d8f6a', 7); crust.scale.z = 0.55; bump.position.set(0.24, 0.14, 0.02); const old = gear(16, '', metal('#6f8f70', 0.7)); old.g.scale.setScalar(0.42); old.g.position.set(-0.04, 0.04, 0.19); find.add(crust, bump, old.g); find.position.set(0.1, TOP + 1.05, 0.62); find.visible = false; root.add(find);
  const clean = gear(16, '', metal('#d08a45', 0.25)); clean.g.scale.setScalar(0.9); clean.g.position.set(-0.32, TOP + 1.1, 0.6); const mate = gear(8, '', metal('#d9a050', 0.25)); mate.g.scale.setScalar(0.9); mate.g.position.set(-0.32 + DIST(16, 8) * 0.9, TOP + 1.1, 0.6); const pair = new THREE.Group(); pair.add(clean.g, mate.g); pair.visible = false; root.add(pair);
  const show = { stage: 0, find: 0, pair: 0 }, ease = { stage: 0, find: 0, pair: 0 }; const put = (s = 0, f = 0, q = 0) => { show.stage = s; show.find = f; show.pair = q; };
  const lying = new THREE.Vector3(B[0], TOP + 0.09, 0.42), yellowHit = touchBox(1, 0.3, 0.8, lying.x, lying.y, lying.z); root.add(yellowHit);

  let fitted = true, sit = 1, turn = 0, speed = 0, left = 0, dir = 1, held = null, lastA = 0, ticks = 0, sinceTalk = 0, news = {}, whirl = 0; const tag = new THREE.Vector3();
  const p = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -FACE);
  const wanted = () => { const y = meshed(red, turn, yellow, B_ANGLE); return { y, b: meshed(yellow, y, big, BIG_ANGLE), s: meshed(yellow, y, small, SMALL_ANGLE) }; };
  function follow() { const w = wanted(); yellow.turn = w.y + yellow.slip; big.turn = w.b + big.slip; small.turn = w.s + small.slip; }
  follow();
  function crankIt() { left = Math.min(left + TAU, TAU * 2); sound.pop(); }
  function swap() {
    fitted = !fitted; news = {}; sinceTalk = 0;
    if (fitted) { // it drops back between the others, wherever they stopped, at the nearest tooth
      const w = wanted();
      for (const [o, a] of [[big, w.b], [small, w.s]]) { const pitch = TAU / o.teeth; o.slip = Math.round((o.turn - a) / pitch) * pitch; }
      yellow.slip = 0; follow(); sound.clink(0.7); say('Now they all touch. Turn the red one!');
    } else { sound.pop(1.3); say('The yellow gear is out. What will happen when you turn the red one?'); }
  }
  function fresh() { put(); if (!fitted) swap(); news = {}; left = 0; dir = 1; speed *= 0.2; }
  const pick = (ray) => ray.intersectObjects([...spots.map(([o]) => o.hit), yellowHit]).map((h) => (h.object === yellowHit ? (fitted ? null : yellow) : spots.find(([o]) => o.hit === h.object)[0])).find((o) => o);
  const angleOn = (o, ray) => ((plane.constant = -(FACE + root.position.z)), ray.ray.intersectPlane(plane, p) ? Math.atan2(p.y - root.position.y - o.home.y, p.x - root.position.x - o.home.x) : null);

  return {
    root, name: 'Turning gears', color: '#ff9c85', hello: 'These wheels with teeth are called gears. What will they do? Press Turn!',
    ask: ['Which way does the blue one go? And the yellow one?', 'Which one goes around the fastest?', 'What happens when we take out the yellow one?'],
    home: 'Look for gears together: a bicycle, a salad spinner, a whisk you turn by hand. Turn it slowly and watch which parts move.',
    science: 'Teeth that mesh move past each other one for one, so touching gears turn opposite ways, and their speeds depend on their teeth: the red gear has 16 and the green one 8, so green turns twice for each turn of red. The blue gear has 16 teeth like the red one, so it keeps the same speed. The Antikythera mechanism, raised from a Greek shipwreck in 1901, is about two thousand years old. A gear was noticed in it in 1902, and X-rays from 1971 on revealed the rest. Thirty bronze gears survive; they showed the positions of the Sun and Moon and predicted eclipses.',
    names: [['Red: 16 teeth', [A[0], A[1] - 0.74, FACE + 0.2]], ['Blue: 16 teeth', [BIG[0], BIG[1] - 0.73, FACE + 0.2]], ['Green: 8 teeth', [SMALL[0] + 0.12, SMALL[1] + 0.4, FACE + 0.2]], ['Handle', () => (red.g.visible && !show.stage ? tag.set(red.home.x + Math.cos(red.turn + Math.PI) * red.r * 0.8, red.home.y + Math.sin(red.turn + Math.PI) * red.r * 0.8 + 0.2, FACE + 0.35) : null)]].map(([w, at]) => [w, typeof at === 'function' ? at : () => (show.stage ? null : tag.set(...at))]),
    next: () => (left > 0 || held || Math.abs(speed) > 0.4 ? null : !fitted ? (news.alone ? 'yellow' : 'turn') : news.fast ? 'yellow' : 'turn'),
    story: [
      { say: 'More than a hundred years ago, divers went down to an old shipwreck, near a Greek island.', do() { fresh(); put(1); }, hold: 2 },
      { say: 'They found statues, and pots, and one strange lump. It was green and crusty, like an old penny.', do() { put(1, 1); sound.thud(); }, hold: 2, see: { at: [0.05, 1.85, 0.4], w: 2.0, h: 1.35, pitch: 0.1 } },
      { say: 'What was it? The next year, somebody looked closely and saw a little wheel inside, with teeth!', hold: 2 },
      { say: 'It was a gear! Later, X-ray pictures showed many more, cut out of bronze about two thousand years ago.', do() { put(1, 0, 1); sound.chime(); }, hold: 3 },
      { say: 'It seems somebody turned a handle, just like this one. One gear pushed the next, and the next.', do() { put(); crankIt(); }, hold: 3.5, see: null },
      { say: 'Gears that touch turn opposite ways. Red goes one way, and yellow goes the other!', do: crankIt, hold: 3.5, see: { at: [-0.5, 1.95, 0], w: 2.4, h: 1.6, pitch: 0.12 } },
      { say: 'The big red one goes around once. The little green one goes around two times!', do: crankIt, hold: 4, see: null },
      { say: 'The old machine used that trick to show where the Sun and the Moon would be in the sky.', do: crankIt, hold: 3 },
      { say: 'Gears still turn for us today, in clocks, in wind-up toys, and in cars.', do: crankIt, hold: 3 },
    ],
    show: () => { const a = red.turn + Math.PI, r = red.r * 0.62; return [new THREE.Vector3(A[0] + Math.cos(a) * r, A[1] + Math.sin(a) * r, FACE + 0.25)]; },
    view: { at: [0, 1.84, 0], w: 3.6, h: 2.25, pitch: 0.14 },
    facts: ['The teeth push each other. That is how one gear turns the next!', 'Gears that touch turn opposite ways.', 'The green gear has only half as many teeth as the red one. So it goes around two times as fast!'],
    actions: [
      { id: 'turn', label: 'Turn', icon: '<path d="M32 20a12 12 0 1 1-4-9" stroke-width="5"/><path d="M29 3v9h-9" stroke-width="4"/>', run: crankIt },
      { id: 'back', label: 'Other way', icon: '<path d="M8 20a12 12 0 1 0 4-9" stroke-width="5"/><path d="M11 3v9h9" stroke-width="4"/>', run() { dir = -dir; speed *= 0.2; left = 0; crankIt(); } },
      { id: 'yellow', label: 'Yellow gear', icon: '<path d="M17 4h6l1 5 4 2 5-2 3 5-4 3v5l4 3-3 5-5-2-4 2-1 5h-6l-1-5-4-2-5 2-3-5 4-3v-5l-4-3 3-5 5 2 4-2z" fill="#ffc021"/><circle cx="20" cy="19.500" r="4" fill="#fff"/>', run: swap },
      { id: 'again', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { fresh(); sound.pop(0.8); say('All the gears are back. Turn the red one!'); } },
    ],
    get state() { return { fitted, turn, red: red.turn, yellow: yellow.turn, big: big.turn, small: small.turn }; },
    // any gear can be turned with a finger; the rest follow if the teeth touch
    down(ray) { const o = pick(ray); held = o && (o === red || fitted) ? o : null; if (held) { lastA = angleOn(held, ray) ?? 0; left = 0; speed = 0; } },
    move(ray) {
      if (!held) return;
      const a = angleOn(held, ray); if (a === null) return;
      let d = a - lastA; d -= Math.round(d / TAU) * TAU; lastA = a;
      const k = held === red ? 1 : held === yellow ? -yellow.teeth / red.teeth : held.teeth / red.teeth;
      whirl += d * k;
    },
    up() { held = null; },
    tap(ray) { const o = pick(ray); if (!o) return; o === yellow && !fitted ? swap() : crankIt(); },
    leave() { put(); news = {}; dir = 1; held = null; left = 0; whirl = 0; },
    update(dt, t, active) {
      let d;
      if (show.stage && !document.body.classList.contains('telling')) put();
      for (const [k, o] of [['stage', stage], ['find', find], ['pair', pair]]) { ease[k] += (show[k] - ease[k]) * (1 - Math.exp(-6 * dt)); o.visible = ease[k] > 0.01; }
      stage.scale.set(1, Math.max(0.001, ease.stage), 1); stage.position.y = TOP + 0.03 + 1.05 * ease.stage; find.scale.setScalar(Math.max(0.001, ease.find)); find.rotation.y = Math.sin(t * 0.7) * 0.35;
      pair.scale.setScalar(Math.max(0.001, ease.pair)); pair.position.set(0, (TOP + 1.1) * (1 - ease.pair), 0); clean.g.rotation.z = -t * 0.5; mate.g.rotation.z = Math.PI + (16 * t * 0.5 - Math.PI) / 8;
      if (held) { d = whirl; whirl = 0; if (dt > 0) speed = THREE.MathUtils.clamp(d / dt, -5, 5); }
      else {
        whirl = 0;
        if (left > 0) { speed += (-dir * Math.min(1.9, 0.35 + left * 1.6) - speed) * (1 - Math.exp(-6 * dt)); left = Math.max(0, left - Math.abs(speed) * dt); }
        else speed *= Math.exp(-3.2 * dt);
        d = speed * dt;
      }
      turn += d; red.turn = turn;
      sit += ((fitted ? 1 : 0) - sit) * (1 - Math.exp(-7 * dt));
      if (fitted) follow();
      for (const [o] of spots) o.g.rotation.z = o.turn;
      // out: it comes forward off its peg and lies on the table
      const out = 1 - sit; yellow.g.position.lerpVectors(yellow.home, lying, THREE.MathUtils.smoothstep(out, 0.25, 1)); yellow.g.position.z = FACE + (lying.z - FACE) * THREE.MathUtils.smoothstep(out, 0, 0.5);
      yellow.g.rotation.x = -Math.PI / 2 * THREE.MathUtils.smoothstep(out, 0.4, 1);
      const n = Math.floor((turn / TAU) * red.teeth); if (n !== ticks) { ticks = n; if (active) sound.click(); }
      news.far = (news.far ?? 0) + Math.abs(d); sinceTalk += dt;
      if (!active || sinceTalk < 4.5) return;
      const tell = (key, text) => { if (!news[key]) { news[key] = 1; sinceTalk = 0; say(text); return true; } };
      if (!fitted) { if (news.far > 2) tell('alone', 'Only the red one turns! Its teeth do not touch the others.'); }
      else if (news.far > 3 && !news.ways) tell('ways', 'Red goes one way, and yellow goes the other way!');
      else if (news.far > 9) tell('fast', 'Red goes around once, and the little green one goes around two times!');
    },
  };
}
