import * as THREE from 'three';
import { clamp, mix, smoothstep } from '../lib/sdf.js';

// How each animal eats. The food is a real thing standing in the meadow, and the animal goes to it:
// a meal is a function of the animal's tools that returns
//   dur, ahead     seconds it takes, and how far in front (local metres) the food sits
//   begin()        lay out the food where this animal can reach it
//   pose(t)        what the neck, head and jaw should do now
//   after(t, dt)   move the food, once the animal is posed

const TAU = Math.PI * 2;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), V = new THREE.Vector3(), Z = new THREE.Vector3();
const place = (mesh, i, x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), Z.set(sx, sy, sz)));
const random = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const mat = (color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide });
const instanced = (geo, material, n) => { const m = new THREE.InstancedMesh(geo, material, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };

// Bits that fly off with every bite.
function makeCrumbs(group, geo, color) {
  const n = 40, mesh = instanced(geo, mat(color, 0.6), n), list = Array.from({ length: n }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
  let next = 0;
  group.add(mesh);
  return {
    clear() { list.forEach((c) => (c.life = 0)); },
    burst(at, count, power = 1) {
      for (let i = 0; i < count; i++) {
        const c = list[next++ % n], a = Math.random() * TAU;
        c.life = 1.6; c.p.copy(at);
        c.v.set(Math.cos(a) * 0.8 * power, (0.4 + Math.random() * 1.4) * power, Math.sin(a) * 0.8 * power);
      }
    },
    update(dt, floor) {
      list.forEach((c, i) => {
        c.life -= dt;
        if (c.p.y > floor + 0.015) { c.v.y -= 7 * dt; c.p.addScaledVector(c.v, dt); } else c.p.y = floor + 0.012;
        place(mesh, i, c.p.x, c.p.y, c.p.z, i + c.p.y * 9, i * 2, i * 3 + c.p.x * 7, c.life > 0 ? Math.min(1, c.life * 2.5) : 0);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// Stems hanging out of both sides of the mouth.
function makeMouthful(group, geo, material, n, length) {
  const mesh = instanced(geo, material, n), rnd = random(77), d = Array.from({ length: n }, () => [rnd() - 0.5, rnd() - 0.5, rnd()]);
  group.add(mesh);
  return (at, k, t) => {
    mesh.visible = k > 0.02;
    if (!mesh.visible) return;
    d.forEach(([a, b, c], i) => { const s = i % 2 ? 1 : -1; place(mesh, i, at.x - 0.05 + a * 0.05, at.y + 0.01 + b * 0.02, at.z + s * 0.015, s * (1.75 + b * 0.8 + Math.sin(t * 9 + i) * 0.12), a * 0.9, -0.5 + a, 1, length * (0.6 + c * 0.6) * k, 1); });
    mesh.instanceMatrix.needsUpdate = true;
  };
}

const bladeGeo = () => {
  const g = new THREE.ConeGeometry(0.011, 1, 4, 4).translate(0, 0.5, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.22 * p.getY(i) ** 2);
  g.computeVertexNormals();
  return g;
};
const stalkGeo = () => new THREE.CylinderGeometry(0.005, 0.005, 1, 4).translate(0, 0.5, 0);
const thud = (y, t) => Math.abs(Math.cos(t * 7)) * Math.exp(-t * 4) * y; // a little bounce

/* ---------- Zebra: tears up tall grass ---------- */

export function grassMeal({ probe, mouth, floor, sound, graze, baby }) {
  const group = new THREE.Group(), rnd = random(5), bites = baby ? 3 : 4, lead = 0.9, cycle = 2.3, N = 110;
  const blades = instanced(bladeGeo(), mat('#5fae35'), N), held = makeMouthful(group, bladeGeo(), mat('#5fae35'), 12, 0.2);
  const crumbs = makeCrumbs(group, new THREE.SphereGeometry(1, 6, 4).scale(0.022, 0.003, 0.007), '#74bd45');
  const list = Array.from({ length: N }, (_, i) => { const a = rnd() * TAU, r = 0.24 * Math.sqrt(rnd()); return { x: Math.cos(a) * r, z: Math.sin(a) * r, a: rnd() * TAU, h: 0.24 + rnd() * 0.2, lean: (rnd() - 0.5) * 0.5, bite: i % bites, cut: 1 }; });
  group.add(blades);
  const at = new THREE.Vector3(), m = new THREE.Vector3();
  let done = 0, y0 = 0;
  const phase = (t) => { const c = (t - lead) / cycle; return [Math.floor(c), c - Math.floor(c)]; };
  return {
    group, dur: lead + bites * cycle + 0.8, ahead: 1.25,
    begin() { probe({ neck: graze.neck, head: graze.head, pitch: graze.pitch }, at); y0 = floor(at.x); done = 0; crumbs.clear(); list.forEach((b) => (b.cut = 1)); },
    pose(t) {
      const [i, f] = phase(t);
      const down = i >= bites ? 0 : i < 0 ? smoothstep(0.1, 0.8, t) : f < 0.42 ? 1 : mix(0.5, 1, Math.max(smoothstep(0.58, 0.42, f), i < bites - 1 ? smoothstep(0.88, 1, f) : 0));
      const tug = i >= 0 && f > 0.3 && f < 0.46 ? Math.sin(((f - 0.3) / 0.16) * Math.PI) : 0;
      return {
        neck: graze.neck * down + tug * 0.12, head: graze.head * down - tug * 0.25, pitch: graze.pitch * down, look: tug * 0.12 * (i % 2 ? 1 : -1),
        jaw: f < 0.3 && down > 0.9 ? Math.abs(Math.sin(t * 13)) * 0.16 : f > 0.5 || i >= bites ? Math.max(0, Math.sin(t * 10)) * 0.17 : 0,
      };
    },
    after(t, dt) {
      const [i, f] = phase(t); mouth(m);
      if (i >= done && f > 0.4 && done < bites) { done++; sound.munch(); crumbs.burst(m, 5, 0.6); }
      held(m, done ? smoothstep(0.98, 0.5, i >= bites ? 1 : i + 1 > done ? 1 : f) : 0, t);
      const grow = smoothstep(0, 0.7, t);
      list.forEach((b, n) => {
        if (b.bite < done) b.cut = Math.max(0.16, b.cut - dt * 6);
        const pull = i >= 0 && b.bite === i && f < 0.42 ? smoothstep(0.24, 0.4, f) : 0;
        place(blades, n, at.x + b.x, y0 - 0.01, b.z, b.lean + Math.sin(t * 2 + n) * 0.05, b.a, pull * 0.4, 1.1, b.h * grow * b.cut * (1 + pull * 0.2), 1.1);
      });
      blades.instanceMatrix.needsUpdate = true;
      crumbs.update(dt, y0);
    },
  };
}

/* ---------- Rhino: mows a heap of hay with its wide lips ---------- */

export function hayMeal({ solve, mouth, floor, sound, baby }) {
  const group = new THREE.Group(), heap = new THREE.Group(), rnd = random(9), N = 420, R = 0.5, H = 0.36, lead = 0.8, cycle = 4, rounds = baby ? 1 : 2;
  const golds = ['#d9b04c', '#e8c868', '#bf9a3d'].map((c) => new THREE.Color(c));
  const stalks = instanced(stalkGeo(), mat('#ffffff', 0.9), N);
  for (let i = 0; i < N; i++) {
    const a = rnd() * TAU, r = R * Math.sqrt(rnd()), y = H * (1 - (r / R) ** 2) * (0.55 + 0.5 * rnd());
    place(stalks, i, Math.cos(a) * r, y, Math.sin(a) * r, 1.15 + rnd() * 0.8, rnd() * TAU, 0, 1.5, 0.22 + rnd() * 0.22, 1.5);
    stalks.setColorAt(i, golds[i % 3]);
  }
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 12, 0, TAU, 0, Math.PI / 2).scale(R * 0.95, H * 0.92, R * 0.95), mat('#c39d42', 1));
  core.castShadow = core.receiveShadow = true;
  heap.add(stalks, core); group.add(heap);
  const held = makeMouthful(group, stalkGeo(), mat('#e8c868'), 22, 0.3), crumbs = makeCrumbs(group, new THREE.BoxGeometry(0.05, 0.004, 0.004), '#e8c868');
  const m = new THREE.Vector3(), at = new THREE.Vector3();
  let low = null, y0 = 0, size = 1, puff = 0;
  const phase = (t) => { const c = (t - lead) / cycle; return [Math.floor(c), c - Math.floor(c)]; };
  const sweep = (t) => Math.sin((t - lead) * 3.1) * 0.55;
  return {
    group, dur: lead + rounds * cycle + 0.8, ahead: 2.0,
    begin() { y0 = floor(1.9); low = solve(y0 + 0.2, at); heap.position.set(at.x + 0.05, y0, 0); size = 1; puff = 0; crumbs.clear(); },
    pose(t) {
      const [i, f] = phase(t), down = i >= rounds ? 0 : i < 0 ? smoothstep(0.1, 0.8, t) : Math.max(smoothstep(0.72, 0.6, f), i < rounds - 1 ? smoothstep(0.9, 1, f) : 0);
      return { neck: low.neck * down, head: low.head * down, pitch: low.pitch * down, look: sweep(t) * smoothstep(0.7, 1, down) * (i < 0 ? 0 : 1), jaw: Math.abs(Math.sin(t * (down > 0.9 ? 12 : 8))) * 0.16 };
    },
    after(t, dt) {
      const [i, f] = phase(t), eating = i >= 0 && i < rounds && f < 0.62; mouth(m);
      if (eating) {
        size = Math.max(0.12, size - (dt * 0.88) / (rounds * cycle * 0.62));
        if ((puff -= dt) < 0) { puff = 0.42; crumbs.burst(m, 6, 0.7); sound.munch(); }
      }
      heap.scale.set(mix(0.75, 1, size), size, mix(0.75, 1, size)).multiplyScalar(smoothstep(0, 0.45, t) * smoothstep(this.dur, this.dur - 0.4, t) + 1e-4);
      heap.rotation.y = eating ? Math.sin(t * 6) * 0.03 : heap.rotation.y;
      held(m, i < 0 ? 0 : eating ? smoothstep(0, 0.2, i ? 1 : f) : smoothstep(1, 0.66, i >= rounds ? 1 : f), t);
      crumbs.update(dt, y0);
    },
  };
}

/* ---------- Giraffe: strips a real tree (trees.js) with its long tongue ---------- */

export function treeMeal({ aim, mouth, root, floor, sound, S }) {
  const group = new THREE.Group(), rnd = random(31), lead = 0.9, cycle = 2.1, n = 5;
  const green = [mat('#5c9b36'), mat('#79b548')], leaf = new THREE.OctahedronGeometry(1).scale(0.075, 0.012, 0.034);
  const crumbs = makeCrumbs(group, leaf.clone().scale(0.8, 0.8, 0.8), '#79b548'), m = new THREE.Vector3(), w = new THREE.Vector3(), bite = new THREE.Group();
  for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(leaf, green[i % 2]); l.position.set(rnd() * 0.07 - 0.02, (rnd() - 0.6) * 0.08, (rnd() - 0.5) * 0.16); l.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); bite.add(l); }
  group.add(bite);
  let done = 0, poses = [];
  const phase = (t) => { const c = (t - lead) / cycle; return [Math.floor(c), c - Math.floor(c)]; };
  return {
    group, dur: lead + n * cycle + 0.9, ahead: 3.2,
    // a neck pose for each bite, spread over the leafy branch in front
    begin() { done = 0; crumbs.clear(); poses = [[0, 0], [0.14, 0.09], [-0.12, -0.1], [0.06, -0.14], [-0.06, 0.13]].map(([dy, look]) => aim(S.eat.y + dy, look)); },
    pose(t) {
      const [i, f] = phase(t), q = poses[clamp(i, 0, n - 1)], to = poses[clamp(i + 1, 0, n - 1)];
      if (i >= n) return { neck: 0.03, head: 0, jaw: Math.max(0, Math.sin(t * 8)) * 0.15 };
      const near = i < 0 ? smoothstep(0.1, 0.9, t) : 1, back = i < 0 ? 0 : smoothstep(0.36, 0.52, f) * smoothstep(1, 0.88, f), k = f > 0.6 && i >= 0 ? to : q;
      return { neck: k.neck * near + back * 0.13, head: k.head * near - back * 0.22, look: k.look * near * (1 - back * 0.4), lick: i < 0 ? smoothstep(0.6, 0.9, t) * 0.6 : smoothstep(0.5, 0.36, f) * (0.85 + 0.25 * Math.sin(t * 9)), jaw: back > 0.5 ? Math.max(0, Math.sin(t * 9)) * 0.17 : 0.08 };
    },
    after(t, dt) {
      const [i, f] = phase(t); mouth(m);
      if (i >= done && f > 0.36 && done < n) {
        done++; sound.munch(); crumbs.burst(m, 7, 0.5);
        w.copy(m).x += 0.1;
        S.eat?.tree.bite(root.localToWorld(w), 0.24 * Math.sqrt(root.scale.x));
      }
      const k = done && done === i + 1 ? smoothstep(0.95, 0.5, f) : 0;
      bite.visible = k > 0.03; bite.position.copy(m); bite.scale.setScalar(Math.max(0.01, k));
      crumbs.update(dt, floor(2));
    },
  };
}

/* ---------- Lion: lies down and gnaws a bone between its paws ---------- */

export function boneMeal({ solve, mouth, floor, sound, baby }) {
  const group = new THREE.Group(), joint = new THREE.Group(), meat = new THREE.Group(), bites = baby ? 4 : 6;
  const g = new THREE.SphereGeometry(0.15, 32, 22).scale(1, 0.72, 0.95), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.07 * Math.sin(x * 30 + y * 20) * Math.cos(z * 32); p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals();
  const flesh = new THREE.Mesh(g, mat('#a5382a', 0.5)), fat = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.018, 8, 28).scale(1, 1, 1.4).rotateX(Math.PI / 2).translate(0, 0.055, 0), mat('#f0cdb0', 0.6));
  meat.add(flesh, fat);
  const ivory = mat('#f6ecd2', 0.55), rod = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.5, 12).rotateX(Math.PI / 2), ivory);
  joint.add(meat, rod);
  for (const s of [1, -1]) for (const q of [1, -1]) joint.add(new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 10).translate(q * 0.026, 0, s * 0.255), ivory));
  joint.traverse((o) => (o.castShadow = true));
  group.add(joint);
  const scrap = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8).scale(0.055, 0.02, 0.035), flesh.material); group.add(scrap);
  const crumbs = makeCrumbs(group, new THREE.SphereGeometry(0.011, 6, 5), '#b5483a'), at = new THREE.Vector3(), m = new THREE.Vector3();
  const lead = 2.3, cycle = 1.35;
  let low = null, y0 = 0, done = 0, landed = false;
  const phase = (t) => { const c = (t - lead) / cycle; return [Math.floor(c), c - Math.floor(c)]; };
  return {
    group, dur: lead + bites * cycle + 1.7, ahead: 1.5,
    begin() { y0 = floor(1.35); low = solve(y0 + 0.24, at, { lie: true }); done = 0; landed = false; crumbs.clear(); meat.scale.setScalar(1); joint.rotation.set(0, 0, 0); },
    pose(t) {
      const [i, f] = phase(t), lie = t > 0.75 && t < this.dur - 1.3;
      if (t < 1.3) return { neck: t < 0.7 ? 0.08 : -0.1, head: -0.05, jaw: 0.1 * smoothstep(0.6, 0.9, t), lie };
      const down = smoothstep(1.3, 2.2, t) * smoothstep(bites - 0.2, bites - 0.6, i + f), tear = i >= 0 && i < bites && f > 0.45 && f < 0.85 ? Math.sin(((f - 0.45) / 0.4) * Math.PI) : 0;
      return {
        lie, neck: low.neck * down + tear * 0.13, head: low.head * down + tear * 0.12, look: down * (Math.sin(t * 2.1) * 0.12 + tear * (i % 2 ? 0.55 : -0.55)),
        jaw: tear ? 0.05 : i >= bites ? Math.max(0, Math.sin(t * 8)) * 0.15 : Math.abs(Math.sin(t * 9)) * 0.3 * down, lid: tear > 0.3 ? 0.55 : 1,
      };
    },
    after(t, dt) {
      const [i, f] = phase(t); mouth(m);
      // tossed in from the front, it bounces and comes to rest
      const fly = clamp(t / 0.6), rest = 0.1 + y0, x = at.x + (1 - fly) * 2.6;
      if (fly === 1 && !landed) { landed = true; sound.clop(1); }
      joint.position.set(x, fly < 1 ? rest + 1.5 * (4 * fly * (1 - fly)) * 0.8 + (1 - fly) * 0.9 : rest + thud(0.16, t - 0.6), 0);
      joint.rotation.z = fly < 1 ? (1 - fly) * 7 : 0;
      if (i >= done && f > 0.5 && done < bites) { done++; sound.munch(); crumbs.burst(m, 7, 0.7); }
      const tear = i >= 0 && i < bites && f > 0.45 && f < 0.85 ? Math.sin(((f - 0.45) / 0.4) * Math.PI) : 0;
      joint.rotation.y = tear * (i % 2 ? 0.35 : -0.35); joint.rotation.x = tear * 0.2;
      const s = Math.max(0.02, 1 - done / bites); meat.scale.lerp(V.set(0.35 + s * 0.65, 0.3 + s * 0.7, 0.4 + s * 0.6).multiplyScalar(done >= bites ? 0.01 : 1), 1 - Math.exp(-10 * dt));
      joint.scale.setScalar(Math.max(1e-3, smoothstep(this.dur, this.dur - 0.4, t)));
      scrap.visible = done > 0 && i < bites + 1 && f > 0.5; scrap.position.set(m.x - 0.01, m.y - 0.02, m.z + 0.02); scrap.scale.setScalar(Math.max(0.01, 1.1 - f)*1.6);
      crumbs.update(dt, y0);
    },
  };
}

