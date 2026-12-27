import * as THREE from 'three';
import { mix, smoothstep } from '../lib/sdf.js';

// What each sea animal does when it is fed, plays, hurries, says hello or is touched. Every one does it its own way.
// These are little scripts for swimmer.js: `yield*` one step after the other.

const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const bump = (a, b, c, t) => smoothstep(a, b, t) * smoothstep(c, b, t);

// Food stays with the scene; each animal keeps its own few pieces.
const larder = new WeakMap();
const snacks = (me, kind, n, size) => { let list = larder.get(me); if (!list) larder.set(me, (list = Array.from({ length: n }, () => me.tank.food(kind, size)))); list.forEach((q) => { q.visible = false; q.rotation.set(0, 0, 0); }); return list; };
const tidy = (list) => list.forEach((q) => (q.visible = false));

// Take something into the mouth. `wide`: how far the jaw opens.
function* bite(me, snack, { speed, wide = 0.5, near = 0.2, max = 7 } = {}) {
  yield* me.go(snack.position, { byMouth: true, near: near * Math.sqrt(me.SIZE * me.spec.size) + 0.06, speed: speed ?? me.spec.speed * 1.2, quick: 1.9, max, steep: true, pose: (far) => ({ jaw: wide * smoothstep(1.1 + me.radius * 0.5, 0.3, far) }) });
  // the last bit: it is drawn into the mouth
  const from = snack.position.clone(), size = snack.scale.x, m = V(); let t = 0;
  while (t < 0.22) { const k = smoothstep(0, 0.22, t); me.mouth(m); snack.position.lerpVectors(from, m, k); snack.scale.setScalar(size * mix(1, 0.4, k)); t += yield { to: me.ahead(3), speed: me.spec.speed * 0.8, jaw: wide * (1 - k * 0.4) }; }
  snack.visible = false; snack.scale.setScalar(size); me.sound.gulp(); me.burst(4, 0.03);
}
function* laps(me, n, speed, extra = () => ({})) {
  const { tank, P } = me, r = tank.r - me.radius - 1.8, step = 1.05, way = Math.sign(Math.sin(me.S.heading + Math.atan2(P.z - tank.z, P.x - tank.x)) || 1) < 0 ? 1 : -1; let a = Math.atan2(P.z - tank.z, P.x - tank.x), t = 0;
  for (let i = 0; i < n; i++) { a += step * way; const p = V(tank.x + Math.cos(a) * r, mix(...me.spec.depth, 0.55) + Math.sin(i * 1.9) * 0.7, tank.z + Math.sin(a) * r); yield* me.go(p, { speed, near: 2, max: 3.5, quick: 1.3, pose: (far, u) => extra(i, u, (t += 1 / 60)) }); }
}
const wiggle = (sec, big) => function* (me) { yield* me.hold(sec, (k, t) => ({ to: me.ahead(4), speed: me.spec.speed, curl: Math.sin(t * 13) * big * Math.sin(k * Math.PI) })); };
// round and round its own long axis
const spin = (sec, turns = 1) => function* (me) { yield* me.hold(sec, (k) => ({ to: me.ahead(5), speed: me.spec.speed * 1.4, spin: TAU * turns * smoothstep(0, 1, k) })); };
const seenFrom = (me) => (me.viewer ? Math.atan2(-(me.viewer.z - me.P.z), me.viewer.x - me.P.x) : -Math.PI / 2);
// come round to face the visitor, and hang there
function* faceVisitor(me, sec, pose) { const p = me.inside(me.P.clone(), me.radius + 1); yield* me.hold(sec, (k, t) => ({ at: p, face: seenFrom(me) + (me.baby ? 0.5 : -0.5), turn: 2, ...pose(k, t) })); }

