import * as THREE from 'three';
import { clamp, smoothstep, smin, ellipsoid, limb } from '../lib/sdf.js';
import { babyOf, createQuadruped } from './quadruped.js';
import { boneMeal } from './meals.js';
import { sculpt } from './parts.js';

/* ---------- Sculpture ---------- */

const FRONT = [[0.42, 0.85, 0.12], [0.35, 0.6, 0.13], [0.4, 0.3, 0.13], [0.4, 0.1, 0.13], [0.48, 0.06, 0.13]];
const HIND = [[-0.55, 0.85, 0.12], [-0.42, 0.56, 0.14], [-0.7, 0.33, 0.13], [-0.63, 0.1, 0.13], [-0.55, 0.06, 0.13]];

function body(x, y, z) {
  z = Math.abs(z);
  let d = ellipsoid(x, y, z, [-0.55, 0.86, 0], [0.31, 0.26, 0.19]);
  d = smin(d, ellipsoid(x, y, z, [-0.05, 0.86, 0], [0.55, 0.235, 0.2]), 0.12);
  d = smin(d, ellipsoid(x, y, z, [0.4, 0.89, 0], [0.32, 0.31, 0.215]), 0.12);
  d = smin(d, limb(x, y, z, [0.55, 1.0, 0], [0.86, 1.24, 0], 0.21, 0.175, 1.1), 0.12);
  // broad head, square muzzle, soft cheeks
  let h = ellipsoid(x, y, z, [0.97, 1.33, 0], [0.19, 0.17, 0.168]);
  h = smin(h, limb(x, y, z, [1.07, 1.355, 0], [1.285, 1.29, 0], 0.088, 0.058, 0.78), 0.05); // broad, straight nose
  h = smin(h, limb(x, y, z, [1.08, 1.24, 0], [1.25, 1.225, 0], 0.1, 0.075, 0.9), 0.05);
  h = smin(h, ellipsoid(x, y, z, [1.265, 1.215, 0.049], [0.098, 0.068, 0.062]), 0.022); // whisker pads
  h = smin(h, ellipsoid(x, y, z, [1.03, 1.25, 0.1], [0.115, 0.09, 0.08]), 0.05); // cheeks
  h = smin(h, ellipsoid(x, y, z, [1.1, 1.405, 0.075], [0.062, 0.032, 0.045]), 0.04); // brows
  d = smin(d, h, 0.08);
  let f = limb(x, y, z, FRONT[0], FRONT[1], 0.135, 0.092);
  f = smin(f, limb(x, y, z, FRONT[1], FRONT[2], 0.088, 0.064), 0.05);
  f = smin(f, limb(x, y, z, FRONT[2], FRONT[3], 0.062, 0.057), 0.04);
  f = smin(f, ellipsoid(x, y, z, [0.465, 0.055, 0.13], [0.115, 0.062, 0.08]), 0.05);
  let b = limb(x, y, z, HIND[0], HIND[1], 0.175, 0.115);
  b = smin(b, limb(x, y, z, HIND[1], HIND[2], 0.1, 0.055), 0.06);
  b = smin(b, limb(x, y, z, HIND[2], HIND[3], 0.052, 0.049), 0.04);
  b = smin(b, ellipsoid(x, y, z, [-0.565, 0.055, 0.13], [0.11, 0.06, 0.076]), 0.05);
  d = smin(d, smin(f, b, 0.02), 0.08);
  return Math.max(d, -y);
}

/* ---------- Mane and lower jaw ---------- */

const JAW = new THREE.SphereGeometry(1, 24, 16).scale(0.13, 0.046, 0.07).rotateZ(-0.04).translate(1.21, 1.136, 0);

function growJaw({ attach }) {
  attach(JAW, 'jaw', () => ({ pale: 1 }));
}

// The mane has a shape of its own: a ruff round the face, over the neck and shoulders, and a bib down the chest.
function ruff(x, y, z) {
  z = Math.abs(z);
  let d = ellipsoid(x, y, z, [0.8, 1.285, 0], [0.24, 0.345, 0.305]);
  d = smin(d, ellipsoid(x, y, z, [0.67, 0.98, 0], [0.25, 0.3, 0.235]), 0.14);
  return smin(d, ellipsoid(x, y, z, [0.53, 1.13, 0], [0.25, 0.17, 0.2]), 0.14);
}