/* ---------- Elephant: picks up watermelons with its trunk ---------- */

function melon() {
  const g = new THREE.SphereGeometry(0.16, 32, 20).scale(1.12, 1, 1), p = g.attributes.position, col = [], a = new THREE.Color('#2f7d35'), b = new THREE.Color('#8fcf62');
  for (let i = 0; i < p.count; i++) { const c = a.clone().lerp(b, smoothstep(0.1, 0.5, Math.sin(Math.atan2(p.getZ(i), p.getY(i)) * 8 + Math.sin(p.getX(i) * 60) * 0.5))); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
  m.castShadow = true;
  return m;
}
const REACH = [0.55, 0.3, 0.2, 0.15, 0.15, 0.1], TO_MOUTH = [0.28, -0.21, -0.79, -1.0, -1.15, -0.87];

export function melonMeal({ probe, tip, mouth, floor, sound, S, baby }) {
  const group = new THREE.Group(), count = baby ? 2 : 3, lead = 1.2, cycle = 3;
  const melons = Array.from({ length: count }, () => { const m = melon(); group.add(m); return { m, at: new THREE.Vector3(), look: 0, trunk: null }; });
  const crumbs = makeCrumbs(group, new THREE.SphereGeometry(0.022, 7, 6), '#ff4f56'), m = new THREE.Vector3(), h = new THREE.Vector3();
  let y0 = 0, done = 0;
  const phase = (t) => { const c = (t - lead) / cycle; return [Math.floor(c), c - Math.floor(c)]; };
  return {
    group, dur: lead + count * cycle + 0.4, ahead: 2.5,
    begin() {
      y0 = floor(2.4); done = 0; crumbs.clear();
      melons.forEach((q, i) => {
        q.look = (i - (count - 1) / 2) * 0.3;
        // lift the trunk just enough to touch the top of the melon
        let k = -0.1;
        do { k += 0.04; q.trunk = REACH.map((r) => r * k); probe({ neck: -0.08, look: q.look, trunk: q.trunk }, q.at, true); } while (q.at.y < y0 + 0.24 && k < 1.6);
        q.at.y = y0 + (floor(2.4) > 0.05 ? 0.06 : 0.16); // it bobs when it floats
        q.m.visible = true; q.m.scale.setScalar(1);
      });
    },
    pose(t) {
      const [i, f] = phase(t), n = clamp(i < 0 ? 0 : i, 0, count - 1), q = melons[n];
      if (i >= count) { S.trunk = null; return { neck: 0.05, jaw: Math.max(0, Math.sin(t * 7)) * 0.2 }; }
      const reach = i < 0 ? smoothstep(0.5, 1.2, t) : f < 0.6 ? 1 : smoothstep(0.82, 1, f), lift = i < 0 ? 0 : smoothstep(0.2, 0.5, f) * smoothstep(0.82, 0.66, f);
      const to = f > 0.7 && n + 1 < count ? melons[n + 1] : q;
      S.trunk = REACH.map((_, j) => mix(to.trunk[j] * reach + (j > 3 ? 0.12 * (1 - reach) : 0), TO_MOUTH[j], lift));
      S.trunk[0] += 0.45 * Math.sin(Math.PI * lift); S.trunk[1] += 0.25 * Math.sin(Math.PI * lift); // swing out, clear of the chest
      if (f < 0.24 && f > 0.1 && i >= 0) { S.trunk[5] += 0.35; S.trunk[4] += 0.15; } // curl round it
      return { neck: mix(-0.08, 0.05, lift), head: 0.08 * lift, look: mix(to.look, 0, lift), jaw: f > 0.36 && f < 0.6 ? 0.42 : f >= 0.6 || i > 0 ? Math.max(0, Math.sin(t * 8)) * 0.2 : 0 };
    },
    after(t, dt) {
      const [i, f] = phase(t); mouth(m); tip(h);
      melons.forEach((q, n) => {
        if (n < i || i >= count || (n === i && f > 0.6)) {
          if (q.m.visible) { q.m.visible = false; if (n >= done) { done++; sound.crunch(); crumbs.burst(m, 12, 1); } }
          return;
        }
        const roll = clamp((t - n * 0.12) / 0.9), away = (1 - roll) ** 2;
        q.m.position.copy(q.at); q.m.position.x += away * 3; q.m.rotation.set(n, n * 2, away * -14);
        if (y0 > 0.05) q.m.position.y += Math.sin(t * 2.4 + n * 2) * 0.02;
        if (n === i && f > 0.16) { q.m.position.lerp(h, smoothstep(0.16, 0.24, f)); q.m.position.lerp(V.set(m.x - 0.05, m.y, 0), smoothstep(0.48, 0.6, f)); q.m.scale.setScalar(mix(1, 0.8, smoothstep(0.5, 0.6, f))); }
      });
      crumbs.update(dt, y0);
    },
  };
}

/* ---------- Hippo: catches whole pumpkins ---------- */

function pumpkin() {
  const all = new THREE.Group(), g = new THREE.SphereGeometry(0.18, 48, 20), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), k = 0.93 + 0.09 * Math.abs(Math.cos(Math.atan2(z, x) * 4));
    p.setXYZ(i, x * k, p.getY(i) * 0.78 - 0.03 * Math.exp(-(x * x + z * z) / 0.002), z * k);
  }
  g.computeVertexNormals();
  const body = new THREE.Mesh(g, mat('#f08a24', 0.5)), stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.026, 0.09, 8).translate(0, 0.145, 0), mat('#5c7a34'));
  body.castShadow = true; all.add(body, stem);
  return all;
}

