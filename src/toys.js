import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { clamp, mix, smoothstep } from './lib/sdf.js';

// Playtime: every animal has a toy like the ones good zoos give it, and its own way of playing.
// A toy is a real thing in the animal's home. `game(me)` is how one animal plays with it:
//   spot()        where to stand first: { x, z, face }
//   begin()       it is standing there now
//   step(t, dt)   what to do: neck, head, look, jaw, lick, lid, pitch, hop, roll (lean), crouch, tuck, kick, paw,
//                 to + speed (walk there), face (turn there), push (slide forwards, m/s), flaunt, done

const TAU = Math.PI * 2;
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const ahead = (h, d, from) => ({ x: from.x + Math.cos(h) * d, z: from.z - Math.sin(h) * d });
const bump = (a, b, c, t) => smoothstep(a, b, t) * smoothstep(c, b, t);
const mat = (color, roughness = 0.75, more) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
const solid = (o) => { o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; };
const mesh = (geo, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); return m; };
const colour = (geo, pick) => {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, c = new THREE.Color(), out = [], v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) { // one colour for each triangle keeps the edges crisp
    v.set(0, 0, 0); for (let k = 0; k < 3; k++) v.add(w.fromBufferAttribute(p, i + k)); v.divideScalar(3);
    c.set(pick(v)); for (let k = 0; k < 3; k++) out.push(c.r, c.g, c.b);
  }
  return g.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
};