// Long curved locks lie over it like roof tiles, combed back from the face and falling with gravity.
function grow(tools) {
  const { attach, weightsAt, rnd } = tools;
  growJaw(tools);
  const under = sculpt(ruff, [0.2, 0.6, -0.36], [1.1, 1.66, 0.36], 0.022), P = under.attributes.position, N = under.attributes.normal;
  const shade = (x, y) => clamp(0.02 + smoothstep(0.68, 1.0, x + (y - 1.2) * 0.2) * 0.98 - smoothstep(1.12, 0.8, y) * 0.5); // gold by the face, dark on the chest
  attach(under, (i) => weightsAt(P.getX(i), P.getY(i), P.getZ(i)), (x, y) => ({ phase: 1 + shade(x, y) * 0.55 }));

  const roots = [], r = () => rnd() + 0.5, v = new THREE.Vector3(), n = new THREE.Vector3(), flow = new THREE.Vector3(), wide = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3(), t0 = new THREE.Vector3(), up = new THREE.Vector3();
  for (let i = 0; i < 16000; i++) {
    const k = Math.floor(r() * P.count);
    v.fromBufferAttribute(P, k);
    if (v.x < 0.34 || body(v.x, v.y, v.z) < -0.05) continue;
    const gap = v.x > 0.88 ? 0.031 : 0.043;
    if (roots.every((o) => o.v.distanceToSquared(v) > gap * gap)) roots.push({ v: v.clone(), n: new THREE.Vector3().fromBufferAttribute(N, k) });
  }
  const SEG = 7, RIM = 6, pos = [], nor = [], idx = [], skin = [], tint = [];
  for (const o of roots) {
    const { x, y, z } = o.v, rim = smoothstep(0.84, 0.96, x), chest = smoothstep(1.1, 0.85, y);
    n.copy(o.n);
    // away from the face, back and down; hair on top parts to both sides
    flow.set(-0.75 - rim * 0.1 + chest * 0.45, (y - 1.3) * 1.6 * rim - 0.45 - chest * 0.7, z * (1.1 + rim * 2) + Math.sign(z) * 0.35 * smoothstep(0.5, 0.9, n.y));
    flow.addScaledVector(n, -flow.dot(n)).normalize().addScaledVector(n, 0.3 + rim * 0.22);
    flow.x += 0.16 * Math.sin(y * 17 + z * 9); flow.z += 0.16 * Math.sin(x * 19 + y * 7) ; flow.normalize();
    const len = (0.17 + 0.1 * chest + 0.05 * r()) * (1 - 0.18 * rim), w = 0.021 + 0.008 * r(), sag = 0.1 + 0.07 * r(), curl = rnd() * 0.05;
    wide.crossVectors(flow, n).normalize();
    const start = pos.length / 3, weights = weightsAt(x, y, z), tone = clamp(shade(x, y) + rnd() * 0.3);
    const at = (t, out) => out.copy(o.v).addScaledVector(n, -0.018).addScaledVector(flow, len * t).addScaledVector(wide, curl * Math.sin(t * 3)).setY(out.y - sag * len * 3 * t * t * (1 - 0.5 * Math.max(0, -n.y)));
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG, size = i === SEG ? 0.04 : Math.sin(Math.PI * (0.22 + 0.78 * t)) ** 0.7 * (1 - 0.35 * t);
      at(t, c); at(t + 0.02, q);
      t0.copy(q).sub(c).normalize(); up.crossVectors(wide, t0).normalize();
      for (let j = 0; j < RIM; j++) {
        const a = (j / RIM) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        pos.push(c.x + (wide.x * ca + up.x * sa * 0.5) * w * size, c.y + (wide.y * ca + up.y * sa * 0.5) * w * size, c.z + (wide.z * ca + up.z * sa * 0.5) * w * size);
        // light the locks partly as one soft shape
        q.set(wide.x * ca + up.x * sa * 1.6, wide.y * ca + up.y * sa * 1.6, wide.z * ca + up.z * sa * 1.6).normalize().addScaledVector(n, 0.9).normalize();
        nor.push(q.x, q.y, q.z);
        skin.push(weights); tint.push(1 + clamp(tone * 0.85 + 0.2 * t - 0.05));
      }
    }
    for (let i = 0; i < SEG; i++) for (let j = 0; j < RIM; j++) {
      const a = start + i * RIM + j, b2 = start + i * RIM + ((j + 1) % RIM);
      idx.push(a, a + RIM, b2, b2, a + RIM, b2 + RIM);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  attach(g, (i) => skin[i], (x, y, z, nx, i) => ({ phase: tint[i] }));
}

function addFace(head, J) {
  const add = (g, color, x, y, z, rough = 0.6) => {
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: rough }));
    m.position.set(x - J[0], y - J[1], z);
    head.add(m);
    return m;
  };
  let nose = 1.2;
  while (body(nose, 1.29, 0) < 0) nose += 0.002;
  add(new THREE.SphereGeometry(1, 20, 14).scale(0.028, 0.032, 0.056).translate(0, 0.004, 0), '#4a2220', nose - 0.012, 1.288, 0, 0.32);
  add(new THREE.SphereGeometry(1, 20, 14).scale(0.105, 0.035, 0.06), '#5a1f22', 1.205, 1.158, 0); // inside the mouth
  for (const s of [1, -1]) {
    const fang = add(new THREE.ConeGeometry(0.009, 0.034, 8).rotateX(Math.PI), '#fff6e2', 1.31, 1.142, 0.036 * s);
    fang.castShadow = false;
    for (let i = 0; i < 3; i++) add(new THREE.SphereGeometry(0.0045, 6, 5), '#5a3520', 1.31 - i * 0.024, 1.205 + (i % 2) * 0.016, (0.105 - (i === 0 ? 0.006 : 0)) * s);
  }
}