export function pumpkinMeal({ jawPoint, floor, sound, baby }) {
  const group = new THREE.Group(), count = baby ? 2 : 3, lead = 0.5, cycle = 2.7, one = pumpkin(), m = new THREE.Vector3(), from = new THREE.Vector3();
  const crumbs = makeCrumbs(group, new THREE.TetrahedronGeometry(0.03), '#f59a35');
  group.add(one);
  let done = 0, chew = 0;
  const phase = (t) => { const c = (t - lead) / cycle; return [Math.floor(c), c - Math.floor(c)]; };
  return {
    group, dur: lead + count * cycle + 0.4, ahead: 2.2,
    begin() { done = 0; chew = 0; crumbs.clear(); },
    pose(t) {
      const [i, f] = phase(t), open = i >= count ? 0 : i < 0 ? smoothstep(0, 0.5, t) : f < 0.46 ? 1 : i < count - 1 ? smoothstep(0.84, 1, f) : 0;
      const shut = f > 0.46 || i >= count;
      return { neck: 0.12 * open, head: 0.3 * open - (f > 0.44 && f < 0.56 ? 0.12 : 0), jaw: open + (shut && !open ? Math.max(0, Math.sin(t * 10)) * 0.24 : 0) };
    },
    after(t, dt) {
      const [i, f] = phase(t), n = i + (f > 0.9 ? 1 : 0); jawPoint(m);
      const fly = f / 0.38;
      one.visible = i >= 0 && i < count && f < 0.49;
      if (one.visible) {
        const side = i % 2 ? -0.7 : 0.7;
        from.set(m.x + 3.4, Math.max(0.2, floor(3)), side);
        if (fly < 1) { one.position.lerpVectors(from, m, fly); one.position.y += 4 * fly * (1 - fly) * 1.35; one.rotation.set(fly * 5, i, fly * 7); } else one.position.copy(m);
      }
      if (i >= done && f > 0.49 && done < count) { done++; sound.crunch(); crumbs.burst(m, 16, 1.3); chew = 0.35; }
      if (n < count + 1 && f > 0.5 && (chew -= dt) < 0 && f < 0.85) { chew = 0.35; crumbs.burst(m, 2, 0.6); sound.munch(); }
      crumbs.update(dt, floor(2.2));
    },
  };
}

