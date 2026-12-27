import * as THREE from 'three';
import { smoothstep, smin, ellipsoid, limb } from '../lib/sdf.js';
import { babyOf, createQuadruped } from './quadruped.js';
import { pumpkinMeal } from './meals.js';
import { horn, sculpt, toenails } from './parts.js';

/* ---------- Sculpture ---------- */

const FRONT = [[0.55, 0.85, 0.34], [0.54, 0.6, 0.35], [0.56, 0.36, 0.35], [0.56, 0.14, 0.35], [0.6, 0.08, 0.35]];
const HIND = [[-0.78, 0.85, 0.32], [-0.72, 0.58, 0.34], [-0.84, 0.34, 0.33], [-0.8, 0.14, 0.33], [-0.76, 0.08, 0.33]];
const LIP = 0.94; // height of the mouth line

function body(x, y, z) {
  z = Math.abs(z);
  let d = ellipsoid(x, y, z, [-0.75, 1.0, 0], [0.55, 0.55, 0.5]);
  d = smin(d, ellipsoid(x, y, z, [-0.1, 0.97, 0], [0.95, 0.58, 0.6]), 0.18);
  d = smin(d, ellipsoid(x, y, z, [0.55, 1.02, 0], [0.5, 0.52, 0.5]), 0.18);
  d = smin(d, limb(x, y, z, [0.8, 1.08, 0], [1.2, 1.17, 0], 0.42, 0.33), 0.18);
  d = smin(d, ellipsoid(x, y, z, [1.35, 1.2, 0], [0.34, 0.28, 0.28]), 0.12);
  // big square muzzle with a flat roof to the mouth
  let m = ellipsoid(x, y, z, [1.64, 1.08, 0], [0.42, 0.25, 0.25]);
  m = smin(m, ellipsoid(x, y, z, [1.97, 1.08, 0.1], [0.25, 0.2, 0.24]), 0.1);
  m = smin(m, ellipsoid(x, y, z, [2.07, 1.25, 0.13], [0.09, 0.06, 0.07]), 0.05);
  m = Math.max(m, LIP - y);
  d = smin(d, m, 0.06);
  d = smin(d, ellipsoid(x, y, z, [1.42, 1.41, 0.17], [0.12, 0.1, 0.1]), 0.05); // eyes sit up high
  const leg = (P, r, blend) => {
    let l = limb(x, y, z, P[0], P[1], r[0], r[1]);
    l = smin(l, limb(x, y, z, P[1], P[2], r[1], r[2]), blend);
    l = smin(l, limb(x, y, z, P[2], P[3], r[2], r[3]), 0.06);
    return smin(l, ellipsoid(x, y, z, [P[4][0] - 0.01, 0.07, P[4][2]], [0.18, 0.11, 0.17]), 0.06);
  };
  d = smin(d, smin(leg(FRONT, [0.25, 0.18, 0.135, 0.13], 0.08), leg(HIND, [0.31, 0.21, 0.135, 0.13], 0.1), 0.02), 0.1);
  return Math.max(d, -y);
}

const jawShape = (x, y, z) => {
  z = Math.abs(z);
  let d = ellipsoid(x, y, z, [1.95, 0.92, 0.09], [0.23, 0.15, 0.21]);
  d = smin(d, ellipsoid(x, y, z, [1.6, 0.94, 0], [0.34, 0.14, 0.2]), 0.1);
  return Math.max(d, y - LIP + 0.004);
};

function grow({ attach }) {
  // the inside of the mouth is pink
  attach(sculpt(jawShape, [1.2, 0.72, -0.36], [2.24, 1.0, 0.36], 0.02), 'jaw', (x, y) => ({ pale: Math.max(smoothstep(LIP - 0.014, LIP - 0.008, y), 0.35) }));
  toenails(attach, FRONT[4], HIND[4], { count: 4, reach: 0.17, size: 0.042 });
}

/* ---------- Teeth, tongue and nostrils ---------- */

function addMouth(head, J, { B, joint, baby }) {
  const K = joint('jaw');
  const ivory = new THREE.MeshStandardMaterial({ color: '#fff1cf', roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2a1516', roughness: 0.6 });
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14).scale(0.3, 0.05, 0.12), new THREE.MeshStandardMaterial({ color: '#e8707c', roughness: 0.45 }));
  tongue.position.set(1.78 - K[0], LIP - K[1], 0);
  B.jaw.add(tongue);
  const palate = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14).scale(0.34, 0.02, 0.19), new THREE.MeshStandardMaterial({ color: '#f0929a', emissive: '#8a3540', emissiveIntensity: 0.6, roughness: 0.5 }));
  palate.position.set(1.82 - J[0], LIP + 0.012 - J[1], 0);
  head.add(palate);
  let nose = 2.4;
  while (body(nose, 1.262, 0.13) > 0 && nose > 1.8) nose -= 0.004;
  for (const s of [1, -1]) {
    if (!baby) B.jaw.add(
      horn([[2.04 - K[0], LIP - 0.03 - K[1], 0.2 * s], [2.07 - K[0], LIP + 0.08 - K[1], 0.215 * s], [2.03 - K[0], LIP + 0.17 - K[1], 0.2 * s]], 0.036, ivory),
      horn([[2.1 - K[0], LIP - 0.03 - K[1], 0.06 * s], [2.13 - K[0], LIP + 0.04 - K[1], 0.06 * s], [2.15 - K[0], LIP + 0.09 - K[1], 0.06 * s]], 0.022, ivory));
    const n = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10).scale(0.018, 0.02, 0.034), dark);
    n.position.set(nose - J[0], 1.262 - J[1], 0.13 * s);
    head.add(n);
  }
}

