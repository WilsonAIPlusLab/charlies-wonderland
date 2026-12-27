import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, mix, smoothstep } from '../lib/sdf.js';
import { wet } from '../sea.js';
import { sculptSea } from './loft.js';
import { jet, strokes } from './strokes.js';
import { learnShape, shapeOf, SUN_ONLY } from './quadruped.js';

// The engine for animals that swim. Whales and dolphins beat their tails up and down and come up to breathe; sharks
// sweep theirs from side to side and never stop. It gives back the same things as quadruped.js (see index.js), so the
// rest of the zoo need not know the difference. What each species does of its own is in tricks.js.

const TAU = Math.PI * 2;
const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const SHADE = new THREE.MeshBasicMaterial();

const recipes = new Map();
function skin(spec, uniforms) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5 });
  if (!recipes.has(spec.coat)) recipes.set(spec.coat, 'swim' + recipes.size);
  const key = recipes.get(spec.coat); m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDark; varying float vIn; varying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvIn = aDark; vRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vIn; varying vec3 vRest; uniform float uMagic, uTime, uMud; uniform vec4 uMood;
        vec3 rainbow(float h) { return pow(clamp(abs(fract(h + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.), vec3(1.6)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float shine = 1.;
        {
          vec3 p = vRest, col = vec3(.5); float s = abs(p.z);
          ${spec.coat}
          col = mix(col, rainbow((p.x * .8 + p.y * .5) / ${(spec.size * 0.62).toFixed(3)} - uTime * .18) * .85 + .02, uMagic * .86);
          col = mix(col, vec3(${spec.mouthPink.map((v) => v.toFixed(2))}) * .42, smoothstep(.3, .8, vIn));
          if (uMud > 0.) { // green algae
            vec3 q = p * ${(9 / spec.size).toFixed(3)}; float n = .5 + .25 * (sin(q.x * 1.6 + sin(q.y * 1.4) * 1.6) + sin(q.y * 2.1 + q.z * 1.8 + sin(q.x * 1.1) * 1.3));
            float fuzz = sin(p.x * 190. / ${(spec.size / 2).toFixed(2)} + sin(p.y * 60.) * 2.) * sin(p.y * 150. + p.z * 130.);
            col = mix(col, vec3(.13, .30, .05) * (.85 + .3 * fuzz), smoothstep(0., .16, uMud * 1.2 - n) * .93); shine *= .4;
          }
          diffuseColor.rgb = col;
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.78, .36, shine);');
  };
  return wet(m);
}
let eyeStuff = null;
const eyeKit = () => (eyeStuff ??= {
  black: wet(new THREE.MeshStandardMaterial({ color: '#0d0808', roughness: 0.12 })), white: wet(new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.5 })), rim: wet(new THREE.MeshStandardMaterial({ color: '#241a1a', roughness: 0.7 })),
  ball: new THREE.SphereGeometry(1, 22, 16), dot: new THREE.SphereGeometry(1, 10, 8),
});