/* ---------- dolphin: chases, leaps, plays ball ---------- */
export const dolphinTricks = {
  *own(me) { if (Math.random() < 0.55) yield* me.leap(1.5); else yield* spin(1.8)(me); },
  *feed(me) {
    const fish = snacks(me, 'fish', 1, me.baby ? 0.5 : 0.8)[0], n = me.baby ? 1 : 3;
    try {
      for (let i = 0; i < n; i++) {
        // a quick fish: it darts off, and the dolphin goes after it
        const { tank } = me; let a = Math.atan2(me.P.z - tank.z, me.P.x - tank.x) + 0.55, t = 0, caught = false; const r = tank.r * 0.55, m = V(), way = 1; fish.visible = true;
        const place = () => { fish.position.set(tank.x + Math.cos(a) * r, 5.2 + Math.sin(t * 2.3 + i) * 0.7, tank.z + Math.sin(a) * r); fish.rotation.set(0, Math.PI / 2 - a + Math.PI + Math.sin(t * 14) * 0.2, 0); }; place();
        while (!caught && t < 6.5) {
          const dt = yield { to: fish.position, speed: me.spec.fast * (me.baby ? 0.6 : 0.72), quick: 1.9, steep: true, jaw: 0.42 * smoothstep(1.8, 0.7, me.mouth(m).distanceTo(fish.position)) };
          t += dt; a += dt * way * mix(0.42, 0.05, smoothstep(1.5, 5, t)); place(); caught = me.mouth(m).distanceTo(fish.position) < 0.42;
        }
        yield* bite(me, fish, { wide: 0.42, max: 2.5, speed: me.spec.speed * 1.6 });
        yield* me.hold(0.7, (k) => ({ to: me.ahead(4), speed: me.spec.speed, nod: 0.3 * Math.sin(k * Math.PI), jaw: 0.2 * bump(0, 0.3, 0.7, k) })); // down it goes, whole
      }
      me.hearts();
    } finally { tidy([fish]); }
  },
  *play(me) {
    const { tank } = me, { ball } = tank, under = V();
    if (me.baby) { yield* me.hold(1.5, () => ({ to: ball.root.position, speed: 1.6 })); yield* me.leap(1.2); yield* spin(1.3)(me); yield* me.leap(1.2); me.hearts(); return; }
    for (let i = 0; i < 3; i++) {
      const b = ball.root.position; under.set(mix(b.x, tank.x, 0.15), tank.level - 2.8, mix(b.z, tank.z, 0.15)); yield* me.go(under, { speed: me.spec.fast * 0.6, near: 1.2, max: 6 });
      me.S.sky = true; yield* me.go(b, { speed: me.spec.fast * 0.8, byMouth: true, near: 0.62, max: 2.6, steep: true, quick: 2 });
      if (me.mouth(under).distanceTo(b) < 1.5) { me.dir(under); ball.v.set((tank.x - b.x) * 0.22 + under.x, 6.4, (tank.z - b.z) * 0.22 + under.z); ball.root.position.y += 0.1; me.sound.bounce(1); tank.splash(b.x, b.z, 0.9); } // up it goes!
      me.S.sky = false; if (i < 2) yield* me.hold(1.3, () => ({ to: ball.root.position.clone().setY(tank.level - 1.6), speed: me.spec.speed * 1.6, quick: 1.5 }));
    }
    me.sound.dolphin(1); yield* me.leap(2.5); me.hearts();
  },
  *run(me) { for (let i = 0; i < 3; i++) yield* me.leap(me.baby ? 1.1 : 1.7); },
  *hello(me) { yield* faceVisitor(me, 3, (k, t) => ({ nod: Math.sin(t * 9) * 0.22 * smoothstep(1, 0.7, k), jaw: Math.abs(Math.sin(t * 9)) * 0.22 * smoothstep(0.75, 0.6, k), pitch: 0.25, paddle: 0.6 })); },
  *tap(me) { yield* spin(1.1)(me); },
};