/* ---------- Gazelle: picks berries one by one, and keeps looking up ---------- */

export function berryMeal({ probe, mouth, floor, sound }) {
  const group = new THREE.Group(), bush = new THREE.Group(), rnd = random(47), lead = 0.9, cycle = 1.9;
  const poses = [{ neck: -0.5, head: 0.2, look: 0 }, { neck: -0.72, head: 0.36, look: 0.24 }, { neck: -0.42, head: 0.14, look: -0.22 }, { neck: -0.8, head: 0.4, look: -0.1 }, { neck: -0.58, head: 0.26, look: 0.12 }];
  const berry = new THREE.MeshStandardMaterial({ color: '#d3263f', roughness: 0.25 }), ball = new THREE.SphereGeometry(0.021, 14, 10), green = ['#3f8434', '#5a9f3d', '#78b64c'].map((c) => new THREE.Color(c));
  const crumbs = makeCrumbs(group, new THREE.SphereGeometry(1, 6, 4).scale(0.018, 0.003, 0.01), '#5a9f3d'), m = new THREE.Vector3(), bunches = [], bite = new THREE.Mesh(ball, berry);
  group.add(bush, bite);
  let done = 0;
  const grow = () => {
    const spots = poses.map((q) => probe(q, new THREE.Vector3()).add(new THREE.Vector3(0.035, 0, 0))), c = new THREE.Vector3();
    spots.forEach((s) => c.addScaledVector(s, 1 / spots.length));
    c.x += 0.27; c.y -= 0.06;
    const R = [0.29, c.y * 0.86, 0.36], N = 900, leaves = instanced(new THREE.SphereGeometry(1, 8, 6).scale(0.036, 0.007, 0.02), mat('#ffffff', 0.7), N);
    for (let i = 0; i < N; i++) {
      const a = rnd() * TAU, u = rnd() * 2 - 1, r = (0.68 + 0.36 * rnd()) * (1 + 0.1 * Math.sin(a * 3 + u * 4)), k = Math.sqrt(1 - u * u);
      place(leaves, i, c.x + Math.cos(a) * k * R[0] * r, c.y + u * R[1] * r, Math.sin(a) * k * R[2] * r, rnd() - 0.5, rnd() * TAU, rnd() * 1.2 - 0.6, 0.9 + rnd() * 0.7);
      leaves.setColorAt(i, green[i % 3]);
    }
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3).scale(R[0] * 0.7, R[1] * 0.78, R[2] * 0.7).translate(c.x, c.y, 0), mat('#24551f', 1));
    core.castShadow = true;
    bush.add(leaves, core);
    const cluster = (s) => {
      const b = new THREE.Group(); b.position.copy(s);
      for (let i = 0; i < 4; i++) { const q = new THREE.Mesh(ball, berry); q.position.set((i % 2) * 0.02 - 0.005, -0.012 * i + 0.012, ((i * 7) % 4 - 1.5) * 0.019); q.castShadow = true; b.add(q); }
      bush.add(b);
      return b;
    };
    spots.forEach((s) => bunches.push(cluster(s)));
    for (let i = 0; i < 9; i++) { const a = rnd() * TAU, u = rnd() * 1.3 - 0.5, k = Math.sqrt(1 - u * u); if (Math.cos(a) > -0.5) cluster(new THREE.Vector3(c.x + Math.cos(a) * k * R[0], c.y + u * R[1], Math.sin(a) * k * R[2])); }
  };
  const phase = (t) => { const c = (t - lead) / cycle; return [Math.floor(c), c - Math.floor(c)]; };
  return {
    group, dur: lead + poses.length * cycle + 0.7, ahead: 1.15,
    begin() { if (!bunches.length) grow(); done = 0; bush.position.y = floor(1.1); crumbs.clear(); bunches.forEach((b) => b.scale.setScalar(1)); },
    pose(t) {
      const [i, f] = phase(t), n = poses.length, q = poses[clamp(i, 0, n - 1)], to = poses[clamp(i + 1, 0, n - 1)];
      if (i >= n) return { neck: 0.06, jaw: Math.max(0, Math.sin(t * 12)) * 0.12 };
      if (i < 0) { const k = smoothstep(0.35, 0.9, t); return { neck: q.neck * k, head: q.head * k, look: q.look * k }; }
      // nibble, then snap upright and watch for danger while chewing
      const up = smoothstep(0.3, 0.42, f) * (i < n - 1 ? smoothstep(1, 0.86, f) : 1), next = f > 0.6 && i < n - 1 ? to : q, tug = f > 0.18 && f < 0.32 ? Math.sin(((f - 0.18) / 0.14) * Math.PI) : 0;
      return { neck: mix(next.neck, 0.12, up) + tug * 0.05, head: mix(next.head, 0, up) - tug * 0.12, look: mix(next.look, i % 2 ? 0.7 : -0.7, up), jaw: f < 0.3 ? Math.abs(Math.sin(t * 16)) * 0.13 : up > 0.8 ? Math.max(0, Math.sin(t * 13)) * 0.13 : 0 };
    },
    after(t, dt) {
      const [i, f] = phase(t); mouth(m);
      if (i >= done && f > 0.27 && done < poses.length) { done++; sound.munch(); crumbs.burst(m, 4, 0.45); }
      bunches.forEach((b, k) => b.scale.setScalar(Math.max(1e-3, mix(b.scale.x, k < done ? 0 : 1, 1 - Math.exp(-16 * dt)))));
      bush.scale.setScalar(Math.max(1e-3, smoothstep(0, 0.6, t) * smoothstep(this.dur, this.dur - 0.45, t)));
      bush.rotation.z = i >= 0 && f > 0.18 && f < 0.5 ? Math.sin((f - 0.18) * 45) * 0.05 * (0.5 - f) : 0;
      const k = done === i + 1 ? smoothstep(0.62, 0.45, f) : 0;
      bite.visible = k > 0.02; bite.position.copy(m); bite.scale.setScalar(Math.max(0.01, k));
      crumbs.update(dt, floor(1));
    },
  };
}

