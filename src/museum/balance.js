import * as THREE from 'three';
import { box, card, matte, mesh, metal, table, things, touchBox, wood as timber } from './things.js';

// Heavy or light: a real balance. The beam turns until the pull of the two pans and the beam's own weight agree.
// Children often judge weight by size, so the biggest thing here (the beach ball) is one of the lightest.
// Weights in grams, chosen so level can be discovered: two blocks = an apple, apple + block = the stone, ball = duck.
const GOODS = [
  { id: 'beachBall', name: 'beach ball', grams: 40, half: 0.21, icon: '<circle cx="20" cy="20" r="15" fill="#fff"/><path d="M20 5c-9 8-9 22 0 30 9-8 9-22 0-30z" fill="#ff5a5f"/>' },
  { id: 'stone', name: 'stone', grams: 240, half: 0.12, icon: '<path d="M6 27c0-9 7-15 15-15s14 6 13 14c-1 6-27 7-28 1z" fill="#9aa1ad"/>' },
  { id: 'apple', name: 'apple', grams: 160, half: 0.135, icon: '<path d="M20 13c6-4 14 0 13 9-1 8-7 14-13 11-6 3-12-3-13-11-1-9 7-13 13-9z" fill="#e23b43"/><path d="M20 13V6"/>' },
  { id: 'block', name: 'wooden block', grams: 80, half: 0.088, icon: '<rect x="8" y="8" width="24" height="24" rx="4" fill="#e2574c"/>' },
  { id: 'block', name: 'wooden block', grams: 80, half: 0.088, icon: '<rect x="8" y="8" width="24" height="24" rx="4" fill="#e2574c"/>' },
  { id: 'duck', name: 'toy duck', grams: 40, half: 0.16, icon: '<path d="M12 24c-5-1-6-6-5-9 3 3 6 2 8 1-2-6 1-10 5-10s6 3 5 7l5 1-5 3c4 5 2 13-6 13s-8-4-7-6z" fill="#ffc91f"/>' },
];
const TOP = 0.8, PIVOT = 2.42, ARM = 1.0, HANG = 0.98, Z = -0.28, TRAY_Z = 0.74;
const SLOTS = [[0, 0, 0.06], [-0.27, 0, -0.1], [0.27, 0, -0.1], [0, 0.25, -0.2], [-0.2, 0.25, 0.1], [0.2, 0.25, 0.1]];

