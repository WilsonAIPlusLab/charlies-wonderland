import { lighter } from '../lib/lighter.js';
import * as THREE from 'three';
import { clamp, mix, smoothstep, limb, meshSDF } from '../lib/sdf.js';

// The shared engine for the animals (four legs, or two for a bird: `biped`): it turns a species description into a skinned,
// furry, walking, eating, sleeping animal. Everything that makes the animals feel like one
// family (fur, eyes, light response, movement, timing) lives here.
// Animals face +X, stand on y = 0, and are life-size in metres.

const TAU = Math.PI * 2;
const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/* ---------- Skeleton ---------- */

function makeSkeleton(spec) {
  const { front, hind, legRadii: r, tail } = spec;
  const p3 = ([x, y]) => [x, y, 0];
  // name, parent, joint, end of the segment it moves, radius, softness of the blend
  const list = [...spec.spine,
    ['tail1', 'hips', p3(tail.points[1]), p3(tail.points[2]), 0.02],
    ['tail2', 'tail1', p3(tail.points[2]), p3(tail.points[3]), 0.02],
    ['tail3', 'tail2', p3(tail.points[3]), p3(tail.points[4]), 0.02]];
  for (const [side, sz] of [['L', -1], ['R', 1]]) {
    const m = (p) => [p[0], p[1], p[2] * sz];
    if (front) list.push(
      ['f1' + side, 'chest', m(front[0]), m(front[2]), r.front[0]],
      ['f2' + side, 'f1' + side, m(front[2]), m(front[3]), r.front[1]],
      ['f3' + side, 'f2' + side, m(front[3]), m(front[4]), r.front[2]],
    );
    list.push(
      ['h1' + side, 'hips', m(hind[0]), m(hind[1]), r.hind[0]],
      ['h2' + side, 'h1' + side, m(hind[1]), m(hind[2]), r.hind[1]],
      ['h3' + side, 'h2' + side, m(hind[2]), m(hind[3]), r.hind[2]],
      ['h4' + side, 'h3' + side, m(hind[3]), m(hind[4]), r.hind[3]],
    );
  }
  return { list, index: Object.fromEntries(list.map((b, i) => [b[0], i])) };
}

/* ---------- Geometry ---------- */

function buildGeometry(spec, sk) {
  const { body, mane, tail } = spec;
  const { positions, normals, index } = meshSDF(body, spec.bounds[0], spec.bounds[1], spec.detail);
  const phase = [], dark = [], pale = [], si = [], sw = [];
  const put = (p, d, l, skin) => { phase.push(p); dark.push(d); pale.push(l); si.push(...skin.idx); sw.push(...skin.w); };

  const parts = sk.list.map(([name, , a, b, r, soft = spec.soft]) => ({ a, b, r, soft, skip: r == null || name.startsWith('tail') }));
  const weightsAt = (x, y, z) => {
    const w = parts.map(({ skip, a, b, r, soft }, i) => {
      if (skip) return [0, i]; // attached separately
      return [(Math.max(limb(x, y, z, a, b, r, r), 0) / soft + 1) ** -4, i];
    }).sort((a, b) => b[0] - a[0]).slice(0, 4);
    const sum = w.reduce((t, a) => t + a[0], 0);
    return { idx: w.map((a) => a[1]), w: w.map((a) => a[0] / sum) };
  };

  const pattern = spec.pattern(positions), bodyEnd = positions.length;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    const c = pattern(x, y, z, normals[i + 1]);
    put(c.phase, c.dark, c.pale, weightsAt(x, y, z));
  }

  // A tuft of hair: a thin cone from base b along direction d.
  const tuft = (b, d, side, len, w, ph, darkBase, darkTip, skin) => {
    const n0 = positions.length / 3;
    const c = [d[1] * side[2] - d[2] * side[1], d[2] * side[0] - d[0] * side[2], d[0] * side[1] - d[1] * side[0]];
    for (const [t, r] of [[-0.15, 1], [0.5, 0.85], [1, 0.12]])
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU, ca = Math.cos(a), sa = Math.sin(a);
        for (let q = 0; q < 3; q++) positions.push(b[q] + d[q] * len * t + (side[q] * ca + c[q] * sa) * w * r);
        const nn = [0, 1, 2].map((q) => side[q] * ca + c[q] * sa + d[q] * 0.35);
        const l = Math.hypot(...nn);
        normals.push(nn[0] / l, nn[1] / l, nn[2] / l);
        put(ph, mix(darkBase, darkTip, clamp(t)), 0, skin);
      }
    for (let r = 0; r < 2; r++)
      for (let k = 0; k < 5; k++) {
        const a = n0 + r * 5 + k, b2 = n0 + r * 5 + ((k + 1) % 5);
        index.push(a, b2, a + 5, b2, b2 + 5, a + 5);
      }
  };

  // Mane: a stiff brush standing on the crest of the neck.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  if (mane) for (let i = 0; i < mane.count; i++) {
    const u = i / (mane.count - 1);
    const v = clamp(u / mane.crest), over = clamp((u - mane.crest) / (1 - mane.crest + 1e-6));
    const ang = mix(mane.angle[0], mane.angle[1], over);
    const d = [Math.cos(ang), Math.sin(ang), 0];
    const o = [mix(mane.from[0], mane.to[0], v) + over * 0.035, mix(mane.from[1], mane.to[1], v), 0];
    let r = 0;
    while (body(o[0] + d[0] * r, o[1] + d[1] * r, 0) < 0 && r < 1) r += 0.004;
    const base = [o[0] + d[0] * r, o[1] + d[1] * r, 0];
    const len = mane.length * smoothstep(-0.05, 0.3, u) * mix(1, 0.75, over);
    const skin = weightsAt(...base);
    const w = mane.width;
    for (const zz of [-1.57 * w, 0, 1.57 * w]) {
      const dd = [d[0] + rnd() * 0.14, d[1] + rnd() * 0.14, zz * (0.03 / w) + rnd() * 0.1];
      const l = Math.hypot(...dd);
      tuft([base[0], base[1], zz], dd.map((q) => q / l), [0, 0, 1], len * (1 + rnd() * 0.22), w,
        mane.phase(base[0], base[1]), 0, mane.darkTip, skin);
    }
  }

  // Tail: a tube ending in a dark brush.
  if (tail.radius) {
  const T = tail.points, end = T[T.length - 1];
  const curve = new THREE.CatmullRomCurve3(T.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const tube = new THREE.TubeGeometry(curve, 24, 1, 8, false);
  const tp = tube.attributes.position, tn = tube.attributes.normal, n0 = positions.length / 3;
  const { idx } = { idx: [sk.index.tail1, sk.index.tail2, sk.index.tail3, 0] };
  const tailSkin = (y) => {
    const g2 = (T[1][1] - T[3][1]) * 0.27, a = smoothstep(T[2][1] + g2, T[2][1] - g2, y), b = smoothstep(T[3][1] + g2, T[3][1] - g2, y);
    return { idx, w: [1 - a, a * (1 - b), a * b, 0] };
  };
  for (let i = 0; i < tp.count; i++) {
    const t = Math.floor(i / 9) / 24, c = curve.getPointAt(t), r = mix(tail.radius[0], tail.radius[1], t);
    positions.push(c.x + tn.getX(i) * r, c.y + tn.getY(i) * r, tn.getZ(i) * r);
    normals.push(tn.getX(i), tn.getY(i), tn.getZ(i));
    put(tail.phase(c.y), 0, 0, tailSkin(c.y));
  }
  for (const i of tube.index.array) index.push(n0 + i);
  for (let i = 0; i < (tail.brush ? 60 : 0); i++) {
    const d = new THREE.Vector3(rnd() * 0.24, -1, rnd() * 0.24).normalize().toArray();
    tuft([end[0], end[1] + 0.12 - 0.14 * (i / 60), 0], d, [1, 0, 0], tail.brush * (1 + rnd() * 0.4), 0.011 * spec.size, 0, 1, 1, tailSkin(-9));
  }
  }

  // Anything a species grows on top: loose hair, big ears, toenails, a lower jaw.
  spec.grow?.({
    tuft, weightsAt, rnd, body: { positions: positions.slice(0, bodyEnd), normals: normals.slice(0, bodyEnd) },
    attach(geo, bone, paint) {
      const p = geo.attributes.position, n = geo.attributes.normal, start = positions.length / 3;
      for (let i = 0; i < p.count; i++) {
        positions.push(p.getX(i), p.getY(i), p.getZ(i)); normals.push(n.getX(i), n.getY(i), n.getZ(i));
        const c = paint(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), i);
        put(c.phase ?? 0, c.dark ?? 0, c.pale ?? 0, typeof bone === 'function' ? bone(i) : { idx: [sk.index[bone], 0, 0, 0], w: [1, 0, 0, 0] });
      }
      for (const i of geo.index.array) index.push(start + i);
    },
  });

  const g = new THREE.BufferGeometry();
  g.setIndex(index);
  const f = (name, a, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
  f('position', positions, 3); f('normal', normals, 3);
  f('aPhase', phase, 1); f('aDark', dark, 1); f('aPale', pale, 1); f('skinWeight', sw, 4);
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  return g;
}