/* ---------- The hippo ---------- */

const spec = {
  id: 'hippo', size: 1.6, voice: 'grunt', tapTime: 2.2,
  body, bounds: [[-1.4, -0.05, -0.75], [2.36, 1.66, 0.75]], detail: 0.028, soft: 0.045,
  front: FRONT, hind: HIND, legRadii: { front: [0.17, 0.12, 0.13], hind: [0.21, 0.14, 0.12, 0.13] },
  width: 0.62, radius: 1.65, lap: 9.2, bounce: 0.05, legLength: 0.8, hoof: [0.03, -0.14], belly: [0, 0.4],
  spine: [
    ['hips', null, [-0.1, 0.98, 0], [-0.7, 1.0, 0], 0.42],
    ['chest', 'hips', [0.1, 0.98, 0], [0.55, 1.02, 0], 0.42],
    ['neck1', 'chest', [0.85, 1.08, 0], [1.1, 1.15, 0], 0.32, 0.09],
    ['head', 'neck1', [1.2, 1.17, 0], [1.95, 1.1, 0], 0.2, 0.06],
    ['jaw', 'head', [1.4, 0.95, 0], [2.0, 0.9, 0], null],
  ],
  tail: { points: [[-1.15, 1.25], [-1.29, 1.2], [-1.35, 1.04], [-1.37, 0.9], [-1.37, 0.77]], radius: [0.045, 0.02], brush: 0.07, phase: () => 0 },
  grow,
  pattern: () => (x, y, z, ny) => {
    const roof = x > 1.45 && y < LIP + 0.02 && ny < -0.6 ? 1 : 0;
    const under = 0.6 * smoothstep(-0.3, -0.9, ny) * smoothstep(0.3, 0.42, y);
    const cheeks = 0.55 * smoothstep(1.6, 1.95, x) * smoothstep(1.16, 1.0, y);
    const eyes = 0.6 * Math.exp(-(((x - 1.45) / 0.11) ** 2) - ((y - 1.4) / 0.08) ** 2);
    const folds = Math.exp(-(((x - 0.98 + (y - 1) * 0.25) / 0.028) ** 2)) + Math.exp(-(((x - 0.82 + (y - 1) * 0.25) / 0.028) ** 2));
    return { phase: folds, dark: 0, pale: Math.max(roof, under, cheeks, eyes) };
  },
  coat: {
    furLength: 0, inkGrain: 0.04,
    glsl: `mark = 1.;
        ink = vec3(.285, .185, .215) * (1. - .2 * vPhase) * mix(.9, 1.08, smoothstep(.2, 1.5, vRest.y));
        cream = vec3(.80, .41, .38);
        hoof = vec3(.03);`,
  },
  face: {
    eye: [1.47, 1.42, 1.05], eyeTilt: -0.1, lashes: true, mouth: [2.2, 0.95],
    ears: { at: [1.2, 1.44, 0.19], scale: [1.5, 0.62, 1.5], tilt: 0.55, inner: [0.72, 0.36, 0.34], outer: [0.3, 0.195, 0.22] },
  },
  extras: addMouth,
  // tap it and it shows off the biggest yawn in the zoo
  animate({ B, S }) {
    if (S.mode !== 'hop') return;
    const k = smoothstep(0, 0.5, S.t) * smoothstep(S.dur, S.dur - 0.5, S.t);
    B.jaw.rotation.z = -1.0 * k; B.head.rotation.z += 0.32 * k;
  },
  water: { dip: 0.62 },
  meal: pumpkinMeal,
  hit: { size: [3.7, 1.7, 1.4], at: [0.45, 0.85, 0] },
  gait: {
    walk: { speed: 0.95, A: 0.27, duty: 0.66, off: { hL: 0, fL: 0.22, hR: 0.5, fR: 0.72 }, flex: 0.5 },
    run: { speed: 4.6, A: 0.55, duty: 0.42, off: { hL: 0, fR: 0.05, hR: 0.5, fL: 0.55 }, flex: 0.9 },
  },
  pose: {
    neckShare: [[1, 0.6]], look: 0.25, hop: 0, hopLegs: 0,
    run: { neck: 0.05, pump: 0.05, head: 0.05, rock: 0.03 },
    graze: { neck: -0.3, head: -0.2, pitch: 0, chew: 5, still: 0.8 },
    hello: { neck: 0.16, roar: 0.75 }, sleep: { neck: -0.16, head: -0.1 },
    lie: { f1: 1.25, f2: 0.05, f3: 0.1, h1: 1.1, h2: -0.2, h3: 0.35, h4: 0 },
  },
};

export const createHippo = (options) => createQuadruped(spec, options);

const calf = babyOf(spec, {
  water: { dip: 0.3, floats: 0.38 },
  baby: { scale: 0.44, bones: { head: 1.16 } },
  coat: { ...spec.coat, glsl: spec.coat.glsl.replace('vec3(.285, .185, .215)', 'vec3(.42, .27, .29)') },
});

export const createHippoBaby = (options) => createQuadruped(calf, options);
