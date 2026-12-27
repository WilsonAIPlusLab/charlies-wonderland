import * as THREE from 'three';
import { box, bumps, glass, matte, mesh, narrator, table, touchBox, water as wet, wood } from './things.js';

// One lump of clay, three shapes, always the same amount of clay (the volumes below really are equal). A ball and a flat
// pancake push away too little water and sink. A bowl pushes away more water than it weighs, until too many marbles go in.
const TOP = 0.6, W = 2.1, D = 1.15, LEVEL = TOP + 0.78, FLOOR = TOP + 0.05, Z = -0.12, X = -0.45, CLAY = 0.0335, HEAVY = 1.7, MARBLE = 0.005, MV = 0.002, R = 0.46, H = 0.3, NP = 48, S = THREE.MathUtils.smoothstep, OUT = new THREE.Vector3(1.25, 0, 0.35);
const mass = CLAY * HEAVY;
/* three outlines with the same number of points, from the middle underneath, round the edge, to the middle on top */
const ring = (f) => Array.from({ length: NP }, (_, i) => f(i / (NP - 1)));
const SHAPES = [
  { id: 'ball', name: 'ball', tall: 0.4, pts: ring((k) => [Math.sin(k * Math.PI) * 0.2, 0.2 - Math.cos(k * Math.PI) * 0.2]) },
  { id: 'pancake', name: 'pancake', tall: 0.082, pts: ring((k) => { const a = k * Math.PI, c = Math.cos(a), s = Math.sin(a); return [0.36 * Math.min(1, s * 1.5) ** 0.7, 0.041 - 0.041 * Math.sign(c) * Math.min(1, Math.abs(c) * 1.6)]; }) },
  { id: 'boat', name: 'boat', tall: H, pts: ring((k) => (k < 0.5 ? [R * k * 2, H * (k * 2) ** 2] : [(R - 0.05) * (1 - k) * 2, H - 0.2507 + 0.2507 * ((1 - k) * 2) ** 2])) },
];
export function createBoat({ sound, say, spray }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.6, 1.7, TOP, 0), box(0.95, 0.05, 1, wood('#c98f4e'), 1.25, TOP + 0.015, 0.25, 0.02));
  const pane = glass(); for (const [w, d, x, z] of [[W, 0.03, 0, D / 2], [W, 0.03, 0, -D / 2], [0.03, D, -W / 2, 0], [0.03, D, W / 2, 0]]) { const m = mesh(new THREE.BoxGeometry(w, 1.05, d), pane, X + x, TOP + 0.525, Z + z); m.castShadow = false; m.renderOrder = 4; root.add(m); }
  for (const [w, d, x, z] of [[W + 0.06, 0.06, 0, -D / 2], [0.06, D, -W / 2, 0], [0.06, D, W / 2, 0]]) root.add(box(w, 0.05, d, wood('#e3b273'), X + x, TOP + 1.05, Z + z, 0.02));
  root.add(box(W, 1.05, 0.03, '#f3fbff', X, TOP + 0.525, Z - D / 2 - 0.02, 0.01), box(W, 0.04, D, '#e9f6fb', X, TOP + 0.02, Z, 0.01));
  const dry = { value: new THREE.Vector2(0.0001, 0.0001) }; // no water is drawn inside the floating boat
  const clear = (c, o, top) => { const m = wet(c, o); m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide; m.onBeforeCompile = (s) => { s.uniforms.dry = dry; s.vertexShader = 'varying vec3 vIn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vIn = position;'); s.fragmentShader = 'uniform vec2 dry; varying vec3 vIn;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n if (vIn.y > ${top.toFixed(4)} && length(vIn.xz / dry) < 1.0) discard;`); }; m.customProgramCacheKey = () => 'dry' + top; return m; };
  const water = mesh(new THREE.BoxGeometry(W - 0.04, LEVEL - TOP - 0.04, D - 0.04), clear('#3fb2ee', 0.32, (LEVEL - TOP - 0.04) / 2 - 0.02), X, (LEVEL + TOP) / 2 + 0.02, Z), sg = new THREE.PlaneGeometry(W - 0.04, D - 0.04, 48, 26).rotateX(-Math.PI / 2), sp = sg.attributes.position, surface = mesh(sg, clear('#8fdcff', 0.5, -1), X, LEVEL, Z); water.castShadow = surface.castShadow = false; water.renderOrder = 1; surface.renderOrder = 2; root.add(water, surface);
  const body = new THREE.Group(), lump = new THREE.LatheGeometry(SHAPES[0].pts.map(([x, y]) => new THREE.Vector2(x, y)), 56), lp = lump.attributes.position, angle = Array.from({ length: lp.count }, (_, i) => Math.floor(i / NP) * ((Math.PI * 2) / 56)), clayMat = matte('#e8683f', 0.8, 'skin'); clayMat.side = THREE.DoubleSide; body.add(mesh(lump, clayMat)); root.add(body);
  /* a dish of marbles */
  root.add(mesh(new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.28, 0.1], [0.26, 0.1], [0.19, 0.02], [0, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)), 36), matte('#7f8ff0', 0.5), 1.28, TOP + 0.04, 0.0)); const dish = root.children.at(-1); dish.position.set(1.42, TOP + 0.04, -0.12);
  const tint = ['#ff4f7b', '#2f8fe0', '#ffc91f', '#4fb35a', '#8a5fd0'], tints = tint.map((k) => matte(k, 0.1)), bead = (i) => mesh(new THREE.SphereGeometry(0.062, 24, 18), tints[i % 5]); for (let i = 0; i < 6; i++) { const m = bead(i + 2); m.position.set(1.42 + Math.cos(i * 1.256) * (i ? 0.11 : 0), TOP + 0.11 + (i ? 0 : 0.06), -0.12 + Math.sin(i * 1.256) * (i ? 0.11 : 0)); root.add(m); }
  const SEAT = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [Math.cos(i * 1.047) * 0.14, Math.sin(i * 1.047) * 0.14]), [0.06, 0.05], [-0.06, -0.03], [0.02, -0.08]].map(([x, z], i) => new THREE.Vector3(x, (i > 6 ? 0.19 : i ? 0.14 : 0.115), z));
  const marbles = SEAT.map((s, i) => { const m = bead(i); m.visible = false; root.add(m); return { m, s, state: 'off', t: 0, p: new THREE.Vector3() }; });
  const hits = [touchBox(0.7, 0.55, 0.6, 1.42, TOP + 0.2, -0.2), touchBox(0.8, 0.6, 0.55, 1.28, TOP + 0.25, 0.55), touchBox(W, 1.2, D, X, TOP + 0.55, Z)]; root.add(...hits);
  let now = 0, was = 0, morph = 1, where = 'out', y = 0, v = 0, t0 = 0, full = false, tilt = 0, ringAt = 9, from = new THREE.Vector3(), best = 0; const p = new THREE.Vector3(), q = new THREE.Vector3();
  const home = () => q.set(OUT.x, TOP + 0.045, OUT.z + 0.13);
  const mold = () => { const e = S(morph, 0, 1), a = SHAPES[was].pts, b = SHAPES[now].pts; for (let i = 0; i < lp.count; i++) { const j = i % NP, r = a[j][0] + (b[j][0] - a[j][0]) * e, h = a[j][1] + (b[j][1] - a[j][1]) * e; const long = 1 + 0.12 * ((was === 2 ? 1 - e : 0) + (now === 2 ? e : 0)), sx = Math.sin(angle[i]), cz = Math.cos(angle[i]), w = 1 + 0.035 * bumps(sx * 2.2, h * 9, cz * 2.2, 2); lp.setXYZ(i, r * sx * long * w, h, (r * cz * w) / long); } // the boat is a little longer than wide, with the same volume; fingers left soft dents
    lp.needsUpdate = true; lump.computeVertexNormals(); };
  mold(); body.position.copy(home());
  const aboard = () => marbles.filter((m) => m.state === 'in').length, loaded = () => marbles.filter((m) => m.state !== 'off').length;
  const empty = () => marbles.forEach((m) => { m.state = 'off'; m.m.visible = false; });
  function go(to) { if (where === to || where.startsWith('to')) return; from.copy(body.position); t0 = 0; where = to === 'in' ? 'toIn' : 'toOut'; if (to === 'out') empty(); full = false; sound.pop(to === 'in' ? 1 : 0.8); }
  function make(k) { if (morph < 1) return; if (where !== 'out') go('out'); was = now; now = k; morph = 0; talk.reset(); sound.boing(0.8); }
  function shape() { if (morph < 1) return; make((now + 1) % 3); talk.hurry(); talk.speak(['Roll it into a ball! Will a ball float?', 'Squish! A flat pancake. Will it float?', 'Now a boat, with sides all around! Will it float?'][now]); }
  let queue = 0, gap = 0, tested = new Set();
  function reset() { empty(); full = false; queue = 0; tested.clear(); talk.reset(); if (where !== 'out') go('out'); if (now) { morph = 1; was = now; now = 0; morph = 0; } }
  function marble() {
    if (where !== 'in' || now !== 2 || full) { talk.hurry(); talk.speak(full ? 'It sank! Press Start over to try again.' : now !== 2 ? 'The marbles would roll off. Can you make a boat?' : 'Put the boat in the water first!'); sound.pop(0.7); return; }
    const m = marbles.find((k) => k.state === 'off'); if (!m || loaded() > 9) return; m.state = 'fly'; m.t = 0; m.m.visible = true; sound.pop(1 + loaded() * 0.06);
  }
  // how much water the shape pushes away when its bottom is d below the surface
  const pushed = (d) => { if (d <= 0) return 0; if (now === 2 && !full) return d >= H ? CLAY : (Math.PI / 2) * ((R * R) / H) * d * d; return CLAY * S(d, 0, SHAPES[now].tall); };
  return {
    root, name: 'Clay boat', color: '#7ab8f5', rugColor: '#ff9f7a', hello: 'Here is a ball of clay and a tank of water. Will it float? Press Put it in!',
    ask: ['Why did the ball sink?', 'What is different about the boat?', 'How many marbles can it carry?'],
    home: 'Drop a ball of modeling clay in a bowl of water. Then press the same clay into a boat and load it with coins. Stay close: water and small things need a grown-up.',
    science: 'Water pushes up on anything in it, with a force equal to the weight of the water that is pushed aside (Archimedes worked this out about 2,250 years ago). Modeling clay is heavier than the same volume of water, so a solid ball or pancake sinks. Shaped as a boat, the same clay encloses air and pushes aside much more water, so it floats once that water weighs as much as the boat and its load. Every marble makes it settle lower; when water comes over the side, it sinks. Steel ships float for the same reason.',
    names: [['Clay', () => (where === 'out' && morph === 1 ? new THREE.Vector3(OUT.x, TOP + 0.03, 0.8) : null)], ['Water', [X - 0.75, TOP + 0.35, Z + D / 2 + 0.03]], ['Marbles', [1.42, TOP + 0.42, -0.12]]],
    next: () => (morph < 1 || where.startsWith('to') || marbles.some((m) => m.state === 'fly') || queue ? null : where === 'out' ? (tested.has(now) ? 'shape' : 'water') : t0 < 1.6 ? null : now !== 2 ? 'shape' : full || loaded() > 9 ? 'again' : 'marble'),
    show: () => [where === 'in' && now === 2 && !full ? new THREE.Vector3(1.42, TOP + 0.15, -0.1) : p.copy(body.position).add(new THREE.Vector3(0, 0.15, 0.1)).clone()],
    view: { at: [0, 1.25, 0.05], w: 3.6, h: 1.95, pitch: 0.4 },
    facts: ['It is the same clay every time. Only the shape is new!', 'Water pushes up on everything in it. A boat pushes lots of water away, so the water pushes back harder and holds it up!', 'Big ships are made of heavy steel. They float because of their wide shape, with lots of air inside.'],
    story: [
      { say: 'Here is a lump of clay. It is heavier than water. What will happen when it goes in?', do: reset, hold: 1.5, see: null },
      { say: 'Plop! The little ball pushes only a little water away. Down it goes, to the bottom.', do: () => go('in'), hold: 3, see: { at: [X, TOP + 0.55, 0], w: 2.2, h: 1.3, pitch: 0.2 } },
      { say: 'Long, long ago lived a Greek thinker named Archimedes. He wondered why some things float.', hold: 1.5 },
      { say: 'He found that water pushes up! The more water you push away, the harder it pushes back.', do: () => make(2), hold: 2.5, see: null },
      { say: 'So let us give the same clay a wide shape, with sides all around. In it goes!', do: () => go('in'), hold: 3 },
      { say: 'It floats! The boat pushes lots of water away, and the water holds it up.', hold: 2, see: { at: [X, TOP + 0.7, 0], w: 1.7, h: 1, pitch: 0.12 } },
      { say: 'Some marbles climb aboard. One, two, three! With each one, the boat sits a little lower.', do() { queue = 3; gap = 0.6; }, hold: 4.5 },
      { say: 'Big ships are made of steel, and steel is very heavy. But they are wide, with lots of air inside.', hold: 1, see: null },
      { say: 'That is why a giant ship floats, just like your little clay boat!', hold: 1.5 },
    ],
    actions: [
      { id: 'shape', label: 'New shape', icon: '<circle cx="11" cy="12" r="7" fill="#ff8a5c"/><path d="M8 25h28c-2 9-8 11-14 11S10 34 8 25z" fill="#ff8a5c"/><path d="M23 8c6-1 9 2 9 9M28 13l4 5 5-4" stroke-width="3"/>', run: shape },
      { id: 'water', get label() { return where === 'out' || where === 'toOut' ? 'Put it in' : 'Take it out'; }, icon: '<path d="M13 19V4M8 9l5-5 5 5M27 4v15M22 14l5 5 5-5" stroke-width="3.500"/><path d="M4 27q4-4 8 0t8 0 8 0 8 0v9H4z" fill="#49b4ee"/>', run: () => go(where === 'out' ? 'in' : 'out') },
      { id: 'marble', label: 'Add a marble', icon: '<circle cx="20" cy="20" r="13" fill="#2f8fe0"/><path d="M13 17c2-4 5-5 8-5" stroke="#fff" stroke-width="3.500"/>', run: marble },
      { id: 'again', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { reset(); sound.pop(0.8); talk.speak('A ball of clay again. Will it float?'); } },
    ],
    get state() { return { shape: SHAPES[now].id, where, full, marbles: aboard(), low: +(LEVEL - body.position.y).toFixed(3), best }; },
    tap(ray) { const h = ray.intersectObjects(hits)[0]; if (!h) return; if (h.object === hits[0]) marble(); else if (h.object === hits[1]) { if (where === 'out') go('in'); else go('out'); } else go(where === 'out' ? 'in' : 'out'); },
    update(dt, t, active) {
      talk.tick(dt); if (queue && (gap -= dt) < 0) { gap = 0.95; queue--; if (where === 'in' && now === 2) marble(); } if (morph < 1) { morph = Math.min(1, morph + dt / 0.8); mold(); }
      const inner = p.set(X, 0, Z);
      if (where === 'toIn' || where === 'toOut') { t0 += dt / 0.8; const e = S(t0, 0, 1), to = where === 'toIn' ? inner.setY(now === 2 ? LEVEL - 0.19 : LEVEL + 0.25) : home(); body.position.lerpVectors(from, to, e); body.position.y += Math.sin(Math.min(1, t0) * Math.PI) * (where === 'toIn' ? 0.45 : 0.75); tilt *= 1 - Math.min(1, dt * 8); if (t0 >= 1) { where = where === 'toIn' ? 'in' : 'out'; if (where === 'in') tested.add(now); v = 0; t0 = 0; ringAt = 9; if (where === 'out') { body.position.copy(home()); sound.thud(); } } }
      else if (where === 'in') {
        t0 += dt; const n = 6, h = dt / n, m = mass + aboard() * MARBLE; for (let i = 0; i < n; i++) {
          const d = LEVEL - body.position.y; if (now === 2 && !full && d > H * 0.995) { full = true; if (active) { sound.plop(0.6); sound.drain(); } } // water comes in over the side
          const up = pushed(d) + (full ? aboard() * MV : 0), wet = Math.min(1, Math.max(0, d) / 0.15); v += ((up - m) / m) * 9.8 * h; v *= Math.exp(-(full || now !== 2 ? 4.5 : 7) * wet * h); body.position.y += v * h;
        }
        if (ringAt > 8 && body.position.y < LEVEL) { ringAt = 0; if (active) { sound.plop(0.9); spray(p.set(X, LEVEL, Z).add(root.position), { n: 16, color: '#9be0ff', up: 2, out: 0.8 }); } }
        if (body.position.y < FLOOR) { if (v < -0.25 && active) sound.thud(); body.position.y = FLOOR; v = 0; }
        const floats = now === 2 && !full; tilt += ((floats ? Math.sin(t * 1.6) * 0.045 : full && body.position.y > FLOOR + 0.02 ? 0.3 : 0) - tilt) * Math.min(1, dt * 4); body.position.x = X; body.position.z = Z;
      }
      body.rotation.z = tilt; ringAt += dt; const draft = now === 2 && morph === 1 && !full && where !== 'out' ? LEVEL - body.position.y : 0, rr = draft > 0 && Math.abs(body.position.x - X) < 0.3 ? R * Math.sqrt(Math.min(1, draft / H)) * 0.97 : 0.0001; dry.value.set(rr * 1.12, rr / 1.12);
      for (const k of marbles) { if (k.state === 'off') continue; body.updateMatrix(); q.copy(k.s).applyMatrix4(body.matrix); if (k.state === 'fly') { k.t += dt / 0.7; const e = S(k.t, 0, 1); k.m.position.set(1.42 + (q.x - 1.42) * e, TOP + 0.2 + (q.y - TOP - 0.2) * e + Math.sin(Math.min(1, k.t) * Math.PI) * 0.75, -0.12 + (q.z + 0.12) * e); if (k.t >= 1) { k.state = 'in'; v -= 0.05; best = Math.max(best, aboard()); if (active) { sound.clink(0.8); if (aboard() < 9) { talk.hurry(); talk.speak(['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'][aboard() - 1] + '!'); } } } } else k.m.position.copy(q); }
      const near = ringAt < 4 ? 1 : 0; for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), z = sp.getZ(i), d = Math.hypot(x, z); sp.setY(i, Math.sin(x * 5 + t * 1.6) * 0.005 + Math.sin(z * 9 - t * 1.3) * 0.004 + (near ? Math.sin(d * 16 - ringAt * 10) * 0.04 * Math.exp(-ringAt * 1.6 - (d - ringAt * 0.7) ** 2 * 6) : 0)); } sp.needsUpdate = true; sg.computeVertexNormals();
      if (!active || where !== 'in' || t0 < 1.4) return;
      if (full) talk.remark('full', 'Glug, glug! Too heavy. The water came in and it sank!'); else if (now === 2) { if (!loaded()) talk.remark('boat', 'The boat floats! Can it carry marbles?'); } else talk.remark(SHAPES[now].id, `The ${SHAPES[now].name} sinks! What if we change its shape?`);
    },
  };
}