/* ---------- orca: slaps the fish with its tail; mother and calf rub with kelp ---------- */
export const orcaTricks = {
  *own(me) { if (Math.random() < 0.5) yield* me.spyhop(2.6); else yield* spin(3.4)(me); },
  *feed(me) {
    const { tank, P } = me, fish = snacks(me, 'fish', me.baby ? 1 : 3, me.baby ? 0.7 : 1.15);
    try {
      if (me.baby) { const f = fish[0]; f.position.copy(me.ahead(3.2)); f.visible = true; yield* bite(me, f, { wide: 0.4 }); me.hearts(); return; }
      // a little shoal ahead
      const c = V(tank.x + (tank.x - P.x) * 0.25, 4.6, tank.z + (tank.z - P.z) * 0.25); fish.forEach((f, i) => { f.visible = true; f.userData.o = V(Math.cos(i * 1.7) * 0.5, Math.sin(i * 2.3) * 0.35, Math.sin(i * 1.7) * 0.5); f.position.copy(c).add(f.userData.o); });
      const swim = (t) => fish.forEach((f, i) => { f.position.copy(c).add(f.userData.o); f.position.x += Math.sin(t * 3 + i) * 0.12; f.rotation.set(0, i * 1.7 + Math.sin(t * 9 + i) * 0.2, 0); });
      const line = V(c.x - P.x, 0, c.z - P.z).normalize(), past = c.clone().addScaledVector(line, 2.5).setY(c.y - 0.75);
      yield* me.go(past, { speed: me.spec.speed * 1.7, near: 0.55, max: 9, quick: 1.2, pose: (far, t) => { swim(t); return {}; } });
      // SLAP! with the tail
      let hit = false;
      yield* me.hold(1.25, (k, t) => { if (t > 0.62 && !hit) { hit = true; me.sound.thump(); for (const f of fish) tank.bubble(f.position, 9, 0.09, 0.8); fish.forEach((f, i) => { f.rotation.set(2.7, i, 0.3); f.userData.v = V((Math.random() - 0.5) * 1.2, 0.2 + Math.random() * 0.6, (Math.random() - 0.5) * 1.2); }); } if (hit) fish.forEach((f) => { f.userData.v.multiplyScalar(0.97); f.position.addScaledVector(f.userData.v, 1 / 60); }); return { to: me.ahead(3), speed: 0.5, pitch: -0.28 * bump(0, 0.35, 0.9, k), arch: t < 0.42 ? -0.75 * smoothstep(0, 0.42, t) : 1.5 * smoothstep(0.42, 0.62, t) * smoothstep(1.25, 0.75, t) }; });
      for (const f of fish) { f.position.y = Math.min(f.position.y, 6.2); yield* bite(me, f, { wide: 0.48, speed: me.spec.speed * 1.6, max: 5 }); }
      me.hearts();
    } finally { tidy(fish); }
  },
  *play(me) {
    const { kelpBit: K } = me.tank, p = V(), q = V();
    if (me.baby) { // press close, with the kelp in between
      yield* me.hold(17, (k, t) => { me.slot(p, -0.9); const { speed, heading } = me.parent.state, c = Math.cos(heading), s = -Math.sin(heading), on = (p.x - me.P.x) * c + (p.z - me.P.z) * s; p.x += c * 1.4; p.z += s * 1.4; return { to: p, speed: Math.max(0.15, Math.min(3, speed + on * 0.9)), quick: 2, roll: Math.sin(t * 2.1 + 1) * 0.4, curl: Math.sin(t * 2.6) * 0.25 }; });
      me.hearts(); return;
    }
    try {
      yield* me.go(K.root.position, { byMouth: true, near: 0.7, speed: me.spec.speed * 1.5, quick: 1.6, max: 8, pose: (far) => ({ jaw: 0.35 * smoothstep(2.5, 0.9, far) }) });
      K.held = true; me.sound.rustle(); const way = V();
      const ang0 = Math.atan2(me.P.z - me.tank.z, me.P.x - me.tank.x);
      yield* me.hold(11, (k, t) => {
        // slowly round the tank, side by side, rubbing backs
        const ang = ang0 + t * 0.16; way.set(me.tank.x + Math.cos(ang + 0.6) * me.tank.r * 0.48, 4.4, me.tank.z + Math.sin(ang + 0.6) * me.tank.r * 0.48);
        const side = me.calfSide(), h = me.S.heading; me.mouth(p); q.set(me.P.x + side * (me.girth + 0.16) * Math.sin(h), me.P.y + 0.2, me.P.z + side * (me.girth + 0.16) * Math.cos(h));
        K.root.position.lerp(p.lerp(q, smoothstep(0.5, 2.2, t)), 0.2); K.root.rotation.set(Math.PI / 2 * smoothstep(0.5, 2.2, t), h, 0, 'YXZ');
        return { to: way, speed: me.spec.speed * 0.55, roll: Math.sin(t * 2.1) * 0.35, curl: Math.sin(t * 2.6 + 0.6) * 0.18 };
      });
      me.sound.orca(1); me.hearts();
    } finally { K.held = false; }
  },
  *run(me) { yield* laps(me, 4, me.spec.fast * 0.85); yield* me.leap(me.baby ? 1 : 1.7); },
  *hello(me) { yield* faceVisitor(me, 3.4, (k, t) => ({ jaw: 0.42 * bump(0.02, 0.15, 0.5, k) + 0.3 * bump(0.45, 0.6, 0.85, k), nod: Math.sin(t * 5) * 0.12, paddle: 0.7 * smoothstep(0.4, 0.6, k) })); },
  *tap(me) { yield* spin(2.2)(me); },
};