/* ---------- Flamingo: head upside down in the water, sieving out shrimps ---------- */

export function shrimpMeal({ probe, mouth, floor, sound, baby }) {
  const group = new THREE.Group(), rnd = random(63), N = 22, lead = 1.1, cycle = 4.1, rounds = baby ? 1 : 2, m = new THREE.Vector3(), at = new THREE.Vector3();
  const pool = new THREE.Group(), disc = (r, color, y, opacity = 1) => {
    const g = new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.07 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    const d = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: opacity < 1 ? 0.12 : 1, transparent: opacity < 1, opacity })); d.position.y = y; d.receiveShadow = true; pool.add(d); return d;
  };
  disc(0.5, '#b99b62', 0.006); disc(0.43, '#2f9fc0', 0.012); disc(0.36, '#48bcd6', 0.014, 0.6);
  // a shrimp: a curled body that narrows to a fan of a tail
  const g = new THREE.TorusGeometry(0.02, 0.008, 8, 14, 3.6).rotateX(Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = (Math.atan2(p.getZ(i), p.getX(i)) + TAU) % TAU, k = 1.15 - 0.2 * Math.abs(a - 1.4), r = Math.hypot(p.getX(i), p.getZ(i)), q = 0.02 + (r - 0.02) * k; p.setXYZ(i, (p.getX(i) / r) * q, p.getY(i) * k, (p.getZ(i) / r) * q); }
  g.computeVertexNormals();
  const shrimps = instanced(g, mat('#ff6f52', 0.4), N), list = Array.from({ length: N }, (_, i) => ({ a: rnd() * TAU, r: 0.08 + 0.29 * Math.sqrt(rnd()), w: (rnd() - 0.5) * 1.4, s: 1, i }));
  const drops = makeCrumbs(group, new THREE.SphereGeometry(0.011, 8, 6), '#a5e6ff');
  group.add(pool, shrimps);
  let low = null, y0 = 0, wet = false, sip = 0;
  const phase = (t) => { const c = (t - lead) / cycle; return [Math.floor(c), c - Math.floor(c)]; };
  return {
    group, dur: lead + rounds * cycle + 0.5, ahead: 0.6,
    begin() {
      y0 = floor(0.42); wet = floor(0.42) > 0.05; pool.visible = !wet; drops.clear(); list.forEach((q) => (q.s = 1));
      // uncurl the neck until the beak meets the water, with the head tipped over
      let n = 0.2;
      do { n += 0.03; low = { neck: n, head: clamp(-2.74 + 2.62 * n, -0.95, -0.1), pitch: -0.35 * n }; } while (probe(low, at).y > y0 + 0.07 && n < 1);
      while (probe(low, at).y > y0 + 0.07 && low.pitch > -0.75) low.pitch -= 0.03; // tip the body for the last bit
      pool.position.set(at.x, y0, 0); at.y = y0 + (wet ? 0.004 : 0.022);
    },
    pose(t) {
      const [i, f] = phase(t), down = i >= rounds ? 0 : i < 0 ? smoothstep(0.1, 1, t) : Math.max(smoothstep(0.8, 0.68, f), i < rounds - 1 ? smoothstep(0.9, 1, f) : 0), gulp = f > 0.78 && f < 0.95 ? Math.sin(((f - 0.78) / 0.17) * Math.PI) : 0;
      return { neck: low.neck * down - gulp * 0.06, head: low.head * down + gulp * 0.35, pitch: low.pitch * down, look: Math.sin((t - lead) * 2.4) * 0.42 * down * smoothstep(0, 0.5, t - lead), jaw: down > 0.9 ? 0.08 + 0.09 * Math.sin(t * 26) : gulp * 0.25 };
    },
    after(t, dt) {
      const [i, f] = phase(t), eating = i >= 0 && i < rounds && f < 0.7; mouth(m);
      const left = N * (1 - clamp(eating ? (i + f / 0.7) / rounds : i < 0 ? 0 : (i + 1) / rounds));
      const size = smoothstep(0, 0.5, t) * smoothstep(this.dur, this.dur - 0.4, t);
      pool.scale.setScalar(Math.max(1e-3, size));
      list.forEach((q, k) => {
        q.a += q.w * dt; q.s = mix(q.s, k < left ? 1 : 0, 1 - Math.exp(-12 * dt));
        const r = q.r + 0.02 * Math.sin(t * 3 + k);
        place(shrimps, k, at.x + Math.cos(q.a) * r, at.y + 0.004 * Math.sin(t * 5 + k), Math.sin(q.a) * r, 0, -q.a + Math.sin(t * 6 + k) * 0.4 + (q.w > 0 ? 3 : 0), 0, q.s * size * 1.25);
      });
      shrimps.instanceMatrix.needsUpdate = true;
      if (eating && (sip -= dt) < 0) { sip = 0.55; drops.burst(m.setY(y0 + 0.03), 4, 0.45); sound.sip(); }
      drops.update(dt, y0);
    },
  };
}