/* ---------- The lion ---------- */

const spec = {
  id: 'lion', size: 1, voice: 'roar',
  body, bounds: [[-0.95, -0.04, -0.34], [1.45, 1.6, 0.34]], detail: 0.0145, soft: 0.028,
  front: FRONT, hind: HIND, legRadii: { front: [0.09, 0.055, 0.055], hind: [0.13, 0.075, 0.048, 0.055] },
  basks: 'rock', width: 0.24, radius: 1.25, lap: 6.3, legLength: 0.78, hoof: [0.06, -0.1], belly: [0, 0.625],
  spine: [
    ['hips', null, [-0.1, 0.88, 0], [-0.52, 0.88, 0], 0.2],
    ['chest', 'hips', [0.05, 0.88, 0], [0.42, 0.9, 0], 0.22],
    ['neck1', 'chest', [0.54, 1.0, 0], [0.7, 1.12, 0], 0.17, 0.05],
    ['neck2', 'neck1', [0.7, 1.12, 0], [0.86, 1.24, 0], 0.16, 0.05],
    ['head', 'neck2', [0.9, 1.27, 0], [1.24, 1.26, 0], 0.13],
    ['jaw', 'head', [1.04, 1.17, 0], [1.22, 1.13, 0], null],
  ],
  tail: { points: [[-0.8, 0.98], [-0.87, 0.94], [-1.0, 0.76], [-1.08, 0.55], [-1.16, 0.4]], radius: [0.032, 0.019], brush: 0.19, phase: () => 0 },
  grow,
  pattern: () => (x, y, z, ny) => {
    const face = smoothstep(1.12, 1.2, x) * smoothstep(1.265, 1.235, y) * smoothstep(1.0, 1.05, y);
    const eyes = Math.exp(-(((x - 1.12) / 0.05) ** 2) - ((y - 1.32) / 0.028) ** 2);
    const under = smoothstep(-0.45, -0.85, ny) * smoothstep(0.45, 0.6, y);
    return { phase: 0, dark: 0, pale: Math.max(face, under * 0.8, eyes * 0.9) };
  },
  coat: {
    furLength: 0.011, inkGrain: 0.2,
    // hair in the mane carries 1..2, so every lock gets its own shade
    glsl: `mark = smoothstep(.4, .6, vPhase);
        if (vPhase < .4 && vRest.x > 1.) {
          // dark rims and corners round the eyes, and the line under the nose
          vec2 e = (vRest.xy - vec2(1.146, 1.352)) * vec2(1., 1.25);
          float tear = length(vec2(max(abs(vRest.x - 1.183) - .018, 0.), vRest.y - 1.335 + (vRest.x - 1.165) * .7));
          mark = max(smoothstep(.049, .041, length(e)), smoothstep(.011, .006, tear) * step(.05, abs(vRest.z)));
          mark = max(mark, step(1.3, vRest.x) * smoothstep(.006, .003, abs(vRest.z)) * step(vRest.y, 1.275) * step(1.18, vRest.y));
        }
        cream = mix(vec3(.78, .43, .145), vec3(.95, .82, .60), vPale);
        ink = mix(vec3(.105, .036, .014), vec3(.72, .32, .075), clamp(vPhase - 1., 0., 1.));
        hoof = vec3(.045, .018, .010);`,
  },
  face: {
    eye: [1.146, 1.352, 0.82], eyeTilt: 0.12, eyeTurn: 0.75, iris: '#c8801c', mouth: [1.33, 1.145],
    ears: { at: [1.005, 1.462, 0.13], scale: [1.12, 0.55, 1.5], tilt: 0.6, inner: [0.5, 0.25, 0.11], outer: [0.5, 0.23, 0.065] },
  },
  extras: addFace,
  meal: boneMeal,
  hit: { size: [2.5, 1.8, 1.1], at: [0.2, 0.9, 0] },
  gait: {
    walk: { speed: 1.05, A: 0.32, duty: 0.63, off: { hL: 0, fL: 0.22, hR: 0.5, fR: 0.72 }, flex: 0.7 },
    run: { speed: 6.2, A: 0.68, duty: 0.32, off: { hL: 0, hR: 0.1, fL: 0.5, fR: 0.62 }, flex: 1.3 },
  },
  pose: {
    neckShare: [[1, 0.45], [0.8, 0.5]], look: 0.34, hop: 0.5,
    run: { neck: -0.16, pump: 0.07, head: 0.2, rock: 0.11 },
    graze: { neck: 0.14, head: 0.1, pitch: 0, yawn: 0.45, still: 1 }, // lions do not graze; they yawn
    drink: { neck: -0.62, head: -0.1, pitch: -0.1 },
    hello: { neck: 0.12, roar: 0.42 }, sleep: { neck: -0.24, head: 0.12 },
    lie: { f1: 1.36, f2: 0.06, f3: -1.35, h1: 0.95, h2: -1.35, h3: 1.6, h4: -1.1 },
  },
};