/* ---------- white whale: sucks up its food, blows bubble rings, swims upside down ---------- */
export const belugaTricks = {
  *own(me) { // on its back for a while, just for fun
    if (Math.random() < 0.6) yield* me.hold(5.5, (k) => ({ to: me.ahead(6), speed: me.spec.speed, spin: Math.PI * smoothstep(0, 0.2, k) + Math.PI * smoothstep(0.8, 1, k) }));
    else yield* ringTrick(me, false);
  },
  *feed(me) {
    const { tank } = me, n = me.baby ? 1 : 3, squid = snacks(me, 'squid', 1, me.baby ? 0.7 : 1.1)[0], p = V(), m = V(), hover = V();
    try {
      for (let i = 0; i < n; i++) {
        p.copy(me.ahead(3.2)); const x = p.x - tank.x, z = p.z - tank.z, l = Math.hypot(x, z), k0 = Math.min(1, (tank.r * 0.55) / l); p.x = tank.x + x * k0; p.z = tank.z + z * k0; p.y = tank.bed(p.x, p.z) + 0.07;
        squid.position.copy(p); squid.rotation.set(0, i * 2, 0); squid.visible = true; squid.scale.setScalar(squid.userData.s ??= squid.scale.x);
        // head down over the sand
        const reach = me.spec.nose[0] * me.SIZE, line = V(p.x - me.P.x, 0, p.z - me.P.z).normalize(), tilt = -0.95; hover.copy(p).addScaledVector(line, -Math.cos(tilt) * (reach + 0.35)); hover.y = p.y - Math.sin(tilt) * (reach + 0.4) + 0.1;
        yield* me.go(hover, { near: 0.8, max: 7, speed: me.spec.speed * 1.4 });
        let puffed = false, got = false; const from = p.clone();
        yield* me.hold(3.1, (k, t) => {
          if (t > 1.35 && !puffed) { puffed = true; tank.sandUp(p, 26, 1.1); me.sound.blow(1); me.burst(5, 0.03); } // a jet of water
          if (puffed && t < 2.05) { squid.position.y = from.y + 0.3 * smoothstep(1.35, 1.9, t); squid.rotation.y += 0.05; from.x = squid.position.x; from.z = squid.position.z; }
          if (t >= 2.05 && !got) { const s = smoothstep(2.05, 2.35, t); squid.position.lerp(me.mouth(m), s); squid.scale.setScalar(squid.userData.s * mix(1, 0.4, s)); if (s >= 1) { got = true; squid.visible = false; me.sound.slurp(); } } // and in it goes, whoosh
          return { at: hover, pitch: tilt * smoothstep(0, 0.22, k) * smoothstep(1, 0.88, k), face: Math.atan2(-line.z, line.x), jaw: 0.2 * smoothstep(1.2, 1.4, t) * smoothstep(2.6, 2.4, t), nod: -0.2 * smoothstep(0, 0.3, k) * smoothstep(1, 0.85, k), look: t < 1.2 ? Math.sin(t * 4) * 0.4 : 0 };
        });
      }
      me.hearts();
    } finally { tidy([squid]); }
  },
  *play(me) {
    if (me.baby) { yield* me.hold(2.5, () => ({ to: me.ahead(3), speed: 0.5 })); yield* ringTrick(me, true); yield* spin(2, 1)(me); me.hearts(); return; }
    yield* ringTrick(me, true); yield* ringTrick(me, true); yield* ringTrick(me, false); me.sound.beluga(1); me.hearts();
  },
  *run(me) { yield* laps(me, 5, me.spec.fast, (i, u) => ({ spin: i % 2 ? TAU * smoothstep(0.1, 1.7, u) : 0 })); },
  *hello(me) { yield* faceVisitor(me, 3.4, (k, t) => ({ nod: Math.sin(t * 6) * 0.3 * smoothstep(1, 0.75, k), jaw: Math.abs(Math.sin(t * 11)) * 0.25 * smoothstep(0.8, 0.65, k), paddle: 0.5 })); },
  *tap(me) { me.burst(14, 0.045); yield* faceVisitor(me, 1.9, (k, t) => ({ nod: Math.sin(t * 8) * 0.25, jaw: 0.25 * bump(0, 0.2, 0.7, k), roll: Math.sin(t * 4) * 0.25 })); },
};
// Blow a ring out of the mouth, then swim after it: right through, or pop!
function* ringTrick(me, through) {
  const at = me.inside(me.P.clone(), me.radius + 2.6), way = V(me.tank.x - at.x, 0, me.tank.z - at.z).normalize(), face = Math.atan2(-way.z, way.x), m = V(), d = V(); at.y = Math.min(at.y, 4.6); let ring = null;
  yield* me.go(at, { near: 1, max: 5 });
  yield* me.hold(2.9, (k, t) => { if (t > 1.9 && !ring) { ring = me.tank.hoop(me.mouth(m), me.dir(d), (through ? 0.95 : 0.5) * Math.sqrt(me.SIZE) * 1.1, 1.25); me.sound.pop(); me.sound.blow(1); } return { at, face, turn: 2, jaw: 0.28 * bump(1.5, 1.9, 2.3, t), nod: 0.12 * bump(1.2, 1.8, 2.4, t) }; });
  const p = V(), goal = () => p.copy(ring.m.position).add(V(me.tank.x, 0, me.tank.z)); goal();
  if (through) { yield* me.go(p, { speed: me.spec.speed * 2.6, near: 0.5, max: 4, quick: 2, pose: () => { goal(); return {}; } }); yield* me.hold(1.4, () => ({ to: me.ahead(5), speed: me.spec.speed * 2 })); ring.gone = true; me.tank.bubble(goal(), 14, 0.06, 0.8); } else { yield* me.go(p, { speed: me.spec.speed * 2.2, byMouth: true, near: 0.35, max: 4, quick: 2, pose: (far) => { goal(); return { jaw: 0.35 * smoothstep(1.2, 0.5, far) }; } }); ring.gone = true; me.tank.bubble(goal(), 16, 0.06, 0.5); me.sound.pop(); }
}