/* ---------- Ostrich: pecks up seeds and pebbles, then each gulp slides down its long neck ---------- */

export function peckMeal({ probe, mouth, floor, sound, uniforms, baby }) {
  const group = new THREE.Group(), rnd = random(91), lead = 1, cycle = 3.4, rounds = baby ? 2 : 3, PECKS = 3, hits = rounds * PECKS;
  const m = new THREE.Vector3(), at = new THREE.Vector3();
  const spots = Array.from({ length: hits }, (_, i) => [((i * 2) % 3 - 1) * 0.05, ((i % 3) - 1) * 0.16]);
  // each peck takes the crumbs nearest to it
  const scatter = (n) => Array.from({ length: n }, () => {
    const a = rnd() * TAU, r = 0.34 * Math.sqrt(rnd()), x = Math.cos(a) * r, z = Math.sin(a) * r;
    return { x, z, a: rnd() * TAU, k: 0.7 + rnd() * 0.6, s: 1, bite: Math.floor(rnd() * (hits + 1.5)) };
  });
  const N = [90, 26, 46], lists = N.map(scatter);
  const seeds = instanced(new THREE.SphereGeometry(1, 8, 6).scale(0.017, 0.009, 0.01), mat('#e9b949', 0.6), N[0]);
  const stones = instanced(new THREE.IcosahedronGeometry(0.022, 2).scale(1.2, 0.7, 1), mat('#ffffff', 0.35), N[1]);
  const leaves = instanced(new THREE.SphereGeometry(1, 8, 6).scale(0.042, 0.005, 0.02), mat('#ffffff', 0.7), N[2]);
  const greys = ['#c9c2b6', '#9d8f86', '#e6ddd0', '#b98f78'].map((c) => new THREE.Color(c)), greens = ['#5a9f3d', '#78b64c', '#94c95a'].map((c) => new THREE.Color(c));
  for (let i = 0; i < N[1]; i++) stones.setColorAt(i, greys[i % 4]);
  for (let i = 0; i < N[2]; i++) leaves.setColorAt(i, greens[i % 3]);
  const crumbs = makeCrumbs(group, new THREE.SphereGeometry(0.009, 6, 5), '#e9b949');
  group.add(seeds, stones, leaves);
  let low = null, y0 = 0, done = 0, gulps = 0;
  const phase = (t) => { const c = (t - lead) / cycle; return [Math.floor(c), c - Math.floor(c)]; };
  const EAT = 0.5; // the part of each round spent pecking
  return {
    group, dur: lead + rounds * cycle + 0.4, ahead: 1.2,
    begin() {
      y0 = floor(1.1); done = gulps = 0; crumbs.clear(); lists.flat().forEach((q) => (q.s = 1));
      let n = 0.3;
      do { n += 0.02; low = { neck: n, head: 0, pitch: -0.35 * n }; } while (probe(low, at).y > y0 + 0.02 && n < 1);
      while (probe(low, at).y > y0 + 0.02 && low.pitch > -0.8) low.pitch -= 0.02; // tip the body for the last bit
    },
    pose(t) {
      const [i, f] = phase(t);
      if (i >= rounds) return { neck: 0, jaw: Math.max(0, Math.sin(t * 9)) * 0.1 };
      const down = i < 0 ? smoothstep(0.1, 0.95, t) : Math.max(smoothstep(EAT + 0.13, EAT, f), i < rounds - 1 ? smoothstep(0.86, 1, f) : 0);
      const beat = (f / EAT) * PECKS, n = Math.min(PECKS - 1, Math.floor(beat)), b = beat - Math.floor(beat), pecking = i >= 0 && f < EAT;
      const lift = pecking ? 0.5 + 0.5 * Math.cos(b * TAU) : 1, side = pecking ? spots[i * PECKS + n][1] * 0.9 : 0; // the beak strikes halfway through each beat
      return { neck: low.neck * down * (1 - 0.13 * lift), head: 0.16 * lift * down + (f > EAT + 0.08 && f < 0.75 && i >= 0 ? 0.3 : 0), pitch: low.pitch * down, look: side * down, jaw: pecking ? 0.26 * lift : 0 };
    },
    after(t, dt) {
      const [i, f] = phase(t); mouth(m);
      const struck = i < 0 ? 0 : i >= rounds ? hits : i * PECKS + Math.min(PECKS, Math.floor((f / EAT) * PECKS + 0.5));
      if (struck > done) { done = struck; sound.peck(); crumbs.burst(m.setY(y0 + 0.02), 5, 0.45); }
      const slide = i >= 0 && i < rounds ? (f - EAT - 0.14) / 0.34 : -1;
      uniforms.uGulp.value = slide > 0 ? slide * 1.2 : -1;
      if (slide > 0 && gulps === i) { gulps++; sound.gulp(); }
      const size = smoothstep(0, 0.5, t) * smoothstep(this.dur, this.dur - 0.4, t);
      lists.forEach((list, k) => {
        const mesh = [seeds, stones, leaves][k];
        list.forEach((q, n) => { q.s = mix(q.s, q.bite < done ? 0 : 1, 1 - Math.exp(-18 * dt)); place(mesh, n, at.x + q.x, y0 + 0.008 + (k === 2 ? 0.01 : 0), q.z, k === 2 ? 0.25 : 0, q.a, k === 2 ? 0.3 : 0, q.k * q.s * size); });
        mesh.instanceMatrix.needsUpdate = true;
      });
      crumbs.update(dt, y0);
    },
  };
}

/* ---------- Warthog: kneels down and digs up carrots with its snout ---------- */