/* ---------- Coat ---------- */

// shell = 0 is the skin; 0..1 are fur layers floating above it, each keeping fewer strands.
const recipes = new Map();
function coatMaterial(spec, uniforms, shell = 0) {
  const { coat, size } = spec;
  const F = (n) => n.toFixed(4);
  const m = new THREE.MeshStandardMaterial({ roughness: shell ? 0.95 : 0.8 });
  // all layers share one program: fewer programs, quicker start
  const layer = { uShell: { value: shell } };
  if (shell) m.defines.FUR = 1;
  const recipe = JSON.stringify([coat, size]); // a baby with its parent's coat shares its program
  if (!recipes.has(recipe)) recipes.set(recipe, 'coat' + recipes.size);
  const key = recipes.get(recipe) + (shell ? 'fur' : '');
  m.customProgramCacheKey = () => key;
  const head = shell ? 'uniform float uShell;\n#define SHELL uShell\n#define FURRY true' : '#define SHELL 0.\n#define FURRY false';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, layer);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        ${head}
        uniform float uGulp, uBoom; attribute float aPhase, aDark, aPale; varying float vPhase, vDark, vPale; varying vec3 vRest;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPhase = aPhase; vDark = aDark; vPale = aPale; vRest = position;
        transformed += (normal + vec3(-.55, -.45, 0.) * SHELL) * SHELL * ${F(coat.furLength)} * (1. - .7 * aDark) * (${coat.thick ?? '1.'}) + normal * (${coat.swell ?? '0.'});`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        ${head}
        varying float vPhase, vDark, vPale; varying vec3 vRest;
        uniform float uMagic, uTime, uMud;
        float strand(vec3 p) { p = fract(floor(p) * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        vec3 rainbow(float h) { return pow(clamp(abs(fract(h + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.), vec3(1.6)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 cream, ink, hoof;
        float mark;
        ${coat.glsl}
        mark *= 1. - vPale;
        float fur = sin(vRest.x * 310. + sin(vRest.y * 90.) * 2.) * sin(vRest.y * 270. + vRest.z * 200.);
        cream *= 1. + fur * .035;
        ink *= 1. + fur * ${F(coat.inkGrain)};
        ink = mix(ink, rainbow((vRest.x * .55 + vRest.y * .4) / ${F(size)} - uTime * .18) * .85 + .02, uMagic);
        vec3 hair = mix(cream, ink, mark);
        if (FURRY) { if (strand(vRest * vec3(420., 300., 420.) / ${F(Math.sqrt(size))}) < SHELL * .82 + .12) discard; }
        hair *= .86 + SHELL * .22;
        diffuseColor.rgb = mix(hair, hoof, vDark);
        if (uMud > 0.) {
          vec3 q = vRest * ${F(9 / size)};
          float n = .5 + .25 * (sin(q.x * 1.3 + sin(q.y) * 1.6) + sin(q.y * 1.7 + q.z * 1.4 + sin(q.x * .8) * 1.3));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.15, .083, .04) * (.8 + .2 * fur) * (.8 + SHELL * .3), smoothstep(0., .16, uMud * 1.2 - n) * .93);
        }`);
  };
  return m;
}

const coatHasFur = (spec) => spec.coat.furLength > 0;

/* ---------- Face details ---------- */

function makeEar(side, E, headJoint) {
  const g = new THREE.SphereGeometry(1, 28, 20);
  const p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const u = (y + 1) / 2, w = 0.058 * mix(1.05, 0.72, u), front = z > 0.12;
    p.setXYZ(i, x * w, u * 0.235, front ? -z * 0.012 + Math.abs(x) * 0.03 : z * 0.036 + Math.abs(x) * 0.03);
    const tip = E.dark && (u > 0.86 || (!front && u > 0.42 && u < 0.6));
    col.push(...(tip ? E.dark : front ? E.inner : E.outer));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
  m.castShadow = true;
  m.rotation.order = 'YXZ';
  m.scale.set(...[E.scale].flat().length === 3 ? E.scale : [E.scale, E.scale, E.scale]);
  m.position.set(E.at[0] - headJoint[0], E.at[1] - headJoint[1], E.at[2] * side);
  m.rotation.set(0, Math.PI / 2 - side * 0.45, 0);
  m.userData.side = side;
  return m;
}

/* ---------- The animal ---------- */

export const SUN_ONLY = 2; // the layer of things that are only there to cast a shadow
const SHADE = new THREE.MeshBasicMaterial();
const shapes = new Map(); // babies reuse their parent's sculpture

// A shape as plain arrays, so that a worker can make it (see sculptor.js) and hand it over.
export function sculptShape(spec) {
  const g = buildGeometry(spec, makeSkeleton(spec));
  return { index: new Uint32Array(g.index.array), ...lighter(g.index.array, g.attributes.position.array), attributes: Object.fromEntries(Object.entries(g.attributes).map(([n, a]) => [n, [a.array, a.itemSize]])) };
}
export const shapeOf = (name) => shapes.get(name);
export function learnShape(name, { index, far, cell, attributes }) {
  const g = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1)), light = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(far, 1));
  for (const [n, [array, size]] of Object.entries(attributes)) { const a = new THREE.BufferAttribute(array, size); g.setAttribute(n, a); light.setAttribute(n, a); }
  g.userData = { light, cell };
  shapes.set(name, g);
}

// A baby: the same animal, smaller, with some bones resized and its own details.
export const babyOf = (spec, { baby, ...changes }) => ({ ...spec, id: spec.id + '-baby', shape: spec.id, baby, ...changes });