/* ---------- reef shark: circles, then snap! ---------- */
const sharkHello = { *hello(me) { const p = me.inside(me.viewer ? me.viewer.clone().setY(me.P.y) : me.ahead(4), me.radius + 1.6); yield* me.go(p, { speed: me.spec.speed * 1.8, near: 1.6, max: 4 }); yield* wiggle(1.6, 0.5)(me); } };
export const reefTricks = {
  ...sharkHello,
  *feed(me) {
    const fish = snacks(me, 'fish', 1, me.baby ? 0.42 : 0.7)[0], n = me.baby ? 1 : 2;
    try {
      for (let i = 0; i < n; i++) {
        const c = me.ahead(3), r = 1.7; c.y = 3.6; fish.position.copy(c); fish.visible = true; const a1 = Math.atan2(me.P.z - c.z, me.P.x - c.x), p = V();
        yield* me.hold(4.4, (k, t) => { const a = a1 + t * 0.95; fish.position.y = c.y - t * 0.12; fish.rotation.set(0.5 * Math.sin(t), t * 0.4, 0.4); return { to: p.set(c.x + Math.cos(a + 0.7) * r, fish.position.y, c.z + Math.sin(a + 0.7) * r), speed: me.spec.speed * 1.25, quick: 1.7 }; }); // round and round it
        yield* bite(me, fish, { speed: me.spec.fast * 0.7, wide: 0.75, max: 4 }); me.sound.crunch();
        yield* wiggle(0.9, 0.55)(me);
      }
      me.hearts();
    } finally { tidy([fish]); }
  },
  *play(me) { // through the tickly bubbles, again and again
    const { tank } = me, c = V(tank.x + (tank.x - me.P.x) * 0.2, 0, tank.z + (tank.z - me.P.z) * 0.2), from = V(c.x, tank.floor + 0.4, c.z), a0 = Math.atan2(me.P.z - c.z, me.P.x - c.x), fizz = (t) => { if (!me.baby && Math.random() < 0.6) tank.bubble(from, 1, 0.075, 0.5); return t; };
    for (let i = 0; i < 4; i++) { const a = a0 + i * (Math.PI + 0.55), p = V(c.x + Math.cos(a + Math.PI) * 3.6, 3 + (i % 2) * 1.2, c.z + Math.sin(a + Math.PI) * 3.6); yield* me.go(V(c.x, p.y, c.z), { speed: me.spec.speed * 1.9, near: 0.6, max: 5, quick: 1.5, pose: () => { fizz(); return {}; } }); yield* me.go(me.inside(p), { speed: me.spec.speed * 2.2, near: 1, max: 3, pose: (f, t) => { fizz(); return { roll: Math.sin(t * 7) * 0.5, curl: Math.sin(t * 11) * 0.2 }; } }); }
    me.hearts();
  },
  *run(me) { yield* laps(me, 7, me.spec.fast); },
  *tap(me) { yield* wiggle(1.2, 0.6)(me); },
};