function carrot() {
  const g = new THREE.Group(), root = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.15], [0.012, -0.12], [0.026, -0.04], [0.033, 0.02], [0.026, 0.045], [0, 0.05]].map(([a, b]) => new THREE.Vector2(a, b)), 16), mat('#f2872b', 0.55));
  g.add(root);
  for (let i = 0; i < 3; i++) g.add(new THREE.Mesh(new THREE.TorusGeometry(0.03 - i * 0.004, 0.0018, 4, 18).rotateX(Math.PI / 2).translate(0, 0.01 - i * 0.03, 0), mat('#c9641a')));
  for (let i = 0; i < 6; i++) g.add(new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.13, 5).translate(0, 0.065, 0).rotateZ(0.15 + (i % 3) * 0.16).rotateY(i * 1.05).translate(0, 0.045, 0), mat(i % 2 ? '#4f9a35' : '#6cb648')));
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function rootMeal({ solve, mouth, floor, sound, baby, bow }) {
  const group = new THREE.Group(), bed = new THREE.Group(), n = baby ? 2 : 3, lead = 1.5, cycle = 3.1, rnd = random(19), soil = mat('#6b4327', 1);
  // a little heap of loose earth
  const heap = new THREE.SphereGeometry(1, 40, 14, 0, TAU, 0, Math.PI / 2), hp = heap.attributes.position;
  for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i), k = 1 + 0.09 * Math.sin(x * 9 + z * 7) + 0.06 * Math.sin(z * 17 - x * 5); hp.setXYZ(i, x * 0.27 * k, y * 0.06 * k, z * 0.36 * k); }
  heap.computeVertexNormals(); bed.add(new THREE.Mesh(heap, soil));
  for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = 0.2 + rnd() * 0.16, s = 0.012 + rnd() * 0.02; bed.add(new THREE.Mesh(new THREE.DodecahedronGeometry(s).translate(Math.cos(a) * r, s * 0.5, Math.sin(a) * r * 1.2), soil)); }
  const carrots = Array.from({ length: n }, (_, i) => { const c = carrot(); group.add(c); return { c, z: (i - (n - 1) / 2) * 0.2 }; });
  group.add(bed);
  const clods = makeCrumbs(group, new THREE.DodecahedronGeometry(0.014), '#5d3a22'), bits = makeCrumbs(group, new THREE.TetrahedronGeometry(0.014), '#ff9a3d'), at = new THREE.Vector3(), m = new THREE.Vector3();
  let low = null, y0 = 0, done = 0, dug = 0, dig = 0;
  const phase = (t) => { const c = (t - lead) / cycle; return [Math.floor(c), c - Math.floor(c)]; }, turn = (i) => (n < 2 || i < 0 || i >= n ? 0 : -carrots[i].z * 1.5);
  return {
    group, dur: lead + n * cycle + 0.9, ahead: 1.15,
    begin() { y0 = floor(1.1); low = solve(y0 + 0.07, at, { bow: true, pitch: bow.pitch }); bed.position.set(at.x + 0.03, y0, 0); done = dug = 0; clods.clear(); bits.clear(); },
    pose(t) {
      const [i, f] = phase(t), down = i >= n ? 0 : i < 0 ? smoothstep(0.5, 1.4, t) : Math.max(smoothstep(0.62, 0.5, f), i < n - 1 ? smoothstep(0.88, 1, f) : 0), root = i >= 0 && f < 0.38 ? Math.sin(f * 60) : 0;
      return { bow: t < this.dur - 1, neck: mix(0.05, low.neck, down) + root * 0.03 + 0.1 * (i >= 0 && i < n ? smoothstep(0.38, 0.5, f) * smoothstep(0.62, 0.52, f) : 0), head: low.head * down + root * 0.06, look: down * mix(turn(i), turn(i + 1), i < 0 ? 1 : smoothstep(0.88, 1, f)) + root * 0.05, jaw: i >= 0 && f > 0.6 ? Math.max(0, Math.sin(t * 11)) * 0.2 : f > 0.34 && f < 0.44 && i >= 0 ? 0.25 : 0 };
    },
    after(t, dt) {
      const [i, f] = phase(t), size = smoothstep(0, 0.5, t) * smoothstep(this.dur, this.dur - 0.5, t); mouth(m);
      bed.scale.setScalar(Math.max(1e-3, size));
      if (i >= 0 && i < n && f < 0.36 && (dig -= dt) < 0) { dig = 0.2; clods.burst(m.setY(y0 + 0.05), 4, 0.8); mouth(m); sound.scrub(); }
      if (i >= dug && f > 0.4 && dug < n) { dug++; sound.pop(); }
      if (i >= done && f > 0.62 && done < n) { done++; sound.crunch(); bits.burst(m, 9, 0.7); }
      carrots.forEach(({ c, z }, k) => {
        c.visible = k >= done;
        const grip = k === i && k < dug ? smoothstep(0.4, 0.46, f) : 0, eaten = k === i ? smoothstep(0.52, 0.62, f) : 0;
        c.position.set(at.x + 0.05, y0 + 0.035 * size, z).lerp(V.set(m.x + 0.02, m.y - 0.005, m.z + 0.02), grip);
        c.rotation.set(grip * 1.35, 0, 0.12 * (1 - grip)); c.scale.setScalar(Math.max(1e-3, size * (1 - 0.6 * eaten)));
      });
      clods.update(dt, y0); bits.update(dt, y0);
    },
  };
}

/* ---------- Meerkat: digs up beetles, then sits up to eat them ---------- */