export function createSwimmer(spec, { sound, onHearts, herd = [], home = null, parent = null, viewer = null, sculpt = null }) {
  if (sculpt) return sculpt(spec);
  const SIZE = spec.scale ?? 1, radius = spec.radius * SIZE, girth = spec.girth * SIZE, { tank } = home, whale = spec.kind === 'whale', air = whale || spec.air, vertical = whale || spec.vertical, baby = !!parent;
  const name = spec.from ?? spec.id, uniforms = { uMagic: { value: 0 }, uTime: { value: 0 }, uMud: { value: 0 }, uMood: { value: new THREE.Vector4() } };
  if (!shapeOf(name)) learnShape(name, sculptSea(spec));
  const whole = shapeOf(name), { light, cell } = whole.userData, root = new THREE.Group(), P = root.position;
  root.rotation.order = 'YZX'; root.scale.setScalar(SIZE);

  /* ----- skeleton ----- */
  const at = Object.fromEntries(spec.bones.map(([n, x, y, z = 0]) => [n, new THREE.Vector3(x, y, z)])), tails = spec.bones.map((b) => b[0]).filter((n) => /^t\d/.test(n));
  const over = Object.fromEntries(spec.bones.map((b) => [b[0], b[4]])), above = (n) => over[n] ?? (n === 'root' ? null : n === 'jaw' ? 'head' : tails.indexOf(n) > 0 ? tails[tails.indexOf(n) - 1] : 'root');
  const bones = spec.bones.map(([n]) => Object.assign(new THREE.Bone(), { name: n })), B = Object.fromEntries(bones.map((b) => [b.name, b]));
  for (const b of bones) { const a = above(b.name); b.position.copy(at[b.name]); if (a) { b.position.sub(at[a]); B[a].add(b); } }
  const mesh = new THREE.SkinnedMesh(whole, skin(spec, uniforms)); mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.add(B.root); root.add(mesh);
  root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  const shade = new THREE.SkinnedMesh(light, SHADE); shade.castShadow = true; shade.frustumCulled = false; shade.layers.set(SUN_ONLY); shade.bind(mesh.skeleton, mesh.bindMatrix); mesh.add(shade);
  mesh.boundingSphere = shade.boundingSphere = new THREE.Sphere(new THREE.Vector3(), spec.size * 0.8);
  if (spec.head) B.head.scale.setScalar(spec.head); // little ones have bigger heads

  /* ----- eyes and teeth ----- */
  const { f } = spec.form, side = (x, y, far) => { let a = spec.eyeAt ? far * 0.8 : 0, b = far; if (f(x, y, a) > 0) a = 0; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (f(x, y, m) < 0) a = m; else b = m; } return a; };
  const kit = eyeKit(), eyes = [1, -1].map((s) => {
    const [x, y, big] = spec.eye, r = 0.062 * big * (baby ? 1.2 : 1), e = new THREE.Group(), add = (g, m, sx, sy, sz, px, py, pz) => { const q = new THREE.Mesh(g, m); q.scale.set(sx * r, sy * r, sz * r); q.position.set(px * r, py * r, pz * r * s); e.add(q); return q; };
    e.position.set(x, y, ((spec.eyeZ ?? side(x, y, 0.8)) - r * 0.35) * s).sub(at[spec.eyeOn ?? 'head']); if (spec.eyeAt) e.rotation.y = -0.25 * s;
    add(kit.ball, kit.rim, 1.35, 1.12, 0.62, 0, 0, 0);
    if (spec.iris) { add(kit.ball, spec.irisPaint ??= wet(new THREE.MeshStandardMaterial({ color: spec.iris, roughness: 0.2 })), 1, 1, 0.8, 0, 0, 0.12); add(kit.ball, kit.black, spec.slitEye, 0.72, 0.5, 0, 0, 0.55); } else add(kit.ball, kit.black, 1, 0.95, 0.8, 0, 0, 0.12);
    add(kit.dot, kit.white, 0.24, 0.24, 0.2, 0.28, 0.36, 0.84); add(kit.dot, kit.white, 0.12, 0.12, 0.1, -0.26, -0.24, 0.9);
    B[spec.eyeOn ?? 'head'].add(e); e.userData.y = 1; return e;
  });
  const teeth = [];
  if (spec.teeth) {
    const { from, to, n, size, half, color, sharp } = spec.teeth, { y: line, half: gap } = spec.slit;
    if (!spec.toothShapes) {
      const rows = [[], []];
      for (const s of [1, -1]) for (let i = 0; i < n; i++) for (const up of [0, 1]) {
        const x = mix(from, to, (i + (up ? 0.5 : 0)) / n), z = Math.min(half * Math.sqrt(1 - Math.max(0, (x - from) / (to - from)) ** 3 * 0.75), side(x, line(x) + (up ? gap * 2.2 : -gap * 2.2), 0.8) * 0.82) * s;
        const g = new THREE.ConeGeometry(size * (sharp ? 0.55 : 0.32), size, sharp ? 4 : 8); if (up) g.rotateX(Math.PI);
        rows[up].push(g.translate(x, line(x) + (up ? gap - size * 0.38 : size * 0.38 - gap), z));
      }
      spec.toothShapes = rows.map((r) => mergeGeometries(r)); spec.enamel = wet(new THREE.MeshStandardMaterial({ color, roughness: 0.35 }));
    }
    spec.toothShapes.forEach((g, up) => {  const bone = up ? 'head' : 'jaw', m = new THREE.Mesh(g, spec.enamel); m.position.copy(at[bone]).negate(); B[bone].add(m); teeth.push(m); });
  }
  if (spec.ears) for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.058, 10).rotateZ(1.9), spec.earPaint ??= wet(new THREE.MeshStandardMaterial({ color: '#4a2c1b', roughness: 0.6 }))); m.position.set(spec.ears[0] - 0.02, spec.ears[1], spec.ears[2] * s).sub(at.head); m.rotation.y = 0.5 * s; B.head.add(m); }
  if (spec.whiskers) for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0028, 0.17, 5).translate(0, 0.085, 0), spec.hair ??= wet(new THREE.MeshLambertMaterial({ color: '#e9dcc4' }))); m.position.set(spec.whiskers[0] - (i % 2) * 0.02, spec.whiskers[1] - (i - 2) * 0.007, spec.whiskers[2] * s).sub(at.head); m.rotation.set(s * (1.62 + (i - 2) * 0.16), 0, 0.5 + (i % 2) * 0.2); B.head.add(m); }
  if (whale || spec.tongue) {
    // a pink tongue, seen when the mouth opens
    const { corner } = spec.slit, len = (spec.nose[0] - corner) * 0.62, m = new THREE.Mesh(kit.ball, spec.tonguePaint ??= wet(new THREE.MeshStandardMaterial({ color: '#e07a80', roughness: 0.5 })));
    m.scale.set(len * 0.6, len * 0.07, len * 0.24); m.position.set(corner + len * 0.75, spec.slit.y(corner + len * 0.75) - spec.slit.half - len * 0.05, 0).sub(at.jaw); B.jaw.add(m);
  }

  const hit = new THREE.Mesh(new THREE.BoxGeometry(...spec.hit), new THREE.MeshBasicMaterial()); hit.visible = false; root.add(hit);

  /* ----- behaviour ----- */
  const S = { mode: 'idle', t: 0, dur: 3, speed: spec.speed * 0.6, heading: 0, pitch: 0, roll: 0, yaw: 0, spin: 0, phase: Math.random() * 6, look: 0, nod: 0, jaw: 0, curl: 0, arch: 0, lid: 1, blink: 2, run: 0, night: false, magic: false, still: false, eat: null, air: spec.breath * (0.4 + Math.random() * 0.5), sky: false, fly: null, glide: 1, target: new THREE.Vector3(), glance: 0, no: 0 };
  let act = null, side0 = 1;
  const v = new THREE.Vector3(), w = new THREE.Vector3(), d = new THREE.Vector3(), nose = new THREE.Vector3(...spec.nose), goal = new THREE.Vector3();
  const dir = (out) => out.set(Math.cos(S.heading) * Math.cos(S.pitch), Math.sin(S.pitch), -Math.sin(S.heading) * Math.cos(S.pitch));
  const mouth = (out) => { root.updateMatrixWorld(); return root.localToWorld(out.copy(nose)); };
  const begin = (mode, script, eat = null) => { S.fly = null; act?.return?.(); act = script; S.mode = mode; S.t = 0; S.eat = eat; S.sky = false; };
  const inside = (p, m = radius * 0.75 + 0.6) => { // the nearest point that is comfortably in the water
    const dx = p.x - tank.x, dz = p.z - tank.z, l = Math.hypot(dx, dz), most = tank.r - m; if (l > most) { p.x = tank.x + (dx / l) * most; p.z = tank.z + (dz / l) * most; }
    p.y = clamp(p.y, tank.floor + girth * 1.3 + 0.3, tank.level - girth - 0.15); return p;
  };
  function somewhere(out) {
    const [lo, hi] = spec.depth;
    if (parent) { out.randomDirection().multiplyScalar(2.3).add(parent.root.position); } // a pup stays about, but minds itself
    else { const a = Math.atan2(P.z - tank.z, P.x - tank.x) + side0 * (0.5 + Math.random() * 1.5), r = tank.r * (0.25 + 0.5 * Math.sqrt(Math.random())); out.set(tank.x + Math.cos(a) * r, 0, tank.z + Math.sin(a) * r); if (Math.random() < 0.22) side0 = -side0; }
    out.y = parent ? clamp(out.y, lo, hi) : mix(lo, hi, Math.random()); return inside(out);
  }

  /* what the tricks are made of; each `yield` is one picture, and gives back the time since the last one */
  const me = {
    S, P, root, spec, tank, baby, parent, sound, SIZE, girth, radius, viewer, mouth, dir, inside,
    // swim to a place (which may move) until close enough
    *go(to, { speed = spec.speed, near = 0.8, byMouth = false, max = 11, pose = null, ...more } = {}) {
      for (let t = 0; t < max;) { const far = byMouth ? mouth(v).distanceTo(to) : P.distanceTo(to); if (far < near) return true; t += yield { to, speed, ...more, ...pose?.(far, t) }; }
      return false;
    },
    *hold(sec, pose = () => ({})) { for (let t = 0; t < sec;) t += yield { speed: 0, ...pose(t / sec, t) }; },
    // up for a breath: the back shows, and out comes a puff
    *breathe(speed = spec.speed) {
      S.sky = true; dir(w); const p = P.clone().addScaledVector(w.setY(0).normalize(), radius * 1.6 + 1); inside(p, radius + 0.6); p.y = tank.level - girth * 0.3; const x = P.y;
      yield* me.go(p, { speed, near: 0.75, max: 7 });
      yield* me.puff(); S.air = spec.breath * (0.8 + Math.random() * 0.5);
      p.addScaledVector(dir(w).setY(0).normalize(), radius + 2).setY(mix(x, (spec.depth[0] + spec.depth[1]) / 2, 0.5)); S.sky = false;
      yield* me.go(inside(p), { speed, near: 1.2, max: 5 });
    },
    *puff() {
      root.updateMatrixWorld(); root.localToWorld(v.set(...spec.hole, 0)); if (v.y < tank.level) v.y = tank.level;
      if (whale) tank.blow(v, 0.5 * Math.sqrt(SIZE * spec.size / 3)); tank.ring(v.x, v.z, 0.6); if (!baby && whale) sound.blow(spec.size); yield* me.hold(0.5, () => ({ to: ahead(3), speed: spec.speed * 0.7 }));
    },
    // out of the water in one great arc
    *leap(high = spec.leap) {
      if (!high) return;
      const a = Math.atan2(P.z - tank.z, P.x - tank.x), r = tank.r * 0.5, start = new THREE.Vector3(tank.x + Math.cos(a) * r, tank.level - 2.6 - girth, tank.z + Math.sin(a) * r), over = new THREE.Vector3(tank.x - Math.cos(a) * r * 0.15, tank.level + 1.5, tank.z - Math.sin(a) * r * 0.15);
      yield* me.go(start, { speed: spec.fast * 0.7, near: 1.3, max: 5 });
      S.sky = true;
      for (let t = 0; t < 3 && P.y < tank.level - girth; ) t += yield { to: over, speed: spec.fast, steep: true };
      const G = 7.5, up = Math.sqrt(2 * G * high); tank.splash(P.x, P.z, girth * 2.6); if (!baby) sound.splash();
      S.fly = { v: new THREE.Vector3(Math.cos(S.heading) * 2.6, up, -Math.sin(S.heading) * 2.6), G };
      while (S.fly) yield {};
      tank.splash(P.x + Math.cos(S.heading), P.z - Math.sin(S.heading), girth * 4.2); if (!baby) sound.splash();
      yield* me.go(inside(P.clone().addScaledVector(dir(w), 3).setY(tank.level - 3)), { speed: spec.fast * 0.6, near: 1, max: 1.8 }); S.sky = false; // the tail slips under last
      S.air = spec.breath;
    },
    // stand upright with the head out, and look about
    *spyhop(sec = 3) {
      const p = inside(P.clone(), radius + 0.8).setY(tank.level - radius * 0.9); yield* me.go(p, { near: 1.2, max: 6 }); S.sky = true; p.x = P.x; p.z = P.z;
      yield* me.hold(sec + 2.4, (k, t) => ({ at: p.setY(mix(tank.level - radius * 1.25, tank.level - radius * 0.62, smoothstep(0.4, 1.8, t) * smoothstep(1, 0.8, k))), pitch: 1.42 * smoothstep(0, 0.12, k) * smoothstep(1, 0.86, k), turn: 0.5, face: S.heading + 0.5 }));
      S.sky = false; S.air = spec.breath;
    },
    // down on the sand, on its feet (or arms)
    foot: (p) => { p.y = tank.bed(p.x, p.z) + spec.stands * SIZE; return p; },
    *crawl(to, { speed = 0.34, near = 0.5, max = 12, pose = null } = {}) { inside(to, 2.6); return yield* me.go(me.foot(to), { speed, near, max, quick: 1.3, pose: (far, t) => ({ stand: 1, pitch: 0, ...pose?.(far, t) }) }); },
    ahead: (m, y = P.y) => inside(dir(new THREE.Vector3()).setY(0).normalize().multiplyScalar(m).add(P).setY(y)),
    burst: (n = 8, size = 0.05) => tank.bubble(mouth(new THREE.Vector3()), n, size * Math.sqrt(spec.size * SIZE), 0.1 * spec.size * SIZE),
    hearts: () => onHearts(api.headPosition()),
  };
  const forward = new THREE.Vector3(), ahead = (m) => forward.copy(P).addScaledVector(dir(w).setY(0).normalize(), m);

  // what it does when nobody asks anything of it
  function* life() {
    for (;;) {
      if (S.still) { yield { to: ahead(4), speed: whale ? 0.06 : spec.still ?? (spec.stands ? 0 : 0.28), stand: spec.stands ? 1 : 0 }; continue; }
      if (S.night) { S.mode = 'sleep'; if (spec.tricks.sleep) { yield* until(spec.tricks.sleep(me), () => !S.night || S.still); S.sky = false; } else yield* whale ? doze() : slow(); continue; }
      S.mode = 'idle';
      if (air && S.air < 0) { yield* me.breathe(); continue; }
      if (baby && whale) { yield* beside(); continue; }
      if (Math.random() < 0.3 && spec.tricks.own && !baby) { yield* spec.tricks.own(me); continue; }
      somewhere(goal);
      yield* until(spec.tricks.roam ? spec.tricks.roam(me, goal) : me.go(goal, { near: radius * 0.6 + 0.8, max: 14 }), () => S.still || S.night || (air && S.air < 0));
    }
  }
  function* until(script, stop) { for (let dt = 0; ;) { const r = script.next(dt); if (r.done || stop()) return; dt = yield r.value; } }
  // Whales sleep near the top with one eye open, so that they can keep breathing.
  function* doze() {
    const p = new THREE.Vector3(); S.sky = true; let puff = 5 + Math.random() * 6;
    if (baby) { while (S.night && !S.still) { slot(p, 0.5); p.y = tank.level - girth * 0.75; yield { to: p, speed: clamp(P.distanceTo(p) * 0.7, 0.12, 1.4) }; } S.sky = false; return; }
    while (S.night && !S.still) {
      p.copy(ahead(4)); if (Math.hypot(p.x - tank.x, p.z - tank.z) > tank.r - radius - 1.5) p.set(tank.x, 0, tank.z); p.y = tank.level - girth * 0.6;
      const dt = yield { to: p, speed: P.y < p.y - 1 ? 0.8 : 0.2, gentle: true };
      if ((puff -= dt) < 0) { puff = 9 + Math.random() * 6; yield* me.puff(); }
    }
    S.sky = false;
  }
  // Sharks must keep swimming, even half asleep.
  function* slow() { while (S.night && !S.still) { somewhere(goal); goal.y = mix(goal.y, spec.depth[0], 0.6); yield* until(me.go(goal, { speed: spec.speed * 0.5, near: 1.2, max: 14 }), () => !S.night || S.still); } }

  // A calf swims close beside its mother, where the water carries it along.
  function slot(out, close = 1) {
    const { heading: h } = parent.state, q = parent.root.position; if (viewer && Math.random() < 0.002) { const see = (viewer.x - q.x) * Math.sin(h) + (viewer.z - q.z) * Math.cos(h); side0 = see > 0 ? 1 : -1; }
    const z = side0 * (spec.girth + girth + 0.35 * spec.girth * close + 0.12), x = -0.1 * parent.radius;
    out.set(q.x + x * Math.cos(h) + z * Math.sin(h), q.y + spec.girth * 0.25, q.z - x * Math.sin(h) + z * Math.cos(h));
    const ex = out.x - tank.x, ez = out.z - tank.z, l = Math.hypot(ex, ez), most = tank.r - girth * 1.5 - 0.4; if (l > most) { out.x = tank.x + (ex / l) * most; out.z = tank.z + (ez / l) * most; }
    out.y = clamp(out.y, tank.floor + girth * 1.6 + 0.3, tank.level - girth * (S.sky ? 0.3 : 0.9)); return out;
  }
  me.slot = slot; me.calfSide = () => api.child?.whichSide() ?? 1;
  function* beside() {
    const p = new THREE.Vector3(), ps = parent.state;
    for (let t = 0; t < 6 && !S.still && !S.night;) {
      slot(p); const c = Math.cos(ps.heading), s = -Math.sin(ps.heading), far = P.distanceTo(p), behind = (p.x - P.x) * c + (p.z - P.z) * s;
      S.sky = ps.sky && ps.fly === null && far < 3; if (ps.sky && S.air < 6 && P.y > tank.level - girth * 1.2) { yield* me.puff(); S.air = spec.breath; }
      p.x += c * (1.2 + ps.speed * 0.8); p.z += s * (1.2 + ps.speed * 0.8); // aim a little ahead, so as to swim alongside
      t += yield { to: p, speed: far > 2.5 ? Math.min(spec.fast * 0.7, ps.speed + far * 0.5) : clamp(ps.speed + behind * 0.9, 0.1, spec.fast * 0.7), quick: 2 };
    }
    S.sky = false;
  }

  const api = {
    root, hit, state: S, radius, parent, loves: true,
    walkTo: (p) => { if (S.night) return; const to = inside(p.clone().setY(p.y || P.y)); begin('walk', me.go(to, { near: radius * 0.5 + 0.4, max: 9, speed: spec.speed * 1.5 })); },
    play: (x, z) => api.walkTo(v.set(x, P.y, z)),
    gallop: () => begin('run', spec.tricks.run(me)),
    hello: () => { begin('hello', spec.tricks.hello(me)); if (spec.voice) sound[spec.voice](baby ? 1.5 : 1); else if (!baby) sound.swish(); },
    fun: () => begin('toy', spec.tricks.play(me), { toy: true }),
    feed: () => begin('treat', spec.tricks.feed(me)),
    hop: () => { begin('hop', spec.tricks.tap(me)); if (spec.voice) sound[spec.voice](baby ? 1.5 : 1); else sound.swish(); onHearts(api.headPosition()); },
    glance: (s = 2) => { S.glance = s; }, refuse: () => { S.no = 1.4; },
    still: (on) => { S.still = on; if (on && !S.fly) begin('idle', null); },
    get mud() { return uniforms.uMud.value; }, set mud(x) { uniforms.uMud.value = x; },
    magic: (on) => { S.magic = on; },
    rehearse(layer) {
      const was = mesh.geometry, seen = mesh.visible; mesh.geometry = whole; mesh.visible = true; mesh.layers.enable(layer);
      return () => { mesh.geometry = was; mesh.visible = seen; mesh.layers.disable(layer); };
    },
    detail: (distance, max, dots) => {
      mesh.geometry = (cell * SIZE * dots) / distance < 2 ? light : whole;
      const small = (0.062 * spec.eye[2] * SIZE * dots) / distance < 0.7; for (const e of eyes) e.visible = !small;
    },
    night: (on) => { S.night = on; begin(on ? 'sleep' : 'idle', null); },
    enter: (x, z, heading) => {
      S.heading = parent ? parent.state.heading : heading;
      if (parent) { if (whale) slot(P); else inside(P.copy(parent.root.position).add(v.set(1.4, -0.5, 1.2))); } else inside(P.set(x, mix(...spec.depth, 0.6), z));
      act = null; S.mode = 'idle';
    },
    headPosition: () => B.head.localToWorld(new THREE.Vector3(0.1 * spec.size, 0.16 * spec.size * 0.7, 0)),
    update, whichSide: () => side0,
  };

  const shut = !spec.slit ? 0 : ((spec.slit.half * 2) / (spec.nose[0] - spec.slit.corner)) * (whale ? 0.95 : 0.7); // closes the slit of the mouth
  let was = 0; const back = new THREE.Vector3(), probe = new THREE.Vector3();
  function update(dt, time) {
    if (!dt) return;
    S.t += dt; S.air -= dt; uniforms.uTime.value = time; uniforms.uMagic.value = damp(uniforms.uMagic.value, S.magic ? 1 : 0, 3, dt);
    act ??= life();
    let r = act.next(dt); if (r.done) { S.eat = null; S.sky = false; S.mode = 'idle'; act = life(); r = act.next(dt); }
    const q = r.value ?? {}, before = S.pitch;

    /* where it goes */
    if (S.fly) {
      const { v: fv, G } = S.fly; fv.y -= G * dt; P.addScaledVector(fv, dt); S.yaw = damp(S.yaw, 0, 6, dt);
      S.pitch = damp(S.pitch, Math.atan2(fv.y, 2.6 + Math.abs(fv.y) * 0.25), 9, dt); S.speed = 3.6;
      if (fv.y < 0 && P.y < tank.level - girth * 0.8) S.fly = null;
    } else {
      let pitch = 0, want = q.speed ?? 0, yaw = 0;
      if (q.at) { // hover on the spot
        const k = 1 - Math.exp(-2.2 * dt); P.lerp(q.at, k); want = 0; pitch = q.pitch ?? 0; if (q.face != null) yaw = clamp(angDiff(S.heading, q.face) * 2, -(q.turn ?? 1), q.turn ?? 1);
      } else if (q.to) {
        d.copy(q.to).sub(P); const far = d.length() || 1; d.divideScalar(far); S.target.copy(q.to);
        // look ahead: keep off the glass, the sand and the reef, and pass round the others
        probe.copy(P).addScaledVector(dir(w), radius * 0.9 + S.speed * 0.9); back.copy(tank.leaves(probe, girth + 0.35, S.sky)); if (back.lengthSq()) d.addScaledVector(back, 1.1 / Math.max(1, radius * 0.5));
        for (const o of herd) if (o !== api && o !== parent && o.parent !== api && (!o.parent || baby) && o.root.visible) {
          v.copy(o.root.position).sub(probe); const l = v.length(), near = o.radius * 0.8 + girth + 0.6; if (l < near) d.y += (P.y >= o.root.position.y ? 1 : -1) * (1 - l / near) * 1.3;
        }
        const flat = Math.hypot(d.x, d.z), e = angDiff(S.heading, Math.atan2(-d.z, d.x)), nimble = spec.turn * (q.quick ?? 1) * (baby ? 1.5 : 1) * clamp(0.55 + 0.45 * (S.speed / spec.speed), 0.55, 2.4);
        yaw = clamp(e * 2.2, -nimble, nimble);
        pitch = clamp(Math.atan2(d.y, Math.max(flat, 0.25)), q.steep ? -1.35 : -0.72, q.steep ? 1.35 : 0.72) * (q.gentle ? 0.4 : 1);
        want *= mix(1, 0.6, smoothstep(0.7, 2, Math.abs(e)));
        want = Math.min(want, Math.max(0.22, (far * nimble) / (2 * Math.abs(Math.sin(clamp(e, -1.5, 1.5))) + 0.05))); // no circling round a near thing
      }
      if (q.pitch != null) pitch = q.pitch;
      if (spec.stroke === 'arms' && !q.stand && !q.at) want *= jet(S.phase);
      S.yaw = damp(S.yaw, yaw, q.quick ? 7 : 3.4, dt); S.heading += S.yaw * dt;
      if (q.flip) S.pitch += q.flip * dt; // head over heels
      else { S.pitch -= TAU * Math.round(S.pitch / TAU); S.pitch = damp(S.pitch, pitch, q.steep || q.quick || q.at ? 4.5 : 2, dt); }
      S.speed = damp(S.speed, want, want > S.speed ? 1.7 : 1.1, dt);
      P.addScaledVector(dir(w), S.speed * dt);
      if (q.gentle) P.y = damp(P.y, q.to.y, 0.8, dt);
      if (q.stand && !q.at) P.y += clamp((tank.bed(P.x, P.z) + spec.stands * SIZE - P.y) * 2.6, -1.3, 1.3) * dt;
    }
    // never through the glass: nose, middle and tail
    dir(w); for (const k of [0.95, 0, -0.95]) { probe.copy(P).addScaledVector(w, radius * k); const b = tank.leaves(probe, girth * (k ? 0.75 : 1) + 0.15, S.sky || !!S.fly); if (S.fly) b.y = Math.max(0, b.y); P.addScaledVector(b, 1 - Math.exp(-7 * dt)); }
    if (spec.wide && !S.fly) for (const s of [1, -1]) { probe.set(P.x + s * Math.sin(S.heading) * spec.wide * SIZE, P.y, P.z + s * Math.cos(S.heading) * spec.wide * SIZE); const b = tank.leaves(probe, 0.35, true); b.y = 0; P.addScaledVector(b, 1 - Math.exp(-7 * dt)); } // nor its wing tips
    // nor through each other
    if (!S.fly) for (const o of herd) if (o !== api) {
      const kin = o === parent || o.parent === api; if (o.parent && !baby && !kin) continue; if (kin && !baby) continue;
      const h = o.state.heading, c = Math.cos(h) * Math.cos(o.state.pitch), sy = Math.sin(o.state.pitch), sn = -Math.sin(h) * Math.cos(o.state.pitch), g = o.root.scale.x * (kin ? spec.girth : o.radius * 0.28);
      for (const k of [0.6, 0, -0.6]) { // the nearest point along the other's back
        probe.copy(P).addScaledVector(w, radius * k).sub(o.root.position); const along = clamp(probe.x * c + probe.y * sy + probe.z * sn, -o.radius * 0.9, o.radius * 0.9); probe.x -= c * along; probe.y -= sy * along; probe.z -= sn * along;
        const l = probe.length() || 0.01, gap = g + girth * 0.9 + 0.08 - l; if (gap > 0) P.addScaledVector(probe, (Math.min(gap, 2.2 * dt)) / l);
      }
    }

    /* how it moves */
    const pace = S.speed / spec.speed, rate = (S.pitch - before) / dt; S.run = damp(S.run, smoothstep(1.6, 2.6, pace), 3, dt);
    // a few beats, then a glide
    const rest = S.fly ? 0.35 : pace > 1.3 || !(whale || spec.stroke) ? 1 : 0.35 + 0.65 * smoothstep(-0.2, 0.35, Math.sin(time * 0.75 + spec.size)); S.glide = damp(S.glide, rest, 2, dt);
    S.phase += dt * TAU * spec.beat * (baby ? 1.45 : 1) * (0.45 + 0.55 * Math.min(2.6, pace));
    const k = clamp(0.32 + 0.6 * pace, 0.3, 1.35) * S.glide * spec.sway;
    S.curl = damp(S.curl, q.curl ?? 0, 14, dt); S.arch = damp(S.arch, q.arch ?? 0, 14, dt);
    const AMP = [0.05, 0.11, 0.17, 0.3], n = tails.length; for (const x of ['stand', 'reach', 'cover', 'wave', 'tuck', 'poke']) S[x] = damp(S[x] ?? 0, q[x] ?? 0, 4, dt);
    { const m = q.mood ?? S.mood, u = uniforms.uMood.value; if (m) { u.x = damp(u.x, m[0], 2.5, dt); u.y = damp(u.y, m[1], 2.5, dt); u.z = damp(u.z, m[2], 2.5, dt); } u.w = damp(u.w, m ? m[3] ?? 0.9 : 0, 2.5, dt); }
    tails.forEach((t, i) => {
      const beat = Math.sin(S.phase - i * 0.8) * AMP[i] * k, b = B[t].rotation, bendY = -clamp(S.yaw, -1.6, 1.6) * 0.15 - S.curl / n, bendZ = -clamp(rate, -1.2, 1.2) * 0.1 - S.arch / n;
      if (vertical) b.set(0, bendY, beat + bendZ); else b.set(0, beat * 1.25 + bendY, bendZ);
    });
    if (!spec.stroke) B.root.rotation.set(0, whale ? 0 : -Math.sin(S.phase + 0.5) * 0.035 * k, whale ? -Math.sin(S.phase + 0.7) * 0.035 * k : 0);
    mesh.position.y = whale ? Math.sin(S.phase + 2.2) * 0.008 * spec.size * k : 0;
    // head: only the white whale has a neck to turn; the others lean to look with one eye
    let look = q.look ?? 0, lean = q.roll ?? (spec.level ? 0 : -S.yaw * clamp(pace, 0.4, 1.6) * 0.42);
    if (S.glance > 0 && viewer) { S.glance -= dt; const a = angDiff(S.heading, Math.atan2(-(viewer.z - P.z), viewer.x - P.x)); if (spec.neck) look = clamp(a, -1, 1); else if (Math.abs(Math.sin(a)) > 0.3) lean = Math.sign(a) * 0.3; }
    else if (spec.neck && !q.look && S.mode !== 'treat') look = Math.sin(time * 0.5) * 0.35 * smoothstep(0.2, 0.6, Math.sin(time * 0.21)) + S.yaw * 0.35;
    if (S.no > 0) { S.no -= dt; look = Math.sin(S.no * 13) * 0.5; }
    S.look = damp(S.look, look, S.no > 0 ? 18 : 5, dt); S.nod = damp(S.nod, (q.nod ?? 0) + (spec.neck ? clamp(rate, -0.6, 0.6) * 0.2 : 0), 7, dt);
    B.head.rotation.set(0, (spec.neck ? clamp(S.look, -1, 1) * 0.75 : S.look * 0.6) + clamp(S.yaw, -1.4, 1.4) * 0.1 + (whale ? 0 : Math.sin(S.phase + 0.9) * 0.05 * k), S.nod);
    S.jaw = damp(S.jaw, q.jaw ?? 0, 16, dt); B.jaw.rotation.z = shut - S.jaw; for (const m of teeth) m.visible = S.jaw > 0.04;
    S.roll = damp(S.roll, lean, q.quick ? 5 : 2.6, dt);
    const flap = Math.sin(time * 1.4) * 0.06 + (q.paddle ? Math.sin(time * 6) * 0.4 * q.paddle : 0) + smoothstep(0.35, 0.05, pace) * Math.sin(time * 1.9) * (whale ? 0.16 : 0.04), tip = clamp(rate * 0.3, -0.3, 0.3);
    if (spec.stroke) strokes[spec.stroke]({ B, S, spec, time, k, q, pace });
    if (B.finR) B.finR.rotation.set(flap - S.yaw * 0.16, S.run * 0.3, tip); if (B.finL) B.finL.rotation.set(-flap - S.yaw * 0.16, -S.run * 0.3, tip);
    root.rotation.set(S.roll + (q.spin ?? 0), S.heading, S.pitch + S.stand * 1.4);

    S.blink -= dt; if (S.blink < 0) S.blink = 3 + Math.random() * 4;
    const lid = (air || spec.stands) && S.blink < 0.14 ? 0.1 : 1;
    eyes.forEach((e, i) => { const shut = S.mode === 'sleep' && whale && i === 0 ? 0.1 : S.mode === 'sleep' && whale ? 0.75 : lid; e.userData.y = damp(e.userData.y, S.mode === 'sleep' && spec.tricks.sleep ? 0.12 : shut, 24, dt); e.scale.y = e.userData.y; });
    // trailing bubbles when it hurries
    if (S.speed > spec.speed * 1.9 && !S.fly && air && Math.random() < dt * 9) { root.localToWorld(v.set(...spec.hole, 0)); tank.bubble(v, 1, 0.03 * Math.sqrt(spec.size), 0.1); }
    // the back breaking the surface makes rings
    if (S.sky && !S.fly && P.y + girth > tank.level && (was -= dt) < 0) { was = 0.7; tank.ring(P.x + Math.cos(S.heading) * radius * 0.5, P.z - Math.sin(S.heading) * radius * 0.5, 0.35); }
  }
  return api;
}