/* ---------- hammerhead: sweeps its wide head over the sand to find what is hidden ---------- */
export const hammerTricks = {
  ...sharkHello,
  *feed(me) {
    const { tank } = me, crab = snacks(me, 'crab', 1, me.baby ? 0.6 : 1)[0], n = me.baby ? 1 : 2, p = V(), low = tank.floor + me.girth + 0.32;
    try {
      for (let i = 0; i < n; i++) {
        const a = Math.atan2(me.P.z - tank.z, me.P.x - tank.x) + 1.5, r = tank.r * 0.5; p.set(tank.x + Math.cos(a) * r, 0, tank.z + Math.sin(a) * r); p.y = tank.bed(p.x, p.z);
        crab.position.set(p.x, p.y - 0.09, p.z); crab.rotation.set(0, a, 0); crab.visible = true; // buried up to its eyes
        const sweep = (far, t) => ({ look: Math.sin(t * 3.4) * 0.75, curl: -Math.sin(t * 3.4) * 0.2 }), mid = V(tank.x + Math.cos(a - 0.8) * r * 1.15, low, tank.z + Math.sin(a - 0.8) * r * 1.15);
        yield* me.go(mid, { near: 1.2, max: 7, speed: me.spec.speed * 1.5 }); yield* me.go(V(p.x, low, p.z), { near: me.radius + 0.5, max: 7, speed: me.spec.speed * 0.8, pose: sweep });
        tank.sandUp(p, 22, 1); me.sound.scrub(); crab.position.y = p.y + 0.07; // found it!
        yield* bite(me, crab, { wide: 0.7, max: 4, speed: me.spec.speed * 1.1 }); me.sound.crunch(); yield* me.go(me.ahead(4, 2.6), { near: 1.2, max: 2.5 });
      }
      me.hearts();
    } finally { tidy([crab]); }
  },
  *play(me) { // a visit to the reef, where little fish nibble it clean
    const { tank } = me, c = tank.station, p = V(), q = V(); yield* me.go(q.copy(c).add(V(0, me.baby ? -0.5 : 0.3, 0)), { near: 1.8, max: 9, speed: me.spec.speed * 1.5 });
    if (!me.baby) tank.guest = me;
    try { const a1 = Math.atan2(me.P.z - c.z, me.P.x - c.x); yield* me.hold(11, (k, t) => { const a = a1 + t * (me.baby ? 0.3 : 0.23); if (!me.baby && Math.random() < 0.02) me.sound.pop(); return { to: p.set(c.x + Math.cos(a + 0.7) * 2, c.y + (me.baby ? -0.7 : 0.2) + Math.sin(t * 0.8) * 0.2, c.z + Math.sin(a + 0.7) * 2), speed: 0.42, quick: 1.5, jaw: 0.16 + 0.08 * Math.sin(t * 1.6) }; }); } finally { if (tank.guest === me) tank.guest = null; }
    me.hearts();
  },
  *run(me) { yield* laps(me, 6, me.spec.fast); },
  *tap(me) { yield* wiggle(1.4, 0.55)(me); },
};