// The mirror's glass: the picture is ready for the screen, so it is only dimmed a little. Plain sky until there is one.
const GLASS = {
  name: 'Glass', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; void main() { vUv = textureMatrix * vec4(position, 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec4 vUv; void main() { gl_FragColor = vec4(vUv.w == 0. ? vec3(.73, .85, .9) : texture2DProj(tDiffuse, vUv).rgb * vec3(.9, .94, .96) + .02, 1.); }',
};

/* ---------- what the toys look like ---------- */
const looks = {
  ball(r) {
    const paints = ['#f2b51d', '#e8503a', '#3f8fd0'];
    return mesh(colour(new THREE.SphereGeometry(r, 48, 32), (v) => (Math.abs(v.y) > r * 0.93 ? '#ffffff' : paints[Math.floor(((Math.atan2(v.z, v.x) / TAU + 1) % 1) * 6) % 3])), mat('#ffffff', 0.5, { vertexColors: true }));
  },
  tyre(r) {
    const g = new THREE.Group(), rubber = mat('#33363c', 0.9);
    g.add(mesh(new THREE.TorusGeometry(r * 0.7, r * 0.3, 18, 48).rotateX(Math.PI / 2).scale(1, 0.95, 1), rubber));
    const lugs = Array.from({ length: 22 }, (_, i) => new THREE.BoxGeometry(r * 0.1, r * 0.3, r * 0.1).rotateX((i % 2 ? 1 : -1) * 0.55).translate(r * 0.965, 0, 0).rotateY((i / 22) * TAU));
    g.add(mesh(mergeGeometries(lugs), rubber));
    return g;
  },
  barrel(r) {
    const g = new THREE.Group(), L = r * 2.7;
    g.add(mesh(new THREE.LatheGeometry([[0, -0.5], [0.8, -0.5], [0.9, -0.46], [1, -0.2], [1, 0.2], [0.9, 0.46], [0.8, 0.5], [0, 0.5]].map(([a, b]) => new THREE.Vector2(a * r, b * L)), 40).rotateX(Math.PI / 2), mat('#2f7fd0', 0.45)));
    for (const z of [-0.24, 0, 0.24]) g.add(mesh(new THREE.TorusGeometry(r * 1.0, r * 0.05, 8, 40), mat('#ffd23f', 0.5), 0, 0, z * L));
    return g;
  },
  box(r) {
    const g = new THREE.Group(), card = mat('#c99a63', 0.95), inner = mat('#9a7044', 1, { side: THREE.DoubleSide }), tape = mat('#e8d3a4', 0.6), h = r * 1.5;
    for (const [w, d, x, z] of [[2 * r, 0.03, 0, r], [2 * r, 0.03, 0, -r], [0.03, 2 * r, r, 0], [0.03, 2 * r, -r, 0]]) g.add(mesh(new THREE.BoxGeometry(w, h, d), card, x, 0, z));
    g.add(mesh(new THREE.BoxGeometry(2 * r, 0.03, 2 * r), inner, 0, -h / 2, 0));
    // open flaps
    for (let i = 0; i < 4; i++) { const f = new THREE.Group(); f.rotation.y = (i * Math.PI) / 2; const m = mesh(new THREE.BoxGeometry(2 * r, 0.025, r * 0.75).translate(0, 0, r * 0.375), i % 2 ? card : inner, 0, h / 2, r); m.rotation.x = 0.5 - (i % 2) * 0.9; f.add(m); g.add(f); }
    g.add(mesh(new THREE.BoxGeometry(r * 0.3, h * 1.002, 2 * r + 0.045), tape));
    return g;
  },
  flowers(r) {
    // a floating wreath of big pink blossoms
    const g = new THREE.Group(), pinks = ['#ff5fa8', '#ff86c0', '#f23f92'].map((c) => mat(c, 0.6, { side: THREE.DoubleSide })), green = mat('#4f9a3c', 0.8), gold = mat('#ffd23f', 0.6);
    g.add(mesh(new THREE.TorusGeometry(r * 0.72, r * 0.2, 12, 40).rotateX(Math.PI / 2), green, 0, -r * 0.12, 0));
    const petals = [[], [], []], hearts = [];
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU, s = r * (k % 2 ? 0.34 : 0.4), put = (q) => q.rotateZ(-0.3).rotateY(-a).translate(Math.cos(a) * r * 0.78, r * 0.08, Math.sin(a) * r * 0.78);
      for (let i = 0; i < 5; i++) petals[k % 3].push(put(new THREE.SphereGeometry(1, 10, 8).scale(s * 0.5, s * 0.1, s * 0.34).translate(s * 0.48, 0, 0).rotateZ(0.45).rotateY((i / 5) * TAU)));
      hearts.push(put(new THREE.SphereGeometry(s * 0.17, 10, 8).translate(0, s * 0.1, 0)));
    }
    petals.forEach((p, i) => g.add(mesh(mergeGeometries(p), pinks[i]))); g.add(mesh(mergeGeometries(hearts), gold));
    return g;
  },
};

/* ---------- toys that move ---------- */
function roller({ scene, home, x, z, r, look, drag = 0.55, lies = false, floats = 0.3, wetOnly = false, dryOnly = false, bounce = 0.45, edge = 0, zone = { x: home.x, z: home.z, r: home.r - edge }, sound }) {
  const root = new THREE.Group(), body = looks[look](r), p = root.position, v = new THREE.Vector3(), axis = new THREE.Vector3(), q = new THREE.Quaternion();
  const half = look === 'tyre' ? r * 0.3 : look === 'box' ? r * 0.75 : look === 'flowers' ? r * 0.3 : r, { pond } = home;
  root.add(solid(body)); scene.add(root);
  const floor = (a, b) => (pond.dist(a, b) < 0 ? Math.max(pond.bed(a, b), pond.level - half * 2 * floats) : pond.bed(a, b)) + half;
  p.set(x, floor(x, z), z);
  let held = null, calm = 0, squash = 0, squashed = 0, tilt = 0, turn = 0;
  const wall = (nx, nz, gap) => { // pushed back out along (nx, nz)
    p.x += nx * gap; p.z += nz * gap;
    const s = v.x * nx + v.z * nz; if (s < 0) { v.x -= 1.5 * s * nx; v.z -= 1.5 * s * nz; }
  };
  const me = {
    root, r, wide: look === 'ball' || look === 'tyre' ? r : r * 1.2, home, moves: true, wetOnly, dryOnly, velocity: v,
    shove(h, power, lift) { v.x += Math.cos(h) * power; v.z -= Math.sin(h) * power; v.y = Math.max(v.y, lift); turn += (Math.random() - 0.5) * power * 1.4; tilt = lift * 0.12; if (pond.dist(p.x, p.z) < 0) pond.splash(p.x, p.z, 0.5); },
    squash(k) { squash = k; },
    hold(at) { held = at; }, // carried along: it goes where its player says
    still() { calm = 0.1; }, // nobody nudges it by accident while it is being pounced on
    get resting() { return Math.hypot(v.x, v.z) < 0.35; },
    update(dt, t) {
      if (held) { p.lerp(held, 1 - Math.exp(-9 * dt)); v.set(0, 0, 0); held = null; return; }
      const pinned = calm > 0, speed = Math.hypot(v.x, v.z), low = floor(p.x, p.z), wet = pond.dist(p.x, p.z) < -0.1, down = p.y < low + 0.03;
      const k = Math.exp(-(down ? (wet ? 1.1 : drag) : 0.1) * dt), slow = down && !wet ? Math.max(0, 1 - (0.35 * drag * dt) / Math.max(speed, 1e-4)) : 1;
      v.x *= k * slow; v.z *= k * slow; v.y -= 9 * dt;
      p.x += v.x * dt; p.z += v.z * dt; p.y += v.y * dt;
      if (p.y < low) {
        if (v.y < -1.2) { if (wet) pond.splash(p.x, p.z, 0.4); else if (look === 'ball') sound.bounce(Math.min(1, -v.y / 4)); }
        p.y = wet ? mix(low, p.y, Math.exp(-9 * dt)) : low; v.y = v.y < -0.6 ? -v.y * (wet ? 0.15 : bounce) : 0;
      }
      if (wet && down) p.y = low + Math.sin(t * 1.7 + x) * 0.025;
      // the fence, posts and trees, the water's edge, and everybody's sides
      let dx = p.x - home.x, dz = p.z - home.z, d = Math.hypot(dx, dz), gap = d + r - (home.r - 0.35);
      if (gap > 0) wall(-dx / d, -dz / d, gap);
      dx = p.x - zone.x; dz = p.z - zone.z; d = Math.hypot(dx, dz) || 1; gap = d - zone.r;
      if (gap > 0 && !pinned) { // leave room for its owner to get behind it: the ground slopes gently back to the middle
        const out = Math.max(0, (v.x * dx + v.z * dz) / d) * Math.min(1, 5 * dt), back = 0.4 * Math.min(1, gap * 2) * dt;
        v.x -= (dx / d) * out; v.z -= (dz / d) * out; p.x -= (dx / d) * back; p.z -= (dz / d) * back;
        if (look === 'ball') body.quaternion.premultiply(q.setFromAxisAngle(axis.set(-dz / d, 0, dx / d), back / r));
      }
      for (const o of home.things) { dx = p.x - o.root.position.x; dz = p.z - o.root.position.z; if (o.long) dz -= clamp(dz, -o.long, o.long); d = Math.hypot(dx, dz) || 0.01; gap = o.radius + r - d; if (gap > 0) wall(dx / d, dz / d, gap); }
      for (const o of home.rolling) if (o !== me && !pinned) { dx = p.x - o.root.position.x; dz = p.z - o.root.position.z; d = Math.hypot(dx, dz) || 0.01; gap = o.wide + me.wide - d; if (gap > 0) wall(dx / d, dz / d, Math.min(gap, 3 * dt + speed * dt)); } // toys roll round each other
      if (wetOnly || dryOnly) {
        const s = pond.dist(p.x, p.z), over = wetOnly ? s + r + 0.35 : r + 0.35 - s;
        if (over > 0) { const [sx, sz] = pond.shore(p.x, p.z, 0); dx = p.x - pond.x; dz = p.z - pond.z; d = Math.hypot(dx, dz) || 1; const w = wetOnly ? -1 : 1; if (sx) wall((dx / d) * w, (dz / d) * w, Math.min(over, 3 * dt + speed * dt)); }
      }
      if ((calm -= dt) < 0) for (const a of home.herd) {
        const h = a.state.heading, reach = a.radius * 0.62; dx = p.x - a.root.position.x; dz = p.z - a.root.position.z;
        const along = clamp(dx * Math.cos(h) - dz * Math.sin(h), -reach * 0.8, reach * 0.8);
        dx -= Math.cos(h) * along; dz += Math.sin(h) * along; d = Math.hypot(dx, dz) || 0.01; gap = reach * 0.55 + r - d;
        if (gap > 0 && p.y < a.root.position.y + a.radius * 1.4) { wall(dx / d, dz / d, Math.min(gap, 2.5 * dt)); v.x += (dx / d) * 2 * dt; v.z += (dz / d) * 2 * dt; }
      }
      if (home.rock) { const s = 0.15, gx = pond.bed(p.x + s, p.z) - pond.bed(p.x - s, p.z), gz = pond.bed(p.x, p.z + s) - pond.bed(p.x, p.z - s); if (pond.dist(p.x, p.z) > 0.6) { v.x -= gx * 20 * dt; v.z -= gz * 20 * dt; } } // slides off the rock
      const go = Math.hypot(v.x, v.z);
      if (look === 'ball') { if (go > 1e-3) body.quaternion.premultiply(q.setFromAxisAngle(axis.set(v.z / go, 0, -v.x / go), (go * dt) / r)); }
      else {
        turn *= Math.exp(-1.5 * dt); tilt *= Math.exp(-3 * dt); root.rotation.y += turn * dt;
        if (look === 'barrel') { const c = Math.cos(root.rotation.y), s = Math.sin(root.rotation.y); body.rotation.z -= ((v.x * c - v.z * s) * dt) / r; root.rotation.x = Math.sin(t * 1.3) * 0.05; }
        else body.rotation.z = tilt * Math.sin(t * 9);
        squashed += (squash - squashed) * (1 - Math.exp(-(squash > squashed ? 18 : 1.6) * dt)); squash *= Math.exp(-0.7 * dt); // card springs back
        if (look === 'box') { body.scale.set(1 + squashed * 0.16, 1 - squashed * 0.6, 1 + squashed * 0.2); body.position.y = -half * squashed * 0.6; }
      }
    },
  };
  (home.rolling ??= []).push(me);
  return me;
}

// The best place to stand to send a toy somewhere sensible: room behind it, room in front of it, and a good view.
function aimShot(me, toy, stand, run) {
  const { home, root, viewer, herd, api } = me, { pond } = home, ball = toy.root.position;
  const fine = (x, z, m) => {
    let bad = Math.max(0, Math.hypot(x - home.x, z - home.z) + m - (home.r - 0.8)) * 9;
    const w = pond.dist(x, z);
    if (toy.wetOnly) bad += Math.max(0, w + 0.9) * 4; else if (!me.swims) bad += Math.max(0, m + 0.3 - w) * 4;
    if (home.rock && w > 0.6) bad += Math.max(0, pond.bed(x, z) - 0.05) * 12;
    for (const o of home.things) { const l = o.long ?? 0, gz = z - o.root.position.z; bad += Math.max(0, o.radius + m - Math.hypot(o.root.position.x - x, gz - clamp(gz, -l, l))) * 4; }
    return bad;
  };
  let best = null, least = Infinity;
  for (let i = 0; i < 20; i++) {
    const h = (i / 20) * TAU, s = ahead(h, -stand, ball), e = ahead(h, run, ball);
    let cost = fine(s.x, s.z, me.radius * 0.6) + fine(e.x, e.z, toy.r) + fine((e.x + ball.x) / 2, (e.z + ball.z) / 2, toy.r) + Math.hypot(s.x - root.position.x, s.z - root.position.z) * 0.45;
    if (viewer) { const a = viewer.x - ball.x, b = viewer.z - ball.z; cost += 2.2 * Math.abs(Math.cos(h) * a - Math.sin(h) * b) / Math.hypot(a, b); } // side-on looks best
    for (const o of herd) if (o !== api()) cost += 3 * smoothstep(me.radius + o.radius, 0.4, Math.hypot(o.root.position.x - s.x, o.root.position.z - s.z));
    if (cost < least) { least = cost; best = { ...s, face: h }; }
  }
  return best;
}

// Strike it, chase it, strike it again. `strike` is what makes each animal's game its own.
function chase(toy, { stand, run = 3.2, rounds = 3, speed = 1.5, strike, stalk }) {
  return (me) => {
    let shot, phase, u, round, hit, from;
    const S = me.S, k = me.baby ? me.SIZE : 1, gap = () => (typeof stand === 'function' ? stand(me) : stand * k);
    const watch = () => clamp(angDiff(S.heading, Math.atan2(-(toy.root.position.z - me.root.position.z), toy.root.position.x - me.root.position.x)) / 1.4, -0.7, 0.7);
    const start = (p) => { phase = p; u = 0; hit = 0; shot = null; };
    return {
      toy, dur: 45,
      spot: () => aimShot(me, toy, gap(), run * k),
      begin() { round = 0; start('strike'); },
      step(t, dt) {
        u += dt;
        if (phase === 'strike') {
          if (!hit) toy.still();
          const q = strike(u, round, me, (power, lift) => { if (hit++) return false; toy.shove(S.heading, power * Math.sqrt(k), lift * Math.sqrt(k)); return true; });
          if (q.over) { if (++round >= rounds) start('done'); else start('chase'); }
          return q;
        }
        if (phase === 'chase') {
          const b = toy.root.position;
          if (u > 11) start('done');
          if (!toy.resting && u < 2.6) return { look: watch(), face: Math.atan2(-(b.z - me.root.position.z), b.x - me.root.position.x), neck: 0.05 };
          if (!shot || Math.hypot(b.x - from.x, b.z - from.z) > 0.35) { shot = aimShot(me, toy, gap(), run * k); from = b.clone(); }
          const d = Math.hypot(shot.x - me.root.position.x, shot.z - me.root.position.z), e = Math.abs(angDiff(S.heading, shot.face));
          if (d < 0.45 && e < 0.12) { start('strike'); return {}; }
          const near = stalk ? stalk(d) : {};
          return d < 0.4 ? { ...near, face: shot.face, look: watch() } : { ...near, to: shot, speed: near.speed ?? speed * Math.sqrt(k), look: watch() };
        }
        return { done: true, neck: 0.1, jaw: me.baby ? 0.12 : 0, glance: true };
      },
    };
  };
}

/* ---------- each animal's own toy ---------- */
export function createToys(scene, homes, { sound }) {
  const S = homes.savanna, W = homes.wetland, R = homes.rocks, toys = {}, all = [];
  const add = (id, owner, game, extra = {}) => { const o = { id, game, ...extra, ...owner }; o.game = game; all.push(o); return o; };
  const put = (id, grown, baby) => (toys[id] = [grown, baby]);
  const wood = mat('#9a6a3f', 0.95), rope = mat('#d9c08a', 1);
  // something solid that others walk round
  const stand = (home, x, z, radius) => { const root = new THREE.Group(); root.position.set(x, 0, z); scene.add(root); const o = { root, radius, tree: true, toy: true, state: { mode: 'tree' } }; home.things.push(o); return o; };

  /* elephant: a great big ball to kick, trunk in the air */
  const kickBall = (toy) => chase(toy, {
    stand: 2.45, run: 3.6, speed: 1.7,
    strike(u, round, me, hit) {
      if (u > 0.78 && hit(4.3, 2.3)) { sound.thump(); if (round === 0) sound.trumpet(me.baby ? 1.75 : 1); }
      return { kick: -0.55 * bump(0, 0.42, 0.75, u) + 1.05 * bump(0.5, 0.82, 1.4, u), flaunt: true, pitch: 0.05 * bump(0.3, 0.8, 1.4, u), neck: 0.1, over: u > 1.6 };
    },
  });
  const ball = (x, z, r) => roller({ scene, home: S, x, z, r, look: 'ball', drag: 0.4, floats: 0.3, bounce: 0.6, edge: r * 6, sound });
  const b1 = ball(3.4, 5.9, 0.56), b2 = ball(4.2, 7.3, 0.3);
  put('elephant', add('elephant', b1, kickBall(b1)), add('elephant', b2, kickBall(b2)));

  /* rhino: a tractor tyre to hook and shove with the horn */
  const hook = (toy) => chase(toy, {
    stand: (me) => me.aim(0.34 * me.SIZE).x + toy.r + 0.34 * me.SIZE, run: 2.6, speed: 1.6,
    strike(u, round, me, hit) {
      const low = me.aim(0.34 * me.SIZE), d = smoothstep(0, 0.55, u) * smoothstep(1.05, 0.88, u), toss = bump(0.85, 1.1, 1.8, u);
      if (u > 0.92 && hit(3.3, 2.7)) { sound.thump(); if (round !== 1) sound.snort(me.baby ? 1.75 : 1); }
      return { neck: low.neck * d + 0.3 * toss, head: low.head * d + 0.3 * toss, push: 1.1 * me.SIZE * bump(0.55, 0.85, 1.05, u), pitch: -0.05 * d + 0.06 * toss, over: u > 1.9 };
    },
  });
  const tyre = (x, z, r) => roller({ scene, home: S, x, z, r, look: 'tyre', drag: 2.1, dryOnly: true, bounce: 0.2, edge: 1 + r * 3.6, sound });
  const t1 = tyre(-10.4, 1.7, 0.72), t2 = tyre(-10.2, 3.9, 0.42);
  put('rhino', add('rhino', t1, hook(t1)), add('rhino', t2, hook(t2)));

  /* hippo: a floating barrel to bump with its nose and hold in its jaws */
  const nose = (toy) => chase(toy, {
    stand: (me) => me.reach + toy.r * 0.9, run: 2.2, speed: 1.2, rounds: 4,
    strike(u, round, me, hit) {
      const chomp = round % 2;
      if (u > (chomp ? 1.5 : 0.7) && hit(chomp ? 1.6 : 2.6, chomp ? 1.9 : 1)) { sound.splash(); if (chomp) sound.grunt(me.baby ? 1.75 : 1); }
      return chomp
        ? { jaw: 0.75 * smoothstep(0, 0.4, u) * (1 - 0.6 * bump(0.6, 0.8, 1, u)) * smoothstep(1.8, 1.55, u), push: 0.5 * me.SIZE * bump(0.2, 0.5, 0.8, u), neck: 0.02 + 0.24 * bump(1.1, 1.5, 2, u), over: u > 2.2 }
        : { neck: -0.1 * bump(0, 0.35, 0.7, u) + 0.12 * bump(0.5, 0.75, 1.2, u), push: 1 * me.SIZE * bump(0.35, 0.65, 0.95, u), over: u > 1.3 };
    },
  });
  const float = (x, z, r) => roller({ scene, home: W, x, z, r, look: 'barrel', floats: 0.42, wetOnly: true, bounce: 0.1, zone: { x: 19, z: 25, r: 3.2 }, sound });
  const f1 = float(18.6, 26, 0.42), f2 = float(20.4, 24, 0.25);
  put('hippo', add('hippo', f1, nose(f1)), add('hippo', f2, nose(f2)));

  /* lion: a cardboard box to stalk, pounce on and bat about */
  const pounce = (toy) => chase(toy, {
    stand: 2.05, run: 2.4, speed: 1.5,
    stalk: (d) => (d < 3.2 ? { crouch: 0.75, neck: -0.12, speed: 0.75 } : {}),
    strike(u, round, me, hit) {
      const leap = clamp((u - 0.95) / 0.5), air = leap > 0 && leap < 1;
      if (leap >= 1 && u < 1.6) toy.squash(1);
      if (leap >= 1 && !me.S.landed) { me.S.landed = true; sound.rustle(); }
      if (u < 0.5) me.S.landed = false;
      if (u > 2.75 && hit(3, 1.6)) sound.rustle();
      return {
        crouch: u < 0.95 ? 1 : 0.35 * bump(1.45, 1.6, 2, u), wiggle: u < 0.9 ? Math.sin(u * 16) * 0.05 * smoothstep(0.1, 0.4, u) : 0,
        push: air ? 2.9 * me.SIZE ** 0.7 : 0, hop: air ? 0.55 * me.SIZE * Math.sin(leap * Math.PI) : 0, pitch: air ? 0.3 * Math.cos(leap * Math.PI) : 0, reach: bump(0.95, 1.2, 1.6, u),
        paw: Math.max(0, Math.sin((u - 1.75) * 6.3)) * smoothstep(1.7, 1.8, u) * smoothstep(3, 2.85, u), neck: u < 0.95 ? -0.14 : -0.2 * bump(1.4, 1.8, 3, u), jaw: 0.25 * bump(1.5, 1.8, 2.6, u), over: u > 3.1,
      };
    },
  });
  const box = (x, z, r) => roller({ scene, home: R, x, z, r, look: 'box', drag: 2.6, dryOnly: true, bounce: 0.15, zone: { x: -15.6, z: 27.4, r: 3.3 }, sound });
  const c1 = box(-13.4, 26.3, 0.46), c2 = box(-17.6, 27.6, 0.27);
  put('lion', add('lion', c1, pounce(c1)), add('lion', c2, pounce(c2)));

  /* swinging things on a mast: `arm` metres out on both sides, low on one side for the little one */
  const mast = (home, x, z, tops, arm, thick) => {
    const o = stand(home, x, z, 0.28), tall = tops[0] + 1;
    o.root.add(mesh(new THREE.CylinderGeometry(thick * 0.8, thick, tall, 12), wood, 0, tall / 2, 0));
    const swings = tops.map((y, i) => {
      const side = i ? 1 : -1, high = y + (i ? 0.62 : 0.85), pivot = new THREE.Group(); // grown-ups on the left
      const beam = mesh(new THREE.CylinderGeometry(thick * 0.55, thick * 0.65, arm + 0.15, 10).rotateZ(Math.PI / 2), wood, (side * arm) / 2, high, 0);
      pivot.position.set(side * arm, high, 0); o.root.add(beam, pivot);
      pivot.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, high - y, 6), rope, 0, (y - high) / 2, 0));
      return { pivot, y, drop: high - y, side, a: 0, w: 0, spin: 0, x: x + side * arm, z };
    });
    solid(o.root);
    return Object.assign(o, { swings });
  };
  const swing = (s, dt, k) => { s.w += (-k * Math.sin(s.a) - 0.75 * s.w) * dt; s.a += s.w * dt; s.pivot.rotation.z = s.a; s.spin *= Math.exp(-0.45 * dt); };

  /* giraffe: a woven ball full of leaves, as high as a treetop */
  {
    const m = mast(S, 9.3, 6, [3.75, 1.75], 1.15, 0.13), leafy = mat('#a4dc4e', 0.8, { side: THREE.DoubleSide }), dark = mat('#4d8f34', 1), cane = mat('#c08a4a', 0.9);
    m.swings.forEach((s, i) => {
      const r = i ? 0.2 : 0.3, g = new THREE.Group();
      for (let k = 0; k < 7; k++) { const h = mesh(new THREE.TorusGeometry(r, r * 0.07, 6, 30), cane); h.rotation.set(k * 0.9, k * 1.7, k * 0.6); g.add(h); }
      const blades = Array.from({ length: 110 }, (_, k) => new THREE.OctahedronGeometry(1).scale(r * 0.13, r * 0.3, r * 0.04).rotateX(k * 1.9).rotateZ(0.5).rotateY(Math.PI / 2 + Math.sin(k) * 0.7).translate(r * 0.92, 0, 0).rotateZ(Math.asin(1 - (2 * (k + 0.5)) / 110)).rotateY(k * 2.4));
      g.add(mesh(mergeGeometries(blades), leafy), mesh(new THREE.IcosahedronGeometry(r * 0.8, 2), dark)); g.position.y = -s.drop; s.ball = g; s.r = r; s.pivot.add(solid(g));
    });
    const game = (s) => (me) => {
      const at = me.aim(s.y); let done = -1;
      return {
        toy: m, dur: 11, spot: () => ({ x: s.x + s.side * (at.x + s.r * 0.75), z: s.z, face: s.side > 0 ? Math.PI : 0 }), begin() { done = -1; },
        step(t) {
          const u = t - 0.9, n = Math.floor(u / 1.9), f = (u / 1.9) % 1, lick = n % 2 === 1;
          if (u < 0) { const k = smoothstep(-0.9, 0, u); return { neck: at.neck * k, head: at.head * k }; }
          if (f > 0.42 && done < n) { done = n; if (!lick) { s.w -= s.side * 2.6; s.spin += 3; sound.rustle(); } else s.w -= s.side * 0.7; }
          const back = lick ? 0 : bump(0, 0.3, 0.44, f);
          return { neck: at.neck + back * 0.13 - (lick ? 0 : 0.05 * bump(0.36, 0.44, 0.7, f)), head: at.head - back * 0.12, look: Math.sin(t * 1.3) * 0.05, lick: lick ? bump(0.1, 0.4, 0.9, f) : 0, lid: lick ? 0.6 : 1 };
        },
      };
    };
    const o = { ...m, update(dt) { for (const s of m.swings) { swing(s, dt, 9); s.ball.rotation.y += s.spin * dt; } } };
    put('giraffe', add('giraffe', o, game(m.swings[0])), add('giraffe', { root: m.root, update() {} }, game(m.swings[1])));
  }

  /* ostrich: shiny discs that spin and flash when pecked */
  {
    const m = mast(S, 5.6, -7.3, [1.62, 0.8], 0.75, 0.07), shine = ['#ffd75a', '#dff3ff', '#ff9ec4', '#a7f0d2'].map((c) => new THREE.MeshPhongMaterial({ color: c, specular: '#ffffff', shininess: 90, emissive: c, emissiveIntensity: 0.18, side: THREE.DoubleSide }));
    m.swings.forEach((s, i) => { s.discs = shine.map((c, k) => { const g = mesh(new THREE.CylinderGeometry(i ? 0.075 : 0.11, i ? 0.075 : 0.11, 0.012, 28).rotateX(Math.PI / 2), c, 0, -s.drop + (1.5 - k) * (i ? 0.16 : 0.235), 0); s.pivot.add(solid(g)); return g; }); s.v = [0, 0, 0, 0]; });
    const game = (s) => (me) => {
      const at = me.aim(s.y); let done = -1;
      return {
        toy: m, dur: 9.5, spot: () => ({ x: s.x + s.side * (at.x + 0.05), z: s.z, face: s.side > 0 ? Math.PI : 0 }), begin() { done = -1; },
        step(t) {
          const u = t - 0.8, n = Math.floor(u / 1.15), f = (u / 1.15) % 1, k = smoothstep(-0.8, 0, u);
          if (u < 0) return { neck: at.neck * k, head: at.head * k };
          if (f > 0.55 && done < n) { done = n; s.w -= s.side * 1.3; s.v = s.v.map((q, i) => q + (i === n % 4 ? 26 : 9)); sound.ting(n % 4); }
          const back = smoothstep(0.02, 0.2, f) * smoothstep(0.55, 0.46, f); // look at it with one eye, then a quick stab
          return { neck: at.neck * (1 - back * 0.55), head: 0.12 * bump(0.44, 0.55, 0.75, f), look: back * (n % 2 ? 0.55 : -0.55) };
        },
      };
    };
    const o = { ...m, update(dt, t) { for (const s of m.swings) { swing(s, dt, 14); s.discs.forEach((d, i) => { s.v[i] *= Math.exp(-0.8 * dt); d.rotation.y += (s.v[i] + 0.5 * Math.sin(t * 0.7 + i)) * dt; }); } } };
    put('ostrich', add('ostrich', o, game(m.swings[0])), add('ostrich', { root: m.root, update() {} }, game(m.swings[1])));
  }

  /* zebra: a bristly post to scratch an itch on, and a short one for the foal */
  {
    const bristle = mat('#e9b949', 1), hairs = [], pair = [];
    for (let i = 0; i < 900; i++) hairs.push(new THREE.ConeGeometry(0.014, 0.07, 4).rotateZ(-Math.PI / 2).translate(0.165, 0.42 + (i / 900) * 1.3, 0).rotateY(i * 2.4));
    const brush = mergeGeometries(hairs), post = new THREE.CylinderGeometry(0.13, 0.16, 1.9, 14), knob = new THREE.SphereGeometry(0.15, 16, 10), red = mat('#e0463c', 0.6);
    [0, 1].forEach((i) => {
      const m = stand(S, i ? -5.1 : -7.4, i ? 7.9 : 7.2, i ? 0.2 : 0.3), k = i ? 0.62 : 1;
      m.root.add(mesh(post, wood, 0, 0.92, 0), mesh(knob, red, 0, 1.92, 0), mesh(brush, bristle)); solid(m.root).scale.setScalar(k);
      let shake = 0;
      const game = (me) => {
        const off = me.width * 1.02 + 0.17 * k, p = m.root.position; // it stands on the visitors' side of the post, so everyone can see
        return {
          toy: m, dur: 9,
          spot() {
            const back = 0.1 * me.SIZE, h = Math.abs(angDiff(me.S.heading, 0)) < Math.PI / 2 ? 0 : Math.PI;
            return { x: p.x + back * Math.cos(h), z: p.z + off, face: h };
          },
          begin() {},
          step(t) {
            const on = smoothstep(0, 0.6, t) * smoothstep(9, 8.3, t), w = 4.4, dir = Math.cos(me.S.heading); // which flank touches
            shake = Math.max(shake, 0.02 * on); if (Math.floor((t * w) / Math.PI) !== Math.floor(((t - 0.034) * w) / Math.PI) && on > 0.5) sound.scrub();
            return { push: Math.cos(t * w) * 0.75 * me.SIZE * on, roll: -dir * 0.1 * on, neck: (0.02 + Math.sin(t * w) * 0.05) * on, head: 0.14 * on, lid: mix(1, 0.25, on), jaw: Math.max(0, Math.sin(t * 5)) * 0.1 * on, look: dir * 0.12 * on };
          },
        };
      };
      pair.push(add('zebra', { ...m, update(dt, t) { shake *= Math.exp(-4 * dt); m.root.rotation.x = Math.sin(t * 9) * shake; } }, game));
    });
    put('zebra', ...pair);
  }

  /* gazelle: a log to spring over, there and back */
  {
    const log = (x, z, high, long) => {
      const m = stand(S, x, z, 0.45), bark = mat('#8c5f3a', 1), cut = mat('#e6c08a', 0.9), r = high * 0.24;
      m.root.add(mesh(new THREE.CylinderGeometry(r, r, long, 16).rotateX(Math.PI / 2), [bark, cut, cut], 0, high - r, 0));
      for (const s of [-1, 1]) { m.root.add(mesh(new THREE.TorusGeometry(r * 1.03, 0.022, 8, 24), mat('#e0463c', 0.6), 0, high - r, s * long * 0.22)); for (const q of [-1, 1]) { const leg = mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.5, high * 1.15, 8), bark, q * high * 0.28, high * 0.42, s * long * 0.38); leg.rotation.z = q * 0.55; m.root.add(leg); } }
      solid(m.root); return Object.assign(m, { high, long: long / 2 });
    };
    const game = (m) => (me) => {
      const far = 3.1 * me.SIZE ** 0.5, half = 1.15 * me.SIZE ** 0.5, P = m.root.position; let dir, pass, up;
      return {
        toy: m, dur: 40, spot() { const s = me.root.position.x < P.x ? -1 : 1; return { x: P.x + s * far, z: P.z, face: s < 0 ? 0 : Math.PI }; },
        begin() { dir = me.root.position.x < P.x ? 1 : -1; pass = 0; up = false; },
        step(t) {
          const x = (me.root.position.x - P.x) * dir, u = clamp(x / half, -1, 1), over = Math.abs(x) < half && Math.abs(me.root.position.z - P.z) < 1.4, rise = over ? 1 - u * u : 0;
          if (over && !up) { up = true; sound.clop(1); }
          if (x > far * 0.75) { dir = -dir; up = false; if (++pass >= 4) return { done: true }; }
          if (pass >= 4) return { done: true, glance: true };
          // all four hooves leave the ground at once
          return { to: { x: P.x + dir * far * 1.35, z: P.z }, speed: 3.5 * me.SIZE ** 0.4, straight: over, hop: rise * (m.high + 0.28 * me.SIZE), pitch: over ? -u * 0.3 : 0, tuck: rise * 0.9, neck: 0.12 * rise };
        },
      };
    };
    const g1 = log(0.4, 9.2, 0.5, 1.9), g2 = log(0.4, 11.5, 0.28, 1.2);
    put('gazelle', add('gazelle', { ...g1, update() {} }, game(g1)), add('gazelle', { ...g2, update() {} }, game(g2)));
  }

  /* flamingo: a mirror, so it can show off to a friend. Only the flamingos, sky and ground appear in it */
  let mirror;
  {
    const px = W.pond.x - 2.6, pz = W.pond.z - 4.3, m = stand(W, px, pz, 0.35), w = 1.5, h = 1.75, y = W.pond.level + 0.06, frame = mat('#f08aa0', 0.6), bed = W.pond.bed(px, pz);
    mirror = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: 512, textureHeight: 600, clipBias: 0.002, shader: GLASS });
    // painted with the same colours as the screen, so no animal's coat has to be prepared a second time (that froze the page for seconds)
    const film = mirror.getRenderTarget(); film.isXRRenderTarget = true; film.texture.colorSpace = THREE.SRGBColorSpace;
    mirror.position.set(0, y + h / 2, 0.05); 
    const eye = mirror.getReflectionCamera; mirror.getReflectionCamera = (c) => { const e = eye.call(mirror, c); e.layers.set(1); return e; };
    m.root.add(mirror); m.root.rotation.y = 0.3;
    for (const s of [-1, 1]) m.root.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, h + 0.2 + y - bed, 12), frame, s * (w / 2 + 0.03), (y + h + 0.1 + bed) / 2, 0));
    for (const q of [0, 1]) m.root.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, w, 12).rotateZ(Math.PI / 2), frame, 0, y + q * h, 0));
    m.root.add(mesh(new THREE.BoxGeometry(w, h, 0.05), wood, 0, y + h / 2, 0));
    m.root.children.forEach((c) => { if (c !== mirror) c.castShadow = true; });
    const draw = mirror.onBeforeRender; const at = new THREE.Vector3(); let users = 0, tick = 1, fresh = 3;
    mirror.material.uniforms.textureMatrix.value.multiplyScalar(0); // no reflection yet
    mirror.onBeforeRender = (...a) => { // often while someone is looking into it, now and then when it is only seen in passing
      const far = mirror.getWorldPosition(at).distanceTo(a[2].position);
      if ((fresh > 0 && far < 30) || tick++ % (users > 0 ? 2 : far < 16 ? 6 : far < 30 ? 45 : 400) === 0) { fresh--; draw.apply(mirror, a); }
    };
    mirror.refresh = () => (fresh = 2);
    const game = (me) => {
      const out = me.baby ? 0.95 : 1.25, side = me.baby ? 0.55 : -0.2, a = m.root.rotation.y, c = Math.cos(a), s = Math.sin(a);
      let honked = 0;
      return {
        toy: m, dur: 12, spot: () => ({ x: px + side * c + out * s, z: pz - side * s + out * c, face: a + Math.PI / 2 }), begin() { honked = 0; },
        step(t) {
          users = 0.3; // seconds until the mirror rests
          const peer = bump(0, 1.2, 2.6, t), flag = smoothstep(2.6, 3, t) * smoothstep(6.6, 6.2, t), wings = t > 6.4 && t < 10.4;
          if (t > 6.5 && !honked) { honked = 1; sound.honk(me.baby ? 1.75 : 1); }
          // a long look, then the real flamingo show: heads flicking left and right, wings out, marching on the spot
          return { neck: -0.12 * peer + 0.12 * flag, look: 0.35 * peer * Math.sin(t * 2.4) + flag * 0.75 * Math.sign(Math.sin(t * 5.2)), flaunt: wings, march: wings ? 1 : 0, hop: wings ? 0.03 * Math.abs(Math.sin(t * 8)) : 0 };
        },
      };
    };
    const o = { ...m, update(dt) { users = Math.max(0, users - dt); } };
    put('flamingo', add('flamingo', o, game), add('flamingo', { root: m.root, update() {} }, game));
  }

  /* crocodile: a wreath of pink flowers to nudge, carry on its nose and toss. Wild crocodiles really do play with pink flowers */
  const petals = (toy) => chase(toy, {
    stand: (me) => me.reach + toy.r * 0.9, run: 1.9, speed: 1.1, rounds: 4,
    strike(u, round, me, hit) {
      const k = me.SIZE;
      if (round % 2 === 0) { // a gentle push with the nose
        if (u > 0.75 && hit(1.7, 0.6)) sound.wade();
        return { neck: 0.1 * bump(0.4, 0.8, 1.3, u), push: 0.9 * k * bump(0.35, 0.7, 1, u), over: u > 1.4 };
      }
      const up = smoothstep(0.7, 1.4, u) * smoothstep(4.4, 4.1, u);
      if (u > 0.6 && u < 4.1) { // slide the nose under it, and swim along with the flowers on top
        const at = me.root.getObjectByName('head').localToWorld(new THREE.Vector3(0.6, 0.03, 0)); at.y += toy.r * 0.3; toy.hold(at);
      }
      if (u > 4.15 && hit(1.5, 2.9)) { sound.splash(); sound.rumble(me.baby ? 1.75 : 0.9); }
      return { neck: 0.36 * up + 0.2 * bump(4, 4.3, 5, u), head: -0.12 * up + 0.3 * bump(4, 4.3, 5, u), push: 0.45 * k ** 0.5 * up + 0.8 * k * bump(0.2, 0.5, 0.8, u), look: Math.sin(u * 2.2) * 0.12 * up, jaw: 0.35 * bump(4.1, 4.4, 5.2, u), over: u > 5.2 };
    },
  });
  const wreath = (x, z, r) => roller({ scene, home: W, x, z, r, look: 'flowers', floats: 0.35, wetOnly: true, bounce: 0.1, zone: { x: 13.6, z: 26.4, r: 2.3 }, sound });
  const w1 = wreath(12.8, 26, 0.4), w2 = wreath(13.6, 28.2, 0.24);
  put('crocodile', add('crocodile', w1, petals(w1)), add('crocodile', w2, petals(w2)));

  /* warthog: a wallow full of cool mud. They come out properly muddy, and dry off slowly */
  {
    const M = R.mud, m = stand(R, M.x, M.z, 0.45), brown = mat('#4a2d1a', 0.22), rim = mat('#7a5233', 0.95), bed = R.pond.bed(M.x, M.z), wobble = (a) => 1 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5) + 0.03 * Math.sin(a * 8 + 2);
    const pool = new THREE.CircleGeometry(M.r, 56).rotateX(-Math.PI / 2), ring = new THREE.TorusGeometry(M.r, 0.13, 8, 72).rotateX(Math.PI / 2);
    for (const g of [pool, ring]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = wobble(Math.atan2(z, x)); p.setXYZ(i, x * k, p.getY(i) * (g === ring ? 0.5 : 1), z * k); } g.computeVertexNormals(); }
    m.root.position.y = bed; m.root.add(mesh(pool, brown, 0, 0.022, 0), mesh(ring, rim)); solid(m.root);
    const blobs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), brown, 50), list = Array.from({ length: 50 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), on: false })), mx = new THREE.Matrix4(); let nextBlob = 0, flying = true;
    blobs.frustumCulled = false; m.root.add(blobs);
    const splat = (x, z, n) => { flying = true; for (let i = 0; i < n; i++) { const b = list[nextBlob++ % 50], a = Math.random() * TAU; b.on = true; b.p.set(x - M.x + Math.cos(a) * 0.3, 0.1, z - M.z + Math.sin(a) * 0.3); b.v.set(Math.cos(a) * (0.5 + Math.random()), 1.3 + Math.random() * 1.5, Math.sin(a) * (0.5 + Math.random())); } };
    const muddy = new Set();
    const game = (me) => {
      let beat = -1;
      return {
        toy: m, dur: 13,
        spot() { const h = Math.abs(angDiff(me.S.heading, 0)) < Math.PI / 2 ? 0 : Math.PI; return { x: M.x + (me.baby ? 0.35 : 0) * Math.cos(h), z: M.z + (me.baby ? 0.72 : -0.22), face: h }; }, // side-on, the piglet in front
        begin() { beat = -1; muddy.add(me.api()); },
        step(t) {
          const down = t > 1.4 && t < 9.6, roll = smoothstep(2.2, 2.8, t) * smoothstep(9.6, 9, t), w = Math.sin(t * 3.1), shake = bump(10.4, 10.7, 11.7, t), a = me.api(), p = me.root.position;
          if (down && a.mud < 0.6) a.mud = Math.min(0.6, a.mud + 0.0035);
          const n = Math.floor(t * 0.99 + 0.2); if (n !== beat && t > 1.5 && t < 9.4) { beat = n; splat(p.x, p.z, me.baby ? 4 : 8); sound.wade(); if (n === 5) sound.oink(me.baby ? 1.75 : 1); }
          if (shake > 0.5 && Math.random() < 0.2) splat(p.x, p.z, 1);
          return {
            lie: down, roll: roll * w * 0.42 + shake * Math.sin(t * 38) * 0.09, wiggle: roll * Math.sin(t * 6.2) * 0.12, neck: t < 1.4 ? -0.4 * bump(0, 0.7, 1.4, t) : roll * (0.1 + 0.12 * Math.sin(t * 2.3)), head: roll * 0.12, look: roll * w * 0.3 + shake * Math.sin(t * 38) * 0.2,
            lid: roll > 0.5 ? 0.3 : 1, jaw: roll * Math.max(0, Math.sin(t * 4)) * 0.15,
          };
        },
      };
    };
    const o = { ...m, update(dt) {
      for (const a of muddy) if (!a.state.eat?.toy) { a.mud = Math.max(0, a.mud - dt * 0.012); if (!a.mud) muddy.delete(a); }
      if (!flying) return;
      flying = false;
      list.forEach((b, i) => { if (b.on) { b.v.y -= 8 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 0.02) b.on = false; else flying = true; } blobs.setMatrixAt(i, mx.makeScale(...(b.on ? [1, 1, 1] : [0, 0, 0])).setPosition(b.p)); });
      blobs.instanceMatrix.needsUpdate = true;
    } };
    put('warthog', add('warthog', o, game), add('warthog', { root: m.root, update() {} }, game));
  }

  /* meerkat: down one front door of the burrow, and up through the other. Peekaboo! */
  {
    const U = R.burrow, m = stand(R, U.x, U.z, 0.4), sand = mat('#c99c62', 1), dark = new THREE.MeshBasicMaterial({ color: '#1f130b' }), gap = 0.78, bed = R.pond.bed(U.x, U.z);
    m.root.position.y = bed;
    const heap = (g, squash, bumps) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x); p.setY(i, Math.max(-0.02, p.getY(i) * squash * (1 + Math.min(1, Math.hypot(x, z) * 4) * bumps * (Math.sin(a * 5 + 1) + Math.sin(a * 9))))); } g.computeVertexNormals(); return g; };
    m.root.add(mesh(heap(new THREE.SphereGeometry(0.42, 36, 16), 0.62, 0.07), sand)); // earth thrown up between the doors
    for (const s of [-1, 1]) m.root.add(mesh(heap(new THREE.TorusGeometry(0.3, 0.085, 10, 44).rotateX(Math.PI / 2), 1, 0.16), sand, s * gap), mesh(new THREE.CircleGeometry(0.28, 36).rotateX(-Math.PI / 2), dark, s * gap, 0.02, 0));
    solid(m.root);
    const grains = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.014), sand, 60), list = Array.from({ length: 60 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), on: false })), mx = new THREE.Matrix4(); let nextGrain = 0, flying = true;
    grains.frustumCulled = false; m.root.add(grains);
    const fling = (x, dir) => { flying = true; for (let i = 0; i < 4; i++) { const b = list[nextGrain++ % 60]; b.on = true; b.p.set(x + dir * 0.1, 0.05, (Math.random() - 0.5) * 0.16); b.v.set(dir * (0.7 + Math.random() * 0.9), 0.9 + Math.random() * 1.1, (Math.random() - 0.5) * 0.9); } };
    const game = (me) => {
      const deep = -1.35 * me.SIZE, half = -0.42 * me.SIZE, view = () => (me.viewer ? Math.atan2(-(me.viewer.z - U.z), me.viewer.x - U.x) : -Math.PI / 2);
      let side, trip, u, grit;
      const door = (s) => U.x + s * gap;
      return {
        toy: m, dur: 40,
        spot() { side = me.baby ? 1 : -1; return { x: door(side), z: U.z, face: side < 0 ? 0 : Math.PI }; },
        begin() { trip = 0; u = 0; grit = 0; },
        step(t, dt) {
          u += dt; const p = me.root.position, q = {};
          if (trip >= 3) return { done: true, up: true, glance: true };
          if (u < 1.7) { // dig
            if ((grit -= dt) < 0) { grit = 0.11; fling(p.x - U.x, side); if (Math.random() < 0.4) sound.scrub(); }
            p.x = mix(p.x, door(side), 0.2); p.z = mix(p.z, U.z, 0.2);
            return { dig: 1, neck: -0.75, head: 0.2, pitch: -0.2, face: side < 0 ? 0 : Math.PI, hop: -0.1 * me.SIZE * smoothstep(0.6, 1.7, u) };
          }
          if (u < 2.5) return { neck: -0.4, pitch: -0.75 * bump(1.7, 2.1, 2.5, u), hop: deep * smoothstep(1.75, 2.35, u), dig: 1 };
          if (u < 3.8) { // under the ground, nobody sees it
            const k = smoothstep(2.5, 3.7, u); p.x = mix(door(side), door(-side), k); p.z = U.z;
            return { hop: deep, face: view() };
          }
          p.x = door(-side); p.z = U.z;
          Object.assign(q, { up: true, face: view(), hop: mix(deep, u > 6 ? half * 0.5 : half * 1.6, smoothstep(3.8, 4.3, u)) }); // first only its head
          if (u > 5 && u < 5.7) q.hop = mix(half * 1.6, deep, bump(5, 5.35, 5.7, u));
          q.look = Math.sin(u * 4.2) * 0.8 * bump(4.3, 5, 7.2, u);
          if (u > 4.2 && !this.said) { this.said = true; sound.chirp(me.baby ? 1.75 : 1); }
          if (u > 7.4) { side = -side; trip++; u = 0; this.said = false; }
          return q;
        },
      };
    };
    const o = { ...m, update(dt) {
      if (!flying) return;
      flying = false;
      list.forEach((b, i) => { if (b.on) { b.v.y -= 8 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 0.01) b.on = false; else flying = true; } grains.setMatrixAt(i, mx.makeScale(...(b.on ? [1, 1, 1] : [0, 0, 0])).setPosition(b.p)); });
      grains.instanceMatrix.needsUpdate = true;
    } };
    put('meerkat', add('meerkat', o, game), add('meerkat', { root: m.root, update() {} }, game));
  }

  return {
    of: (id) => toys[id],
    // what the mirror shows
    reflect(...objects) { objects.forEach((k) => k.traverse((m) => m.layers.enable(1))); mirror.refresh(); },
    at: (ray) => { const hit = ray.intersectObjects(all.map((t) => t.root), true)[0]; if (!hit) return null; const t = all.find((q) => { let o = hit.object; while (o && o !== q.root) o = o.parent; return !!o; }); return { id: t.id, distance: hit.distance }; },
    update(dt, t) { all.forEach((k) => k.update(dt, t)); },
  };
}