function beetle() {
  const g = new THREE.Group(), shell = mat('#3a2a5c', 0.25), dark = mat('#1e1620', 0.4);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14).scale(0.036, 0.022, 0.026).translate(0, 0.02, 0), shell), new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10).translate(0.038, 0.018, 0), dark), new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.002, 0.002).translate(-0.004, 0.0425, 0), dark));
  g.userData.legs = [];
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.002, 0.034, 4).rotateX(s * 1.0).translate(0.02 - i * 0.02, 0.01, s * 0.032), dark); g.add(l); g.userData.legs.push(l); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function beetleMeal({ solve, mouth, floor, sound, baby }) {
  const group = new THREE.Group(), n = baby ? 2 : 3, lead = 0.4, cycle = 3.9, sand = mat('#c79a5f', 1), bug = beetle(), at = new THREE.Vector3(), m = new THREE.Vector3();
  const pit = new THREE.Group(), ring = new THREE.TorusGeometry(0.15, 0.045, 10, 36).rotateX(Math.PI / 2), rp = ring.attributes.position;
  for (let i = 0; i < rp.count; i++) { const a = Math.atan2(rp.getZ(i), rp.getX(i)); rp.setY(i, Math.max(0, rp.getY(i)) * (0.8 + 0.35 * Math.sin(a * 5) + 0.2 * Math.sin(a * 11))); }
  ring.computeVertexNormals();
  pit.add(new THREE.Mesh(ring, sand), new THREE.Mesh(new THREE.CircleGeometry(0.14, 30).rotateX(-Math.PI / 2).translate(0, 0.006, 0), mat('#6e4a28', 1)));
  group.add(pit, bug);
  const grains = makeCrumbs(group, new THREE.DodecahedronGeometry(0.009), '#d9ae72');
  let low = null, y0 = 0, done = 0, dig = 0;
  const phase = (t) => { const c = (t - lead) / cycle; return [Math.floor(c), c - Math.floor(c)]; };
  return {
    group, dur: lead + n * cycle + 0.5, ahead: 0.95,
    begin() { y0 = floor(0.85); low = solve(y0 + 0.05, at, { pitch: -0.18 }); pit.position.set(at.x, y0, 0); done = 0; grains.clear(); },
    pose(t) {
      const [i, f] = phase(t);
      if (i < 0 || i >= n) return { up: i >= n };
      // dig, snap it up, then stand and chew while keeping a lookout
      const near = smoothstep(0, 0.1, f), snap = bumpy(0.42, 0.47, 0.53, f), up = f > 0.54;
      return up ? { up: true, look: Math.sin((f - 0.54) * 13) * 0.7 * (i % 2 ? 1 : -1), jaw: f < 0.9 ? Math.max(0, Math.sin(t * 15)) * 0.22 : 0 }
        : { dig: f < 0.36, neck: low.neck * near * (0.78 + 0.22 * Math.max(snap, f < 0.36 ? 0.4 : 0)), head: low.head * near, pitch: low.pitch * near, jaw: snap * 0.4, look: f > 0.34 && f < 0.46 ? 0.12 : 0 };
    },
    after(t, dt) {
      const [i, f] = phase(t), size = smoothstep(0, 0.4, t) * smoothstep(this.dur, this.dur - 0.4, t); mouth(m);
      pit.scale.set(size, size * clamp(0.35 + t * 0.25, 0, 1), size).multiplyScalar(1 + 1e-3);
      if (i >= 0 && i < n && f < 0.36 && (dig -= dt) < 0) { dig = 0.12; grains.burst(V.set(at.x - 0.05, y0 + 0.04, (Math.random() - 0.5) * 0.1), 4, 0.75); if (Math.random() < 0.5) sound.scrub(); }
      bug.visible = i >= done && i < n && f > 0.26;
      if (bug.visible) {
        const out = smoothstep(0.26, 0.42, f), held = smoothstep(0.46, 0.49, f);
        bug.position.set(at.x - 0.02 + out * 0.03, y0 + 0.01 - 0.04 * (1 - out), Math.sin(f * 40) * 0.012 * (1 - held)).lerp(V.set(m.x + 0.02, m.y - 0.02, m.z), held);
        bug.rotation.y = Math.sin(f * 30) * 0.4 + 1.2; bug.userData.legs.forEach((l, k) => (l.rotation.y = Math.sin(t * 30 + k * 2) * 0.35));
      }
      if (i >= done && f > 0.66 && done < n) { done++; sound.crunch(); grains.burst(m, 3, 0.4); }
      grains.update(dt, y0);
    },
  };
}
const bumpy = (a, b, c, t) => smoothstep(a, b, t) * smoothstep(c, b, t);

/* ---------- Crocodile: snaps up fish, then lifts its head to gulp them down whole ---------- */

function fish() {
  const all = new THREE.Group(), g = new THREE.SphereGeometry(1, 30, 18).scale(0.13, 0.05, 0.026), p = g.attributes.position, col = [], back = new THREE.Color('#3f86b8'), side = new THREE.Color('#cfe3ea'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); if (x < 0) p.setY(i, y * (1 + x * 2.2)); c.copy(side).lerp(back, smoothstep(0, 0.03, y)); if (Math.sin(x * 95 + y * 60) > 0.6 && y > 0.008) c.multiplyScalar(0.75); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const fin = mat('#4f97c4', 0.5), tail = new THREE.Shape([[0, 0], [-0.085, 0.055], [-0.06, 0], [-0.085, -0.055]].map(([a, b]) => new THREE.Vector2(a, b))), dark = mat('#141414', 0.2);
  all.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.15 })), new THREE.Mesh(new THREE.ShapeGeometry(tail).translate(-0.115, 0, 0), fin), new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.05, 3).scale(1, 1, 0.12).translate(0, 0.06, 0), fin));
  for (const s of [1, -1]) all.add(new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8).translate(0.09, 0.012, s * 0.017), dark));
  all.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return all;
}

export function fishMeal({ jawPoint, floor, sound, baby }) {
  const group = new THREE.Group(), n = baby ? 2 : 3, lead = 0.5, cycle = 3.4, one = fish(), m = new THREE.Vector3(), from = new THREE.Vector3(), drops = makeCrumbs(group, new THREE.SphereGeometry(0.012, 8, 6), '#a5e6ff');
  group.add(one); one.scale.setScalar(baby ? 1.5 : 1.25);
  let done = 0, down = 0;
  const phase = (t) => { const c = (t - lead) / cycle; return [Math.floor(c), c - Math.floor(c)]; }, SNAP = 0.36;
  return {
    group, dur: lead + n * cycle + 0.4, ahead: 1.9,
    begin() { done = down = 0; drops.clear(); },
    pose(t) {
      const [i, f] = phase(t), s = i % 2 ? -1 : 1;
      if (i >= n) return { neck: 0.05, lid: 0.6 };
      const wait = i < 0 ? smoothstep(0, 0.5, t) : f < SNAP ? 1 : i < n - 1 ? smoothstep(0.9, 1, f) : 0;
      const shake = f > SNAP + 0.03 && f < 0.52 ? Math.sin(f * 75) * 0.22 : 0, up = i < 0 ? 0 : smoothstep(0.52, 0.6, f) * smoothstep(0.9, 0.82, f); // crocodiles cannot chew
      const gulp = up * Math.max(0, Math.sin(f * 62));
      return { neck: 0.14 * wait + 0.42 * up, head: 0.2 * wait + 0.42 * up, look: s * 0.4 * wait * (i < 0 ? 0 : 1) * (f < SNAP ? 1 : 0.4) + shake, jaw: 0.55 * wait * (i >= 0 && f > SNAP - 0.02 && f < 0.9 ? 0 : 1) + (f > SNAP && f < 0.6 && i >= 0 ? 0.07 : 0) + gulp * 0.26, pitch: 0.05 * up, lid: up > 0.5 ? 0.35 : 1 };
    },
    after(t, dt) {
      const [i, f] = phase(t); jawPoint(m);
      one.visible = i >= 0 && i < n && f < 0.8;
      if (one.visible) {
        const fly = clamp(f / SNAP), s = i % 2 ? -1 : 1;
        if (fly < 1) { from.set(m.x + 2.1, Math.max(0.2, floor(2)), s * 1.4); one.position.lerpVectors(from, m, fly); one.position.y += 4 * fly * (1 - fly) * 0.95; one.rotation.set(0, Math.sin(t * 26) * 0.35, fly * 7); }
        else { one.position.copy(m); one.position.y += 0.015; one.rotation.set(0.25, 1.45, Math.sin(t * 24) * 0.12 * smoothstep(0.6, 0.45, f)); }
        one.scale.setScalar((baby ? 1.5 : 1.25) * (1 - 0.75 * smoothstep(0.64, 0.8, f)));
      }
      if (i >= done && f > SNAP && done < n) { done++; sound.crunch(); drops.burst(m, 10, 1); }
      if (i >= down && f > 0.7 && down < n) { down++; sound.gulp(); }
      drops.update(dt, floor(1.6));
    },
  };
}