export function createBalance({ sound, say, setActions }) {
  const root = new THREE.Group(), wood = timber('#a8693a', 0.5), brass = metal('#e2b04a', 0.24), turned = (pts, m, x, y, z) => mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(90), 40), m, x, y, z); brass.side = THREE.DoubleSide;
  root.add(table(3.4, 2.1, TOP, 0.1), box(3.1, 0.05, 0.5, matte('#3f8f9a', 0.95, 'cloth'), 0, TOP + 0.025, TRAY_Z, 0.02));
  /* a turned wooden column on a round foot, with a brass cap */
  const H = PIVOT - TOP; root.add(turned([[0.001, 0], [0.34, 0], [0.36, 0.03], [0.34, 0.07], [0.2, 0.1], [0.11, 0.15], [0.09, 0.22], [0.13, 0.28], [0.08, 0.34], [0.06, 0.5], [0.075, 0.8], [0.055, H - 0.4], [0.09, H - 0.34], [0.06, H - 0.28], [0.05, H - 0.1], [0.001, H - 0.1]], wood, 0, TOP, Z - 0.1), box(0.09, 0.2, 0.05, brass, 0, PIVOT - 0.06, Z - 0.1, 0.02));
  const beam = new THREE.Group(); beam.position.set(0, PIVOT, Z); root.add(beam);
  const knob = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.14, 32).rotateX(Math.PI / 2), brass); // the beam: thick in the middle, thin at the ends
  const bar = new THREE.Shape(); bar.moveTo(-ARM - 0.05, -0.02); bar.quadraticCurveTo(-0.4, -0.03, 0, -0.075); bar.quadraticCurveTo(0.4, -0.03, ARM + 0.05, -0.02); bar.lineTo(ARM + 0.05, 0.025); bar.quadraticCurveTo(0.45, 0.035, 0, 0.09); bar.quadraticCurveTo(-0.45, 0.035, -ARM - 0.05, 0.025); bar.closePath();
  beam.add(mesh(new THREE.ExtrudeGeometry(bar, { depth: 0.03, bevelSize: 0.01, bevelThickness: 0.012, bevelSegments: 4, curveSegments: 24 }).translate(0, 0, -0.015), brass), knob, turned([[0.001, 0], [0.03, 0.01], [0.02, 0.03], [0.045, 0.07], [0.02, 0.12], [0.001, 0.15]], brass, 0, 0.08, 0)); knob.scale.setScalar(0.62);
  // a pointer on the beam and a mark on the post: when they line up, the two sides weigh the same
  const hand = mesh(new THREE.ConeGeometry(0.028, 0.4, 4).rotateY(Math.PI / 4).rotateX(Math.PI), matte('#d8332f', 0.4), 0, -0.22, 0.07); hand.scale.z = 0.4; beam.add(hand);
  const mark = mesh(new THREE.ConeGeometry(0.045, 0.09, 4).rotateY(Math.PI / 4), matte('#ffffff', 0.5), 0, PIVOT - 0.5, Z + 0.05); mark.scale.z = 0.4; root.add(mark);

  const cord = matte('#c9a36a', 0.95, 'cloth');
  /* for the story: a painting of Egypt, where the oldest scales we know of come from */
  const scene = new THREE.Group(), art = card(3.3, 1.75, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#f7b267'); sky.addColorStop(0.65, '#fde3b0'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(w * 0.8, h * 0.24, h * 0.1, 0, 7); g.fill();
    for (const [x, s] of [[0.24, 0.52], [0.52, 0.36], [0.7, 0.2]]) { const b = h * 0.74, k = s * h; g.fillStyle = '#e2b060'; g.beginPath(); g.moveTo(w * x, b - k); g.lineTo(w * x - k * 0.8, b); g.lineTo(w * x + k * 0.25, b); g.fill(); g.fillStyle = '#bd8842'; g.beginPath(); g.moveTo(w * x, b - k); g.lineTo(w * x + k * 0.25, b); g.lineTo(w * x + k * 0.8, b - k * 0.06); g.fill(); g.strokeStyle = '#a8763a55'; g.lineWidth = 2; for (let i = 1; i < 9; i++) { const q = i / 9; g.beginPath(); g.moveTo(w * x - k * 0.8 * q, b - k * (1 - q)); g.lineTo(w * x + k * 0.25 * q, b - k * (1 - q)); g.stroke(); } }
    g.fillStyle = '#e9c27d'; g.fillRect(0, h * 0.735, w, h); g.fillStyle = '#4e9ec4'; g.beginPath(); g.moveTo(0, h * 0.84); g.bezierCurveTo(w * 0.3, h * 0.78, w * 0.6, h * 0.92, w, h * 0.82); g.lineTo(w, h * 0.93); g.bezierCurveTo(w * 0.6, h, w * 0.3, h * 0.88, 0, h * 0.95); g.fill();
    for (const [x, k] of [[0.07, 1], [0.93, 1.1], [0.86, 0.75]]) { g.strokeStyle = '#7a5230'; g.lineWidth = h * 0.022 * k; g.beginPath(); g.moveTo(w * x, h * 0.82); g.quadraticCurveTo(w * x + 8, h * 0.65, w * x + 4, h * (0.82 - 0.32 * k)); g.stroke(); g.strokeStyle = '#4f8a3a'; g.lineWidth = h * 0.02 * k; for (let i = 0; i < 7; i++) { const a = -3.4 + i * 0.6; g.beginPath(); g.moveTo(w * x + 4, h * (0.82 - 0.32 * k)); g.quadraticCurveTo(w * x + Math.cos(a) * h * 0.09 * k, h * (0.76 - 0.32 * k) + Math.sin(a) * h * 0.05, w * x + Math.cos(a) * h * 0.17 * k, h * (0.84 - 0.32 * k) + Math.sin(a) * h * 0.02); g.stroke(); } }
  }, 700); art.material.transparent = false; art.position.z = 0.035; scene.add(box(3.42, 1.87, 0.06, wood, 0, 0, 0, 0.02), art); scene.position.set(0, TOP + 0.98, -0.88); scene.visible = false; root.add(scene); let staged = 0, up = 0;
  const pans = [-1, 1].map((side) => {
    const g = new THREE.Group(); root.add(g);
    const pts = [[0, 0], [0.4, 0], [0.5, 0.035], [0.53, 0.1], [0.505, 0.1], [0.48, 0.05], [0.4, 0.025], [0, 0.025]].map(([x, y]) => new THREE.Vector2(x, y));
    const dish = mesh(new THREE.LatheGeometry(pts, 64), brass); dish.position.y = -HANG; g.add(dish);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI / 2, end = new THREE.Vector3(Math.cos(a) * 0.51, -HANG + 0.09, Math.sin(a) * 0.51);
      g.add(mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(), end), 1, 0.009, 8), cord), mesh(new THREE.SphereGeometry(0.02, 14, 10), brass, end.x, end.y, end.z));
    }
    g.add(mesh(new THREE.SphereGeometry(0.045, 20, 14), brass));
    const hit = touchBox(1.05, 0.5, 1, 0, -HANG + 0.1, 0); g.add(hit);
    return { side, g, hit, items: [] };
  });

  const p = new THREE.Vector3();
  const items = GOODS.map((spec, i) => {
    const body = new THREE.Group().add(things[spec.id]()), home = new THREE.Vector3((i - 2.5) * 0.51, TOP + 0.05 + spec.half, TRAY_Z), hit = touchBox(0.48, 0.48, 0.48, 0, 0, 0);
    body.add(hit); body.position.copy(home); body.rotation.y = -0.35; root.add(body);
    return { ...spec, body, home, hit, pan: null, slot: 0, t: 1, landed: true, from: new THREE.Vector3() };
  });
  let angle = 0, spin = 0, calm = 9, told = true, asked = null, round = 0; const tag = new THREE.Vector3();

  const place = (it, out) => (it.pan ? out.copy(it.pan.g.position).add(p.set(SLOTS[it.slot][0], -HANG + 0.03 + SLOTS[it.slot][1] + it.half, SLOTS[it.slot][2])) : out.copy(it.home));
  function move(it, pan) {
    if (it.pan) it.pan.items = it.pan.items.filter((o) => o !== it);
    it.pan = pan;
    if (pan) { it.slot = SLOTS.findIndex((_, s) => !pan.items.some((o) => o.slot === s)); pan.items.push(it); }
    it.from.copy(it.body.position); it.t = 0; it.landed = false; it.wait = false; calm = 0; told = false; sound.pop(pan ? 1 : 1.3);
  }
  const clear = () => items.forEach((it) => it.pan && move(it, null));
  const load = (pan) => pan.items.reduce((n, o) => n + (o.landed ? o.grams : 0), 0);

  /* guess first, then look. There is no wrong answer and no score. */
  function guess() {
    if (asked) return;
    clear();
    let a = 0, b = 1; // first the surprising pair: the big light ball and the little heavy stone
    if (round++) { a = Math.floor(Math.random() * items.length); do b = Math.floor(Math.random() * items.length); while (items[b].id === items[a].id); }
    const pair = [items[a], items[b]]; pair.forEach((it, i) => { move(it, pans[i]); it.wait = true; });
    asked = pair;
    say(`Which one is heavier? The ${pair[0].name}, or the ${pair[1].name}?`);
    setActions(pair.map((it, i) => ({ id: 'pick' + i, label: { 'beach ball': 'Beach ball', 'toy duck': 'Toy duck', 'wooden block': 'Block' }[it.name] ?? it.name[0].toUpperCase() + it.name.slice(1), icon: it.icon, run() { if (!asked) return; asked = null; pair.forEach((o) => { o.wait = false; o.guess = it; }); calm = 0; told = false; setActions(null); } })));
  }
  function tell() {
    const [L, R] = pans, d = load(R) - load(L), low = d > 0 ? R : L, high = d > 0 ? L : R;
    if (!L.items.length && !R.items.length) return;
    if (!L.items.length || !R.items.length) return say('Down it goes! What can you put on the other side?');
    if (!d) return say('Look, it is level! Both sides weigh the same!');
    if (low.items.length > 1 || high.items.length > 1) return say('That side goes down. It is heavier!');
    const a = low.items[0], b = high.items[0], start = a.guess === a ? 'You guessed it! ' : a.guess ? 'What a surprise! ' : '';
    a.guess = b.guess = null;
    say(start + (a.half < b.half ? `The ${a.name} is little, but it is heavier!` : `The ${a.name} is heavier!`));
  }

  return {
    root, name: 'Heavy or light', color: '#ff9ec4', hello: 'This is a scale. It tells us which thing is heavier. Press Guess!',
    ask: ['Which one do you think is heavier? How can we find out?', 'Is the big one always the heavy one?', 'Can you make both sides level?'],
    home: 'Hold a big empty box in one hand and a small full can in the other. Which is heavier? Then hang two bags on a coat hanger to make a scale.',
    science: 'A balance compares two weights. Gravity pulls on both pans, and the beam turns until the pulls and its own weight even out, so equal loads sit level. Size is a poor guide to weight, because materials differ in density: a beach ball is mostly air, while a stone packs much more matter into a small space. The oldest signs of balance scales, sets of stone weights and later pictures, come mostly from Egypt, more than 4,500 years ago.',
    names: [['Beach ball', 0], ['Apple', 2], ['Blocks', 3], ['Toy duck', 5]].map(([w, i]) => [w, () => (items[i].pan || items[i].t < 1 ? null : tag.set(items[i].home.x + (i === 3 ? 0.25 : 0), TOP + 0.02, TRAY_Z + 0.42))]),
    next: () => (asked || !told || calm < 0.8 ? null : 'guess'),
    story: [
      { say: 'Long, long ago, people wanted to share and trade. But how can you make it fair?', do() { asked = null; setActions(null); clear(); staged = 1; }, hold: 2 },
      { say: 'In Egypt, more than four thousand years ago, people already used scales a lot like this one.', hold: 2 },
      { say: 'One beam, and two pans that hang from it. When both are empty, the beam is level.', hold: 2, see: { at: [0, 2.05, -0.2], w: 2.9, h: 1.3, pitch: 0.15 } },
      { say: 'On one side they put a stone. Everybody agreed how heavy that stone was.', do() { move(items[1], pans[0]); told = true; }, hold: 3, see: null },
      { say: 'Down it goes! Gravity pulls on the stone, and the stone pulls down the pan.', hold: 2, see: { at: [-0.7, 1.6, 0], w: 2.2, h: 1.4, pitch: 0.2 } },
      { say: 'On the other side goes the thing you want to weigh. Let us try an apple.', do() { move(items[2], pans[1]); told = true; }, hold: 3, see: null },
      { say: 'Not enough! The stone is still heavier. So we add something small, a wooden block.', hold: 1.5 },
      { say: 'Down, down, and look! Now it is level. Both sides weigh the same!', do() { move(items[3], pans[1]); told = true; }, hold: 4.5 },
      { say: 'With stones like that, everyone could check. A scale does not guess, and it is fair to all.', do() { staged = 0; }, hold: 2 },
    ],
    show: () => { const it = items.find((i) => !i.pan) ?? items[0]; return [it.body.position]; },
    view: { at: [0, 1.62, 0.1], w: 3.5, h: 2.35, pitch: 0.2 },
    facts: ['The heavy side goes down, and the light side goes up.', 'Big does not always mean heavy! The beach ball is full of air, and air is very light.', 'When both sides weigh the same, the scale stays level.'],
    actions: [
      { id: 'guess', label: 'Guess', icon: '<path d="M13 14c0-5 3-8 7.500-8S28 9 28 13c0 5-7 5-7 11" stroke-width="5"/><path d="M21 33h.1" stroke-width="6"/>', run: guess },
      { id: 'clear', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { clear(); sound.pop(0.8); told = true; } },
    ],
    leave() { staged = 0; asked = null; clear(); told = true; },
    tap(ray) {
      if (asked) return;
      const h = ray.intersectObjects(items.map((i) => i.hit))[0]; if (!h) return;
      const it = items.find((i) => i.hit === h.object);
      it.guess = null;
      // a new thing goes on the lighter side, so adding things one by one leads towards level
      const sum = (pan) => pan.items.reduce((n, o) => n + o.grams, 0);
      it.pan ? move(it, null) : move(it, pans[sum(pans[1]) < sum(pans[0]) ? 1 : 0]);
    },
    items, get angle() { return angle; },
    update(dt, t, active) {
      if (staged && !document.body.classList.contains('telling')) staged = 0;
      up += (staged - up) * (1 - Math.exp(-5 * dt)); scene.visible = up > 0.01; scene.scale.set(1, Math.max(0.001, up), 1); scene.position.y = TOP + 0.935 * up;
      const d = (load(pans[1]) - load(pans[0])) / 1000, total = (load(pans[0]) + load(pans[1])) / 1000, n = 4, h = dt / n;
      for (let i = 0; i < n; i++) {
        // torque of the pans against the beam's own weight, hung a little below the pivot
        const pull = 9.8 * (d * Math.cos(angle) - 0.5 * Math.sin(angle)), inertia = 0.22 + total;
        spin += (pull / inertia) * h; spin *= Math.exp(-2.1 * h); angle += spin * h;
        if (Math.abs(angle) > 0.36) { angle = Math.sign(angle) * 0.36; if (Math.abs(spin) > 0.4) sound.thud(); spin *= -0.15; }
      }
      beam.rotation.z = -angle;
      for (const o of pans) { o.g.position.set(o.side * ARM * Math.cos(angle), PIVOT - o.side * ARM * Math.sin(angle), Z); }
      let busy = false;
      for (const it of items) {
        const b = it.body, goal = place(it, (it.goal ??= new THREE.Vector3()));
        if (it.t < 1) {
          it.t = Math.min(1, it.t + dt / 0.6); if (it.wait) it.t = Math.min(it.t, 0.62);
          const k = it.t, s = k * k * (3 - 2 * k); b.position.lerpVectors(it.from, goal, s); b.position.y += Math.sin(s * Math.PI) * 0.55; busy = true;
          if (it.t === 1) { it.landed = true; it.pan ? (it.grams > 100 ? sound.thud() : sound.plop(0.7)) : sound.click(); }
        } else b.position.copy(goal);
      }
      if (!busy && !asked) calm += dt;
      if (active && !told && calm > 1.3) { told = true; tell(); }
    },
  };
}