export function createQuadruped(spec, { sound, onHearts, herd = [], home = { x: 0, z: 0, r: 14.4 }, small = false, parent = null, viewer = null, pond = null, trees = [], toy = null, sculpt = null }) {
  if (sculpt) return sculpt(spec);
  const SIZE = spec.baby?.scale ?? spec.scale ?? 1, radius = spec.radius * SIZE;
  const { x: HX, z: HZ } = home, roam = home.r - 3, FENCE = home.r - 0.7; // the middle of its home, and how far it may go
  const sk = makeSkeleton(spec), { body, pose: P, face, gait: GAIT, legLength: LEG } = spec;
  const uniforms = { uMagic: { value: 0 }, uTime: { value: 0 }, uMud: { value: 0 }, uGulp: { value: -1 }, uBoom: { value: 0 } };
  const root = new THREE.Group(), v = new THREE.Vector3(), PACE = Math.sqrt(SIZE);
  root.rotation.order = 'YXZ';
  const bones = sk.list.map(([name]) => { const b = new THREE.Bone(); b.name = name; return b; });
  const B = Object.fromEntries(bones.map((b) => [b.name, b]));
  const THIGHS = ['f1L', 'f1R', 'h1L', 'h1R'].filter((n) => B[n]), FEET = ['f3L', 'f3R', 'h4L', 'h4R'].filter((n) => B[n]);
  sk.list.forEach(([, above, j], i) => {
    if (!above) return bones[i].position.set(...j);
    const pj = sk.list[sk.index[above]][2];
    bones[i].position.set(j[0] - pj[0], j[1] - pj[1], j[2] - pj[2]);
    B[above].add(bones[i]);
  });
  const shape = spec.shape ?? spec.id;
  if (!shapes.has(shape)) learnShape(shape, sculptShape(spec));
  const whole = shapes.get(shape), { light, cell } = whole.userData;
  const mesh = new THREE.SkinnedMesh(whole, coatMaterial(spec, uniforms));
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.add(B.hips);
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  // the light version casts the shadow; only the sun sees it
  const shade = new THREE.SkinnedMesh(light, SHADE);
  shade.castShadow = true; shade.frustumCulled = false; shade.layers.set(SUN_ONLY);
  shade.bind(mesh.skeleton, mesh.bindMatrix); mesh.add(shade);

  // Short fur: extra copies of the coat sharing the same skeleton.
  const furs = [];
  let lookedFrom = 1, looks = 0;
  const layers = coatHasFur(spec) ? (parent ? 3 : small ? 4 : 7) : 0;
  for (let i = 1; i <= layers; i++) {
    const fur = new THREE.SkinnedMesh(mesh.geometry, coatMaterial(spec, uniforms, i / layers));
    fur.receiveShadow = true;
    fur.frustumCulled = false;
    fur.bind(mesh.skeleton, mesh.bindMatrix);
    mesh.add(fur);
    furs.push(fur);
  }

  const J = sk.list[sk.index.head][2];
  const surfaceZ = (x, y) => {
    let a = 0, b = 0.7;
    for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (body(x, y, m) < 0) a = m; else b = m; }
    return a;
  };
  const ears = face.ears ? [makeEar(1, face.ears, J), makeEar(-1, face.ears, J)] : [];
  ears.forEach((e) => B.head.add(e));
  const eyes = [];
  const black = new THREE.MeshPhysicalMaterial({ color: '#160d0a', roughness: 0.12, clearcoat: 1 });
  const lashMat = new THREE.MeshStandardMaterial({ color: '#1a100c', roughness: 0.8 });
  const nostrilMat = new THREE.MeshStandardMaterial({ color: '#0b0707', roughness: 0.6 });
  const shine = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (const s of [1, -1]) {
    const [x, y] = face.eye, size = face.eye[2] * (spec.baby ? 1.2 : 1);
    const eye = new THREE.Group();
    eye.position.set(x - J[0], y - J[1], (surfaceZ(x, y) - 0.014 * size) * s);
    eye.rotation.set(0, (face.eyeTurn ?? 0) * s, face.eyeTilt);
    eye.scale.setScalar(size);
    eye.userData.size = size;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.042, 24, 18), black);
    ball.scale.set(1.12, 1, 0.8);
    const g1 = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), shine);
    g1.position.set(0.004, 0.02, 0.028 * s);
    const g2 = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 6), shine);
    g2.position.set(-0.012, -0.012, 0.031 * s);
    eye.add(ball, g1, g2);
    if (face.iris) {
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.034, 20, 16), new THREE.MeshPhysicalMaterial({ color: face.iris, roughness: 0.15, clearcoat: 1 }));
      iris.scale.z = 0.5; iris.position.z = 0.021 * s;
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.021, 16, 12), black);
      pupil.scale.set(face.slit ?? 1, face.slit ? 1.35 : 1, 0.4); pupil.position.z = 0.0335 * s;
      g1.position.set(0.007, 0.013, 0.038 * s); g2.position.set(-0.01, -0.01, 0.0385 * s);
      eye.add(iris, pupil);
    }
    if (face.lashes) for (let i = 0; i < 7; i++) {
      const a = mix(0.35, 2.6, i / 6), l = new THREE.Mesh(new THREE.ConeGeometry(0.0042, 0.04, 5).translate(0, 0.02, 0), lashMat);
      l.position.set(Math.cos(a) * 0.044, Math.sin(a) * 0.038, 0.016 * s);
      l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.7, 0.9 * s).normalize());
      eye.add(l);
    }
    B.head.add(eye);
    eyes.push(eye);
    if (!face.nostril) continue;
    const [nx, ny, ns] = face.nostril;
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), nostrilMat);
    nostril.scale.set(ns, 0.65 * ns, 0.5 * ns);
    nostril.rotation.z = -0.9;
    nostril.position.set(nx - J[0], ny - J[1], (surfaceZ(nx, ny) - 0.002) * s);
    B.head.add(nostril);
  }
  const extra = spec.extras?.(B.head, J, { B, root, sound, baby: !!spec.baby, joint: (n) => sk.list[sk.index[n]][2] });

  const mouth = new THREE.Vector3(face.mouth[0] - J[0], face.mouth[1] - J[1], 0);
  let tongue = null;
  if (face.tongue) {
    const c = new THREE.CatmullRomCurve3([[-0.08, 0.03], [0.03, 0], [0.13, -0.035], [0.21, -0.01], [0.24, 0.05]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    tongue = new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.023, 10).scale(1, 1, 1.4), new THREE.MeshStandardMaterial({ color: face.tongue, roughness: 0.4 }));
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10).scale(1, 1, 1.4).translate(0.24, 0.05, 0), tongue.material);
    tongue.add(tip);
    tongue.position.copy(mouth);
    B.head.add(tongue);
  }

  // tell three.js how big it is; otherwise it moves every point by hand to find out
  const bulk = new THREE.Sphere(new THREE.Vector3(...spec.hit.at), Math.hypot(...spec.hit.size));
  for (const m of [mesh, shade, ...furs]) m.boundingSphere = bulk;

  // Baby proportions, set after binding so the skin stretches with the bones.
  for (const [n, s] of Object.entries(spec.baby?.bones ?? {})) B[n].scale.setScalar(s);
  root.scale.setScalar(SIZE);

  // Easy-to-hit shape for small fingers.
  const hit = new THREE.Mesh(new THREE.BoxGeometry(...spec.hit.size), new THREE.MeshBasicMaterial());
  hit.position.set(...spec.hit.at);
  hit.visible = false;
  root.add(hit);

  /* ----- behaviour ----- */
  const S = {
    mode: 'idle', t: 0, dur: 3, speed: 0, heading: -0.35, phase: 0, target: new THREE.Vector3(), night: false, magic: false,
    neck: 0, head: 0, look: 0, jaw: 0, pitch: 0, hop: 0, lean: 0, lid: 1, blink: 2, clop: 0, face: 0, ready: false, trunk: null, run: 0, tongue: 0, lie: 0,
    dip: 0, bow: 0, up: 0, dig: 0, play: false, drink: false, beat: 0, wet: 0, drip: 1, last: '', fold: 0, eat: null, hold: 0,
  };
  root.rotation.y = S.heading;
  const set = (mode, dur) => { S.mode = mode; S.t = 0; S.dur = dur; S.ready = false; meal.group.visible = false; if (mode !== 'graze') S.drink = false; if (mode !== 'walk' && mode !== 'treat' && mode !== 'toy') S.eat = null; if (mode !== 'toy') S.flaunt = false; };
  const wanderTo = (x, z) => {
    const r = Math.hypot(x - HX, z - HZ), k = r > roam ? roam / r : 1;
    S.target.set(HX + (x - HX) * k, 0, HZ + (z - HZ) * k); S.play = false; S.bask = false; S.eat = null;
    if (dry && pond.dist(S.target.x, S.target.z) < BANK + 0.2) { const [sx, sz] = pond.shore(x, z, BANK + 0.2); S.target.set(sx, 0, sz); }
    set('walk', 16);
  };
  /* ----- the waterhole: some love it, the others stay on the bank ----- */
  const dry = pond && !spec.water, BANK = parent ? 0.3 : 0.4 + radius * 0.35;
  const depthAt = (x, z) => (pond ? pond.level - pond.bed(x, z) : 0);
  const wet = () => !dry && depthAt(root.position.x, root.position.z) > 0.35;
  const frolic = () => { S.beat = 0; set('splash', 3.4); };
  // how close another animal may come, centre to centre
  let lost = 0;
  // Grown-ups only mind each other; little ones make way for everybody.
  const friends = () => herd.filter((o) => o !== api && o !== parent && (parent || !o.parent));
  const others = () => friends().concat(S.eat?.toy ? trees.filter((o) => o !== S.eat.tree) : trees); // tree trunks are in the way too
  const room = (o) => (radius + o.radius) * (lost > 1.5 ? 0.45 : 1); // a lost baby may squeeze past legs
  const free = (x, z) => others().every((o) => Math.min(Math.hypot(o.root.position.x - x, o.root.position.z - z),
    o.state.mode === 'walk' ? Math.hypot(o.state.target.x - x, o.state.target.z - z) : 99) > room(o) + 0.6);
  const patch = home[spec.patch]; // some keep mostly to their own corner
  const next = () => {
    if (S.night) return set('sleep', Infinity);
    const r = Math.random();
    if (S.mode === 'walk' && S.eat) {
      if (Math.hypot(S.eat.x - root.position.x, S.eat.z - root.position.z) < 1) { S.face = S.eat.face; S.loved = false; S.hold = 0; return S.eat.toy ? set('toy', game.dur) : set('treat', meal.dur); }
      S.eat = null;
    }
    if (S.mode === 'walk' && S.play) {
      S.play = false;
      if (wet()) return frolic();
      set('graze', 7); S.drink = true;
      return;
    }
    if (S.mode === 'walk' && S.bask) { S.bask = false; return set('bask', 14 + Math.random() * 12); }
    if (S.mode !== 'idle') return set('idle', 2.5 + Math.random() * 3);
    if (wet() && r < 0.35) return frolic();
    // lions love a warm rock (crocodiles a beach, meerkats a lookout); the little one joins in
    if (spec.basks && parent && parent.state.mode === 'bask' && r < 0.5) return set('bask', 7 + Math.random() * 5);
    if (spec.basks && !parent && r < 0.6) { const s = home[spec.basks], w = s.flat * 0.35; wanderTo(s.x + (Math.random() - 0.5) * 2 * w, s.z + (Math.random() - 0.4) * 1.6 * w); S.bask = true; return; }
    if (game && !parent && Math.random() < 0.09) return goPlay(); // now and then, all by itself
    if (parent) return r < 0.3 ? set('hop', 1.3) : set('graze', 4 + Math.random() * 2); // little ones bounce about
    if (browses && r < 0.4) return goEat();
    if (r < 0.45 && (!wet() || spec.water.dance)) return set('graze', 5 + Math.random() * 3);
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * TAU, swim = !dry && Math.random() < (spec.water.shallows ? 0.85 : 0.6), d = swim ? (spec.water.shallows ? pond.r - 0.2 - Math.random() * 1.5 : Math.random() * pond.r * 0.55) : patch ? patch.near * Math.sqrt(Math.random()) : 1 + Math.random() * Math.min(8, roam - 1);
      const c = swim ? pond : patch ?? home, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
      if (dry && pond.dist(x, z) < BANK + 0.3) continue;
      if (free(x, z)) return wanderTo(x, z);
    }
    set('graze', 5);
  };

  /* ----- food: see meals.js ----- */
  const point = (bone, off, out) => root.worldToLocal(B[bone].localToWorld(out.copy(off))).setY(out.y + mesh.position.y);
  const offset = (bone, x, y) => new THREE.Vector3(x - sk.list[sk.index[bone]][2][0], y - sk.list[sk.index[bone]][2][1], 0);
  const trunkTip = B.trunk6 && offset('trunk6', 2.21, 0.3), jawMid = offset('jaw', ...(spec.bite ?? [B.trunk6 ? 1.5 : 1.86, 1.08]));
  // Where the mouth (or trunk tip) would be in a given pose.
  function probe({ neck = 0, head = 0, look = 0, pitch = 0, lie = false, bow = false, trunk }, out, atTip = false) {
    const kept = bones.map((b) => b.rotation.clone()), y = mesh.position.y;
    bones.forEach((b) => b.rotation.set(0, 0, 0));
    P.neckShare.forEach(([bend, yaw], i) => B['neck' + (i + 1)].rotation.set(0, look * yaw, neck * bend));
    B.head.rotation.set(0, look * 0.4, head); B.hips.rotation.z = pitch;
    for (const n of THIGHS) B[n].rotation.z = -pitch;
    if (bow) for (const s of 'LR') for (const n of ['f1', 'f2', 'f3']) B[n + s].rotation.z = P.bow[n] - (n === 'f1' ? pitch : 0);
    trunk?.forEach((a, i) => (B['trunk' + (i + 1)].rotation.z = a));
    mesh.position.y = 0; root.updateMatrixWorld(true);
    let low = lie ? spec.belly[1] : 9;
    if (!lie) for (const n of FEET) low = Math.min(low, point(n, new THREE.Vector3(...spec.hoof, 0), v).y);
    point(atTip ? 'trunk6' : 'head', atTip ? trunkTip : mouth, out); out.y -= low;
    bones.forEach((b, i) => b.rotation.copy(kept[i])); mesh.position.y = y; root.updateMatrixWorld(true);
    return out;
  }
  // The neck pose that brings the mouth to height y (in the world), and how far ahead it ends up.
  function aim(y, look = 0) {
    const q = { neck: 0.34, head: 0.12, look }, at = new THREE.Vector3();
    if (spec.biped) { q.neck = q.head = 0; while (probe(q, at).y * SIZE > y && q.neck < 1) q.neck += 0.01; } // birds bend their necks down from upright
    else do q.neck -= 0.015; while (probe(q, at).y * SIZE > y && q.neck > -0.8);
    return { ...q, x: at.x * SIZE };
  }
  // Tree eaters walk to the handiest leafy branch at their own height.
  const browses = spec.browses && trees.length;
  function goEat() {
    const p = root.position;
    let best = null, least = Infinity;
    for (const tree of trees) if (tree.spots) for (const s of tree.spots[parent ? 'low' : 'high']) {
      const away = s.r + (s.reach ??= aim(s.y).x) + 0.1, x = tree.root.position.x + Math.cos(s.a) * away, z = tree.root.position.z + Math.sin(s.a) * away;
      if (Math.hypot(x - HX, z - HZ) > FENCE - 0.1 - radius * 0.5 || (dry && pond.dist(x, z) < BANK + 0.1)) continue;
      let cost = Math.hypot(x - p.x, z - p.z) + (parent?.state.eat && parent.state.eat.tree !== tree ? 5 : 0);
      for (const o of herd) if (o !== api) { const q = o.state.eat ?? o.root.position; cost += 14 * smoothstep(radius + o.radius + 0.2, (radius + o.radius) * 0.6, Math.hypot(q.x - x, q.z - z)); }
      if (viewer) cost += 3 * smoothstep(0, 0.9, (Math.cos(s.a) * (viewer.x - x) + Math.sin(s.a) * (viewer.z - z)) / Math.hypot(viewer.x - x, viewer.z - z)); // show faces
      if (cost < least) { least = cost; best = { tree, x, z, y: s.y, face: Math.atan2(Math.sin(s.a), -Math.cos(s.a)) }; }
    }
    S.play = false; S.eat = best; S.target.set(best.x, 0, best.z);
    set('walk', 24);
  }
  const meal = spec.meal({
    aim, root, probe, sound, S, uniforms, baby: !!parent, graze: P.graze, bow: P.bow,
    // Lower the neck until the mouth is at height y.
    solve(y, out, extra = {}) {
      const q = { neck: 0, head: 0, pitch: 0, ...extra };
      while (probe(q, out).y > y && q.neck > -1.3) { q.neck -= 0.02; q.head = q.neck * 0.3; if (!q.lie && !q.bow) q.pitch = Math.max(-0.12, q.neck * 0.25); }
      return q;
    },
    mouth: (out) => point('head', mouth, out), tip: (out) => point('trunk6', trunkTip, out), jawPoint: (out) => point('jaw', jawMid, out),
    // Height of the ground, or of the water, x metres ahead.
    floor(x) {
      if (!pond) return 0;
      const gx = root.position.x + Math.cos(S.heading) * x * SIZE, gz = root.position.z - Math.sin(S.heading) * x * SIZE, bed = pond.bed(gx, gz);
      return ((pond.dist(gx, gz) < 0 ? Math.max(bed, pond.level) : bed) - root.position.y) / SIZE;
    },
  });
  meal.group.visible = false;
  meal.group.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  root.add(meal.group);
  // Turn to where there is room for the food: not in the water, the fence or a friend.
  function chooseFace() {
    let best = S.heading, least = Infinity;
    for (const off of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6]) {
      const h = S.heading + off, d = meal.ahead * SIZE, x = root.position.x + Math.cos(h) * d, z = root.position.z - Math.sin(h) * d;
      let cost = Math.abs(off) * 0.35 + (Math.hypot(x - HX, z - HZ) > FENCE - 0.5 ? 5 : 0) + (dry && pond.dist(x, z) < 0.45 ? 4 : 0);
      if (viewer && Math.cos(h) * (viewer.x - x) - Math.sin(h) * (viewer.z - z) < -0.75 * Math.hypot(viewer.x - x, viewer.z - z)) cost += 0.8; // show faces, not bottoms
      for (const o of herd.concat(trees)) if (o !== api) cost += 3 * smoothstep(o.radius + 0.5, o.radius * 0.5, Math.hypot(o.root.position.x - x, o.root.position.z - z));
      if (cost < least) { least = cost; best = h; }
    }
    return best;
  }

  /* ----- playtime: see toys.js ----- */
  const aimed = new Map();
  const game = toy?.game({
    S, root, SIZE, radius, home, herd, viewer, swims: !dry, baby: !!parent, width: spec.width * SIZE, reach: (spec.hit.at[0] + spec.hit.size[0] / 2) * SIZE, api: () => api,
    aim(y) { if (!aimed.has(y)) aimed.set(y, aim(y)); return aimed.get(y); },
  });
  function goPlay() {
    const s = game.spot();
    S.play = S.bask = S.recline = false; S.eat = { ...s, toy: true, tree: game.toy };
    S.target.set(s.x, 0, s.z); set('walk', 24);
  }

  const speak = () => sound[spec.voice](parent ? 1.75 : 1);

  /* ----- staying close to a parent ----- */
  let side = 1, stuck = 0, stay = 0;
  const stray = { x: 0, z: 1.3, wait: 0 }; // little ones like to explore a few steps away
  const slot = new THREE.Vector3();
  // Beside the parent when calm, tucked in behind when it runs.
  function findSlot() {
    const run = parent.state.run, h = parent.state.heading, q = parent.root.position;
    // keep to the side people can see
    const facing = viewer ? (viewer.x - q.x) * Math.sin(h) + (viewer.z - q.z) * Math.cos(h) : side;
    if (stay <= 0 && facing * side < -1 && run < 0.3 && !S.night) { side = -side; stay = 4; }
    const far = (S.night ? 0.3 : 1) * clamp(parent.radius, 0.75, 1.5);
    const x = mix(-0.25 * parent.radius + stray.x * far, -(parent.radius + radius + 0.8), run);
    const z = side * mix(spec.width * (1 + SIZE) + radius * 0.75 + 0.1 + stray.z * far, 0.4, run);
    slot.set(x * Math.cos(h) + z * Math.sin(h), 0, -x * Math.sin(h) + z * Math.cos(h)).add(parent.root.position).setY(0);
    slot.x -= HX; slot.z -= HZ; slot.clampLength(0, roam + 1); slot.x += HX; slot.z += HZ;
    if (dry && pond.dist(slot.x, slot.z) < BANK + 0.1) {
      // no room between the parent and the water: use the other side
      if (stay <= 0) { side = -side; stay = 4; }
      const [sx, sz] = pond.shore(slot.x, slot.z, BANK + 0.1); slot.set(sx, 0, sz);
    }
    return Math.hypot(slot.x - root.position.x, slot.z - root.position.z);
  }
  function mindParent() {
    const d = findSlot(), moving = parent.state.speed > 0.3;
    const busy = ['treat', 'toy', 'hello', 'hop', 'splash'].includes(S.mode);
    if (S.eat) return 0; // busy at a tree of its own
    // join in when a parent starts splashing
    if (parent.state.mode !== S.last) { S.last = parent.state.mode; if (S.last === 'treat' && browses && parent.state.eat && !S.night) { goEat(); return 0; } if (S.last === 'toy' && game && !S.night) { goPlay(); return 0; } if (S.last === 'splash' && wet() && d < 2) { frolic(); S.t = -0.5; return d; } }
    if (S.mode === 'follow') {
      if (d < 0.35 && !moving) S.night ? set('sleep', Infinity) : set('idle', 1 + Math.random() * 3);
    } else if (d > (busy ? (parent.state.run > 0.3 ? 1.2 : S.mode === 'treat' ? 9 : 3.5) : moving ? 0.6 : 1.1)) set('follow', Infinity);
    return d;
  }

  const api = {
    root, hit, state: S, radius, parent,
    walkTo: (p) => wanderTo(p.x, p.z),
    // Sent to the water: swimmers wade in and splash, the others drink at the edge.
    play: (x, z) => {
      if (dry) [x, z] = pond.shore(x, z, BANK + 0.2);
      wanderTo(x, z); S.play = true;
    },
    loves: !dry,
    gallop: () => set('run', 8),
    hello: () => { set('hello', 2.4); speak(); },
    fun: () => { if (game) goPlay(); },
    feed: () => {
      if (browses) return goEat();
      if (spec.digsAt && pond && pond.bed(root.position.x, root.position.z) > 0.06) { // nothing to dig on a rock: down to the sand first
        const s = home[spec.digsAt];
        S.play = S.bask = false; S.eat = { x: s.x + (parent ? 0.35 : 0), z: s.z + (parent ? 0.75 : 0), face: 0 };
        S.target.set(S.eat.x, 0, S.eat.z); return set('walk', 24);
      }
      set('treat', meal.dur); S.face = chooseFace(); S.trunk = null; S.loved = false; },
    hop: () => {
      if (wet() && (S.dunk = !S.dunk || !spec.water.dip)) frolic(); else set('hop', spec.tapTime ?? 1.3);
      speak(); onHearts(api.headPosition()); },
    // for the keeper: look at the visitor, shake the head, stand still, get muddy
    glance: (s = 2) => { S.glance = s; },
    refuse: () => { S.no = 1.4; },
    still: (on) => { S.still = on; if (S.mode !== 'idle') set('idle', 2); },
    get mud() { return uniforms.uMud.value; }, set mud(v) { uniforms.uMud.value = v; },
    magic: (on) => { S.magic = on; },
    // Dress for a close look, on a layer of its own; returns a way back.
    rehearse(layer) {
      const was = mesh.geometry, all = [mesh, ...furs].map((m) => [m, m.visible]);
      for (const [m] of all) { m.geometry = whole; m.visible = true; m.layers.enable(layer); }
      return () => all.forEach(([m, v]) => { m.geometry = was; m.visible = v; m.layers.disable(layer); });
    },
    // Fur is only drawn as thick as the eye can see from this far away.
    // `dots`: how many dots of the picture one metre fills from one metre away.
    detail: (distance, max, dots) => {
      const g = (cell * SIZE * dots) / distance < 2 ? light : whole;
      if (mesh.geometry !== g) for (const m of [mesh, ...furs]) m.geometry = g;
      // eyes, claws and the like, smaller than a dot, are left out
      if (Math.abs(distance / lookedFrom - 1) > 0.1 || ++looks > 60) {
        lookedFrom = distance; looks = 0;
        root.traverse((o) => {
          if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh) return;
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          if ((o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() * dots) / distance < 0.9) o.layers.disable(0); else o.layers.enable(0);
        });
      }
      const n = distance > 40 ? 0 : Math.min(max, distance < 5.5 * Math.sqrt(spec.size * SIZE) ? layers : distance < 9 * Math.sqrt(spec.size * SIZE) ? 3 : 2, layers);
      furs.forEach((f, i) => (f.visible = Math.floor(((i + 1) * n) / layers) > Math.floor((i * n) / layers)));
    },
    night: (on) => { S.night = on; set(on ? 'sleep' : 'idle', on ? Infinity : 2); },
    // Stand still at a starting spot.
    enter: (x, z, heading) => {
      if (parent) { S.heading = parent.state.heading; findSlot(); root.position.copy(slot); return set('idle', 2); }
      root.position.set(x, 0, z); S.heading = heading; S.speed = 0; set(spec.basks ? 'bask' : 'idle', (spec.basks ? 12 : 3) + Math.random() * 2);
    },
    headPosition: () => B.head.localToWorld(new THREE.Vector3(0.15, 0.3, 0)),
    update,
  };

  const swingOf = (p, g) => {
    p = ((p % 1) + 1) % 1;
    if (p < g.duty) return [g.A * (1 - (2 * p) / g.duty), 0];
    const s = (p - g.duty) / (1 - g.duty);
    return [-g.A * Math.cos(Math.PI * s), Math.sin(Math.PI * s) * g.flex];
  };

  function update(dt, time) {
    S.t += dt;
    if (S.still && S.mode === 'idle') S.t = Math.min(S.t, 0.4);
    uniforms.uTime.value = time;
    uniforms.uMagic.value = damp(uniforms.uMagic.value, S.magic ? 1 : 0, 3, dt);

    /* where to go */
    let want = 0, turn = 0, q = null; // q: what its game asks of it now
    const p = root.position;
    const away = parent ? mindParent() : 0;
    if (S.mode === 'follow') {
      // keep pace, hurry when left behind, and aim a little ahead
      const ps = parent.state, lead = ps.speed * 0.6;
      S.target.set(slot.x + Math.cos(ps.heading) * lead, 0, slot.z - Math.sin(ps.heading) * lead);
      // place is on the parent's other side? walk round behind, not into its flank
      const c = Math.cos(ps.heading), s = Math.sin(ps.heading), q = parent.root.position;
      const along = (p.x - q.x) * c - (p.z - q.z) * s, beside = (p.x - q.x) * s + (p.z - q.z) * c;
      const back = parent.radius + radius * 0.6 + 0.25;
      if (ps.run < 0.3 && beside * side < 0.15 && Math.abs(along) < back + 0.6) {
        const x = -back - 0.3, z = along > -back + 0.1 ? beside * 1.1 : side * 0.8;
        S.target.set(q.x + x * c + z * s, 0, q.z - x * s + z * c);
      }
      // how far behind its place it is: negative once it gets ahead, so it eases off
      const behind = (slot.x - p.x) * Math.cos(ps.heading) - (slot.z - p.z) * Math.sin(ps.heading);
      const catchUp = mix(away, away > 2.5 ? away : behind, ps.run);
      want = clamp(ps.speed + catchUp * 1.5, 0, mix(3, 9.5, ps.run)) * (ps.speed < 0.3 ? smoothstep(0.1, 0.8, away) : 1);
    }
    if (S.mode === 'run') {
      const a = Math.atan2(p.z - HZ, p.x - HX) + 0.55;
      S.target.set(HX + Math.cos(a) * spec.lap, 0, HZ + Math.sin(a) * spec.lap);
      want = GAIT.run.speed * smoothstep(0, 0.8, S.t) * smoothstep(S.dur, S.dur - 1.2, S.t);
    } else if (S.mode === 'walk') {
      const d = Math.hypot(S.target.x - p.x, S.target.z - p.z);
      want = GAIT.walk.speed * (S.eat ? (S.eat.toy ? 2.6 : 2) : 1) * smoothstep(0.1, 0.9, d);
      const blocked = others().some((o) => Math.hypot(o.root.position.x - S.target.x, o.root.position.z - S.target.z) < room(o) && o.root.position.distanceTo(p) < room(o) + 0.5);
      if (d < (S.eat ? 0.7 : 0.3) || (blocked && !S.eat && !(S.play && S.t < 5))) next();
    }
    if (S.drink) {
      // turn to face the water
      const e = angDiff(S.heading, Math.atan2(-(pond.z - p.z), pond.x - p.x));
      turn = clamp(e * 2, -0.9, 0.9);
    }
    if ((S.mode === 'treat' || S.mode === 'toy') && !S.ready) {
      // stop, turn to the food, then begin
      const e = angDiff(S.heading, S.face);
      S.t = 0; turn = clamp(e * 3, -1.3, 1.3); S.hold += dt;
      let near = true;
      if (S.eat) {
        // shuffle the last bit, so the leaves are right at its lips
        const gap = Math.hypot(S.eat.x - p.x, S.eat.z - p.z), k = Math.min(1 - Math.exp(-3 * dt), (0.6 * dt) / (gap || 1));
        p.x = mix(p.x, S.eat.x, k); p.z = mix(p.z, S.eat.z, k);
        near = Math.hypot(S.eat.x - p.x, S.eat.z - p.z) < 0.06 || S.hold > 4;
        if (S.eat.toy && S.hold > 4 && gap > 0.5) return next(); // someone is standing in its place: play later
      }
      if (near && Math.abs(e) < 0.05 && S.speed < 0.12) { S.ready = true; if (S.mode === 'toy') game.begin(); else { meal.begin(); meal.group.visible = true; } }
    }
    if (S.mode === 'toy' && S.ready) {
      q = game.step(S.t, dt);
      if (q.done) { S.t = Math.max(S.t, S.dur - 1.3); if (q.glance) S.glance = Math.max(S.glance ?? 0, 0.3); }
      if (!S.loved && S.t > S.dur - 1.2) { S.loved = true; onHearts(api.headPosition()); }
      if (q.to) { S.target.set(q.to.x, 0, q.to.z); want = q.speed * smoothstep(0.05, 0.6, Math.hypot(q.to.x - p.x, q.to.z - p.z)); }
      else if (q.face != null) turn = clamp(angDiff(S.heading, q.face) * 3, -1.5, 1.5);
      if (q.push) { p.x += Math.cos(S.heading) * q.push * dt; p.z -= Math.sin(S.heading) * q.push * dt; }
      S.flaunt = !!q.flaunt;
    }
    if (want > 0) {
      let gx = S.target.x - p.x, gz = S.target.z - p.z;
      const gl = Math.hypot(gx, gz) || 1;
      gx /= gl; gz /= gl;
      for (const o of others()) {
        // curve round anyone in the way
        const ox = p.x - o.root.position.x, oz = p.z - o.root.position.z, d = Math.hypot(ox, oz) || 1;
        if (S.eat && o === S.eat.tree && gl < 2.5) continue; // that is where it wants to be
        const w = smoothstep(room(o) + (o.tree ? 0.9 : 1.8), room(o), d);
        if (gx * ox + gz * oz > 0 || !w) continue;
        const side = gx * -oz + gz * ox >= 0 ? 1 : -1;
        gx += ((-oz / d) * side + (ox / d) * 0.7) * w * 1.6; gz += ((ox / d) * side + (oz / d) * 0.7) * w * 1.6;
      }
      if (dry) {
        // walk round the water, not through it
        const ox = p.x - pond.x, oz = p.z - pond.z, d = Math.hypot(ox, oz) || 1, w = smoothstep(1.7, 0, pond.dist(p.x, p.z) - BANK);
        const reached = S.mode === 'walk' && gl < 1.2;
        if (gx * ox + gz * oz < 0 && w && !reached) {
          const s = gx * -oz + gz * ox >= 0 ? 1 : -1;
          gx += ((-oz / d) * s + (ox / d) * 0.8) * w * 1.7; gz += ((ox / d) * s + (oz / d) * 0.8) * w * 1.7;
        }
      }
      const goal = Math.atan2(-gz, gx);
      const e = angDiff(S.heading, goal);
      turn = clamp(e * 2.5, -1, 1) * (parent ? 3 : S.mode === 'run' || S.eat ? 1.7 : 1.1);
      if (q?.straight) turn = 0; else if (S.mode !== 'run') want *= mix(1, parent ? 0.12 : S.eat ? 0.2 : 0.45, smoothstep(0.5, 1.6, Math.abs(e)));
    }
    S.speed = damp(S.speed, want, 4, dt);
    S.heading += turn * dt;
    p.x += Math.cos(S.heading) * S.speed * dt;
    p.z -= Math.sin(S.heading) * S.speed * dt;
    if (parent) {
      // never inside the parent: treat it as a long body, not a circle
      const h = parent.state.heading, q = parent.root.position, dx = Math.cos(h), dz = -Math.sin(h);
      const along = clamp((p.x - q.x) * dx + (p.z - q.z) * dz, -parent.radius, parent.radius);
      const ox = p.x - q.x - dx * along, oz = p.z - q.z - dz * along, d = Math.hypot(ox, oz) || 0.01;
      const gap = spec.width * (1 + SIZE) + radius * 0.45 - d;
      if (gap > 0) { const k = Math.min(gap, (3 + S.speed + parent.state.speed) * dt); p.x += (ox / d) * k; p.z += (oz / d) * k; }
      // blocked by someone for a while? try the other side
      stuck = S.mode === 'follow' && others().some((o) => o.root.position.distanceTo(p) < room(o) + 0.05) ? stuck + dt : 0;
      lost = away > 3.5 ? Math.min(3, lost + dt) : Math.max(0, lost - dt);
      stay -= dt;
      if ((stray.wait -= dt) < 0 && ['idle', 'graze'].includes(S.mode)) { stray.wait = 7 + Math.random() * 8; stray.x = (Math.random() - 0.5) * 2.4; stray.z = 1.1 + Math.random() * 0.9; }
      if (stuck > 1.2) { side = -side; stuck = 0; stay = 8; }
    }
    if (S.speed > 0.05 || parent) for (const o of others()) {
      const ox = p.x - o.root.position.x, oz = p.z - o.root.position.z, d = Math.hypot(ox, oz) || 0.01, gap = room(o) - d;
      if (gap > 0) { const k = Math.min(gap, (parent ? 4 + S.speed : 2.5) * dt); p.x += (ox / d) * k; p.z += (oz / d) * k; }
    }
    if (dry && pond.dist(p.x, p.z) < BANK) {
      const [sx, sz] = pond.shore(p.x, p.z, BANK), k = 1 - Math.exp(-10 * dt);
      p.x = mix(p.x, sx, k); p.z = mix(p.z, sz, k);
    }
    // always inside the fence
    const r = Math.hypot(p.x - HX, p.z - HZ), edge = FENCE - radius * 0.5;
    if (r > edge) { p.x = HX + ((p.x - HX) * edge) / r; p.z = HZ + ((p.z - HZ) * edge) / r; }
    root.rotation.y = S.heading;
    if (pond) {
      // stand on the sloping bank or the bottom; little ones float
      const c = Math.cos(S.heading) * radius * 0.45, s = Math.sin(S.heading) * radius * 0.45, floor = spec.water?.floats ? pond.level - spec.water.floats : -9;
      const a = Math.max(floor, pond.bed(p.x + c, p.z - s)), b = Math.max(floor, pond.bed(p.x - c, p.z + s));
      p.y = (a + b) / 2;
      root.rotation.z = Math.atan2(a - b, radius * 0.9);
      S.wet = depthAt(p.x, p.z);
      if (S.wet > 0.05 && (S.drip -= dt * (0.4 + S.speed * 1.6)) < 0) {
        S.drip = 1;
        if (S.speed > 0.3) { pond.splash(p.x + c, p.z - s, Math.min(0.5, 0.1 + S.speed * 0.1) * PACE * Math.min(1, radius * 1.4)); if (!parent) sound.wade(); } else pond.ring(p.x, p.z, 0.3);
      }
      if (S.drink && S.t > 1.6 && (S.drip -= dt) < 0) { S.drip = 0.9; B.jaw.getWorldPosition(v); pond.ring(v.x + (pond.x - v.x) * 0.12, v.z + (pond.z - v.z) * 0.12, 0.5); }
    }

    /* legs */
    S.run = damp(S.run, smoothstep(1.8 * PACE, 3.4 * PACE, S.speed), 8, dt);
    const wk = GAIT.walk, rn = GAIT.run, g = S.run > 0.5 ? rn : wk;
    S.phase += (S.speed * g.duty * dt) / (2 * g.A * LEG * SIZE);
    const shuffle = S.drink || ((S.mode === 'treat' || S.mode === 'toy') && !S.ready) || (q && !q.to && q.face != null);
    if (shuffle) S.phase += Math.abs(turn) * dt * 0.5;
    const amt = Math.max(smoothstep(0, 0.45, S.speed), shuffle ? Math.min(0.5, Math.abs(turn)) : 0);
    const k = 12 + S.speed * 6;
    S.lie = damp(S.lie, (S.mode === 'sleep' || (S.mode === 'bask' && !P.sentry && S.t < S.dur - 1) || (S.ready && S.recline && S.mode === 'treat') || q?.lie || (S.mode === 'hop' && P.kneel && S.t < S.dur - 0.7)) && P.lie && S.speed < 0.2 ? 1 : 0, S.ready ? 4 : 2.6, dt);
    // a bird rests on one leg, with the other folded up
    if (spec.oneLeg) S.fold = damp(S.fold, S.mode === 'sleep' || (S.mode === 'idle' && S.t > 0.5 && S.t < S.dur - 0.5) ? smoothstep(0.15, 0.03, S.speed) : 0, 4, dt);
    const stir = spec.biped && ((S.mode === 'treat' && S.ready) || S.mode === 'splash' || q?.march) ? 1 : 0; // treading water stirs up the food
    if (stir) S.phase += dt * (S.mode === 'splash' || q?.march ? 1.9 : 0.8);
    // on its front knees, standing up on its hind legs, or digging
    const eats = S.ready && S.mode === 'treat' ? S.act : null, calm = smoothstep(0.35, 0.1, S.speed);
    S.bow = damp(S.bow, P.bow && ((S.mode === 'graze' && !S.drink && S.t < S.dur - 1) || eats?.bow || q?.bow) ? calm : 0, 6, dt);
    S.up = damp(S.up, P.sentry && (['bask', 'hello'].includes(S.mode) || (S.mode === 'idle' && S.t > 0.3) || eats?.up || q?.up) ? calm : 0, 6, dt);
    S.dig = damp(S.dig, P.sentry && ((S.mode === 'graze' && !S.drink && S.t % 3 > 1.1) || eats?.dig || q?.dig) ? calm : 0, 9, dt);
    for (const side of ['L', 'R']) {
      const swing = (leg) => {
        const a = swingOf(S.phase + wk.off[leg + side], wk), b = swingOf(S.phase + rn.off[leg + side], rn);
        return [mix(a[0], b[0], S.run) * amt, mix(a[1], b[1], S.run) * amt];
      };
      const jump = S.mode === 'hop' ? Math.max(0, Math.sin((S.t / S.dur) * TAU)) * (P.hopLegs ?? 1) : 0;
      const R = (n, r) => { B[n + side].rotation.z = damp(B[n + side].rotation.z, P.lie ? mix(r, P.lie[n], S.lie) : r, k, dt); };
      if (spec.biped) {
        // birds' "knees" are really ankles, so they bend the other way
        let [sw, fl] = swing('h');
        if (stir) fl += Math.max(0, Math.sin((S.phase + (side === 'R' ? 0.5 : 0)) * TAU)) * (S.mode === 'splash' ? 0.8 : 0.45);
        fl += jump * 0.9;
        const fold = side === 'R' ? S.fold : 0, a = mix(sw - 0.5 * fl, -0.22, fold), b = mix(1.15 * fl, 2.5, fold);
        R('h1', a - S.pitch); R('h2', b); R('h3', mix(-a - b - 0.7 * fl, -0.95, fold));
        continue;
      }
      let [sw, fl] = swing('f');
      const c = q?.crouch ?? 0; let paw = side === 'R' ? 1.1 * (q?.paw ?? 0) + (q?.kick ?? 0) : 0;
      paw += 1.2 * (q?.reach ?? 0); sw += paw;
      fl += jump * 0.8 + (q?.tuck ?? 0) + (side === 'R' ? 0.5 * (q?.paw ?? 0) + 0.5 * Math.max(0, -(q?.kick ?? 0)) : 0);
      if (S.mode === 'hello' && side === 'R') fl += Math.max(0, Math.sin(S.t * 5)) * 0.8 * smoothstep(2.4, 1.8, S.t);
      if (S.dig > 0.02) { const d = time * 21 + (side === 'R' ? Math.PI : 0); sw += S.dig * (0.25 + 0.6 * Math.sin(d)); fl += S.dig * 0.6 * Math.max(0, Math.cos(d)); }
      let f = [sw + 0.35 * fl + 0.62 * c, -1.25 * fl - 1.15 * c, -0.6 * fl + 0.5 * c];
      if (S.bow > 0.01) f = f.map((a, i) => mix(a, P.bow['f' + (i + 1)], S.bow));
      if (S.up > 0.01) f = f.map((a, i) => mix(a, P.sentry['f' + (i + 1)], S.up));
      R('f1', f[0] - S.pitch); R('f2', f[1]); R('f3', f[2]);
      [sw, fl] = swing('h');
      fl += jump * 0.4 + (q?.tuck ?? 0) * 0.8; sw -= 0.5 * (q?.reach ?? 0);
      R('h1', sw + 0.4 * fl - S.pitch + 0.55 * c); R('h2', -0.85 * fl - 1.05 * c); R('h3', 0.6 * fl + 0.95 * c); R('h4', -0.7 * fl - 0.45 * c);
    }

    /* neck, head, tail */
    let neck = Math.sin(time * 1.1) * 0.02, head = 0, look = Math.sin(time * 0.37) * P.look, jaw = 0, lid = 1, hop = 0, lick = 0, dip = 0;
    let pitch = Math.sin(S.phase * TAU) * P.run.rock * S.run;
    neck += Math.sin(S.phase * TAU * 2) * 0.03 * amt * (1 - S.run) + (P.run.neck + Math.sin(S.phase * TAU + 0.6) * P.run.pump) * S.run;
    head += P.run.head * S.run;
    if (amt > 0.3) look *= 0.3;
    else if (Math.sin(time * 0.23 + spec.size) > 0.1) {
      // now and then, turn to look at a friend
      const o = parent ?? friends().sort((a, b) => a.root.position.distanceToSquared(p) - b.root.position.distanceToSquared(p))[0];
      if (o) {
        const a = angDiff(S.heading, Math.atan2(-(o.root.position.z - p.z), o.root.position.x - p.x));
        if (Math.abs(a) < 2.2) look = clamp(a / 1.5, -0.5, 0.5);
      }
    }
    if (S.mode === 'graze') {
      const d = smoothstep(0, 1.4, S.t) * smoothstep(S.dur, S.dur - 1.2, S.t);
      const G = (S.drink && P.drink) || P.graze;
      neck = mix(neck, typeof G.neck === 'function' ? G.neck(Math.max(0, S.wet, spec.water?.floats ?? 0) / SIZE) : G.neck, d); head = G.head * d; look *= 1 - d * P.graze.still;
      jaw = P.graze.yawn && !S.drink ? P.graze.yawn * smoothstep(1.2, 2, S.t) * smoothstep(3.8, 3.1, S.t) : d > 0.9 ? Math.max(0, Math.sin(time * P.graze.chew)) * 0.16 : 0;
      if (P.graze.yawn && !S.drink && jaw > 0.2) lid = 0.25;
      pitch += (G.pitch ?? 0) * d;
    } else if (S.mode === 'treat') {
      look = 0; neck = 0;
      if (S.ready) {
        const q = (S.act = meal.pose(S.t));
        neck = q.neck ?? 0; head = q.head ?? 0; look = q.look ?? 0; pitch += q.pitch ?? 0; jaw = q.jaw ?? 0; lick = q.lick ?? 0; lid = q.lid ?? 1; S.recline = q.lie;
        if (!S.loved && S.t > meal.dur - 0.9) { S.loved = true; onHearts(api.headPosition()); }
      }
    } else if (S.mode === 'hello') {
      neck = P.hello.neck; head = (P.hello.roar ? 0.05 : 0.25) * Math.sin(S.t * 7) * smoothstep(2.4, 1.4, S.t); jaw = P.hello.roar ? P.hello.roar * smoothstep(0, 0.25, S.t) * smoothstep(1.7, 1.2, S.t) : Math.abs(Math.sin(S.t * 8)) * 0.25 * smoothstep(1.4, 1.1, S.t);
      lick = smoothstep(1, 1.3, S.t) * smoothstep(2.3, 2, S.t);
    } else if (S.mode === 'hop') {
      const s = S.t / S.dur;
      hop = Math.abs(Math.sin(s * TAU)) * P.hop; pitch += Math.sin(s * TAU * 2) * 0.13 * (P.hopLegs ?? 1); neck = 0.1;
    } else if (S.mode === 'splash') {
      const W = spec.water, t = S.t, fx = Math.cos(S.heading) * radius * 0.6, fz = -Math.sin(S.heading) * radius * 0.6, big = SIZE ** 0.5;
      look = 0;
      if (W.dip) {
        // duck under until only eyes and ears show, then burst out
        dip = W.dip * smoothstep(0, 0.9, t) * smoothstep(1.8, 1.55, t);
        hop = 0.42 * Math.sin(Math.PI * clamp((t - 1.65) / 0.7)); neck = t > 1.6 && t < 2.6 ? 0.22 : 0.02;
        jaw = 0.7 * smoothstep(1.7, 1.95, t) * smoothstep(3, 2.5, t);
        const beat = t < 1.6 ? Math.floor(t / 0.35) : t < 2.3 ? 5 : 6;
        if (beat > S.beat) {
          S.beat = beat;
          if (beat < 5) pond.ring(p.x + fx * 1.5, p.z + fz * 1.5, 0.6);
          else { pond.splash(p.x + fx * (6 - beat), p.z + fz * (6 - beat), 1.9 * big); if (!parent || beat === 5) sound.splash(); }
        }
      } else if (W.dance) {
        // the flamingo dance: quick steps, wings out
        turn = 0; hop = 0.05 * Math.abs(Math.sin(t * 9));
        if (Math.floor(t / 0.3) > S.beat && t < 3) { S.beat = Math.floor(t / 0.3); pond.splash(p.x + (Math.random() - 0.5) * 0.5, p.z + (Math.random() - 0.5) * 0.5, 0.35 * big); if (!parent && S.beat % 3 === 1) sound.wade(); }
      } else {
        // stamp both front feet
        const q = t / 0.85, k = smoothstep(S.dur, S.dur - 0.4, t) * smoothstep(0, 0.2, t);
        pitch += W.rear * Math.max(0, Math.sin((q % 1) * Math.PI)) * k; neck = 0.1;
        if (Math.floor(q) > S.beat && q < 3.9) { S.beat = Math.floor(q); pond.splash(p.x + fx, p.z + fz, 1.7 * big); if (!parent) sound.splash(); }
      }
    } else if (q) {
      neck += q.neck ?? 0; head += q.head ?? 0; look = q.look ?? 0; pitch += q.pitch ?? 0; jaw = q.jaw ?? 0; lick = q.lick ?? 0; lid = q.lid ?? 1; hop = q.hop ?? 0;
    } else if (S.mode === 'bask') {
      // head up, looking slowly about, with a big yawn now and then
      if (P.gape) { jaw = P.gape * smoothstep(1.2, 2.6, S.t) * smoothstep(S.dur, S.dur - 1.5, S.t); head = jaw * 0.45; lid = 0.7; look = Math.sin(time * 0.2) * 0.12; }
      else if (P.sentry) look = Math.sin(time * 0.8) * 0.9;
      else { const y = (S.t % 9) - 3.5, yawn = smoothstep(0, 0.7, y) * smoothstep(2.2, 1.6, y);
      neck = 0.06 + yawn * 0.16; look = Math.sin(time * 0.45) * 0.5 * (1 - yawn); jaw = yawn * 0.5; lid = mix(0.62, 0.15, yawn); head = -yawn * 0.1; }
    } else if (S.mode === 'sleep') {
      neck = P.sleep.neck + Math.sin(time * 0.9) * 0.02; head = P.sleep.head; look = 0; lid = 0.1;
    }
    if (P.bow) pitch += P.bow.pitch * S.bow;
    if (P.sentry) { pitch += P.sentry.pitch * S.up; neck = mix(neck, P.sentry.neck + neck * 0.3, S.up); head = mix(head, P.sentry.head + head * 0.5, S.up); }
    if (S.glance > 0 && viewer) { S.glance -= dt; look = clamp(angDiff(S.heading, Math.atan2(-(viewer.z - p.z), viewer.x - p.x)) / 1.3, -0.95, 0.95); }
    if (S.no > 0) { S.no -= dt; look = Math.sin(S.no * 13) * 0.6; }
    S.neck = damp(S.neck, neck, 7, dt); S.head = damp(S.head, head, 8, dt); S.look = damp(S.look, look, S.no > 0 ? 16 : S.glance > 0 ? 6 : 3, dt);
    S.jaw = damp(S.jaw, jaw, 24, dt); S.pitch = damp(S.pitch, pitch, 14, dt); S.lean = damp(S.lean, -turn * S.speed * 0.012 + (q?.roll ?? 0), 5, dt);
    P.neckShare.forEach(([bend, yaw], i) => B['neck' + (i + 1)].rotation.set(0, S.look * yaw, S.neck * bend));
    B.head.rotation.set(0, S.look * 0.4, S.head); B.jaw.rotation.z = -S.jaw;
    B.hips.rotation.z = S.pitch; B.hips.rotation.y = q?.wiggle ?? 0; root.rotation.x = S.lean;
    B.chest.scale.setScalar(1 + Math.sin(time * 1.7) * 0.006);
    if (tongue) {
      S.tongue = damp(S.tongue, lick, 14, dt);
      tongue.visible = S.tongue > 0.03;
      tongue.scale.set(S.tongue, mix(0.6, 1, S.tongue), 1);
    }
    const wag = S.mode === 'sleep' ? 0.05 : 0.2 + 0.18 * Math.max(0, Math.sin(time * 0.6));
    B.tail1.rotation.set(Math.sin(time * 2.6) * wag, 0, -0.1 - S.run * 0.85);
    B.tail2.rotation.set(Math.sin(time * 2.6 - 0.7) * wag * 1.2, 0, -S.run * 0.3);
    B.tail3.rotation.set(Math.sin(time * 2.6 - 1.4) * wag * 1.5, 0, S.run * 0.15);
    for (const e of ears) {
      const tw = Math.max(0, Math.sin(time * 1.3 + e.userData.side * 2) - 0.86) * 3.2 * Math.sin(time * 26);
      e.rotation.x = -0.12 - S.run * 0.5; e.rotation.z = e.userData.side * (face.ears.tilt - tw * 0.3);
    }
    spec.animate?.({ B, S, time, dt, damp, extra, uniforms, baby: !!parent });
    S.blink -= dt;
    if (S.blink < 0) S.blink = 2 + Math.random() * 3.5;
    if (S.blink < 0.13) lid = 0.08;
    S.lid = damp(S.lid, lid, 30, dt);
    eyes.forEach((e) => (e.scale.y = S.lid * e.userData.size));

    mesh.position.y = 0;
    root.updateMatrixWorld(true);

    /* keep the lowest hoof on the ground, plus any jump */
    let low = 9;
    for (const n of FEET) { v.set(...spec.hoof, 0); root.worldToLocal(B[n].localToWorld(v)); low = Math.min(low, v.y); }
    if (S.lie > 0.01) { v.set(...spec.belly, 0).sub(B.hips.position); root.worldToLocal(B.hips.localToWorld(v)); low = Math.min(low, v.y); }
    S.hop = damp(S.hop, hop + S.run * amt * (spec.bounce ?? 0.1) * Math.max(0, Math.sin(S.phase * TAU - 1)), 20, dt);
    S.dip = damp(S.dip, dip, 12, dt);
    mesh.position.y = -low + S.hop - S.dip;

    if (S.ready && S.mode === 'treat') meal.after(S.t, dt);

    if (S.speed > 0.5 && !parent && !spec.biped) {
      const c = Math.floor(S.phase * 4);
      if (c !== S.clop) { S.clop = c; if (S.wet < 0.1) sound.clop(S.run); }
    }
    if (S.t > S.dur) next();
  }
  return api;
}