export const createLion = (options) => createQuadruped(spec, options);

// Cubs have no mane yet, round ears, and faint spots.
const cub = babyOf(spec, {
  baby: { scale: 0.44, bones: { neck1: 0.95, head: 1.42 } },
  shape: 'cub', detail: 0.018, grow: growJaw,
  pattern: () => {
    const plain = spec.pattern();
    return (x, y, z, ny) => {
      const c = plain(x, y, z, ny);
      const spots = Math.sin(x * 47 + Math.sin(y * 19) * 1.3) * Math.sin(y * 44 + z * 21 + Math.sin(x * 17) * 1.4);
      return { ...c, phase: smoothstep(0.5, 0.85, spots) * smoothstep(0.75, 0.55, x) };
    };
  },
  coat: { ...spec.coat, glsl: `mark = vPhase * .55;
        cream = mix(vec3(.84, .55, .24), vec3(.97, .87, .68), vPale);
        ink = vec3(.40, .19, .07);
        hoof = vec3(.10, .045, .02);` },
  face: { ...spec.face, ears: { ...spec.face.ears, at: [1.02, 1.375, 0.112], scale: [1.7, 0.7, 1.4], inner: [0.74, 0.5, 0.33], outer: [0.72, 0.45, 0.19] } },
});

export const createLionBaby = (options) => createQuadruped(cub, options);
