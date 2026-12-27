import * as THREE from 'three';
import { smoothstep, smin, ellipsoid, limb } from '../lib/sdf.js';
import { babyOf, createQuadruped } from './quadruped.js';
import { hayMeal } from './meals.js';
import { horn, sculpt, toenails } from './parts.js';

/* ---------- Sculpture ---------- */

const FRONT = [[0.58, 1.1, 0.3], [0.54, 0.78, 0.31], [0.58, 0.44, 0.3], [0.57, 0.16, 0.3], [0.61, 0.09, 0.3]];
const HIND = [[-0.74, 1.12, 0.28], [-0.62, 0.76, 0.3], [-0.82, 0.44, 0.29], [-0.78, 0.16, 0.29], [-0.74, 0.09, 0.29]];

const bump = (v, w) => Math.exp(-((v / w) ** 2));
// Heavy skin hangs in folds: behind the shoulder, before the hip, and round the neck.
const folds = (x, y) => smoothstep(0.62, 0.8, y) * (bump(x - 0.12 - 0.12 * (y - 1.2) ** 2, 0.04) + bump(x + 0.42 - 0.18 * (y - 1.2), 0.04)) + bump(x - 0.98 + (y - 1.3) * 0.35, 0.035);

function body(x, y, z) {
  z = Math.abs(z);
  let d = ellipsoid(x, y, z, [-0.7, 1.22, 0], [0.55, 0.53, 0.45]);
  d = smin(d, ellipsoid(x, y, z, [-0.05, 1.16, 0], [0.88, 0.55, 0.53]), 0.16);
  d = smin(d, ellipsoid(x, y, z, [0.55, 1.27, 0], [0.48, 0.54, 0.45]), 0.16);
  d = smin(d, ellipsoid(x, y, z, [0.74, 1.55, 0], [0.36, 0.24, 0.22]), 0.16); // shoulder hump
  d = smin(d, limb(x, y, z, [0.85, 1.36, 0], [1.22, 1.36, 0], 0.38, 0.28), 0.16);
  let h = ellipsoid(x, y, z, [1.38, 1.38, 0], [0.28, 0.23, 0.21]);
  h = smin(h, limb(x, y, z, [1.42, 1.3, 0], [1.86, 1.1, 0], 0.2, 0.145), 0.08);
  h = smin(h, ellipsoid(x, y, z, [1.94, 1.05, 0.03], [0.15, 0.125, 0.14]), 0.06); // wide lip for mowing grass
  h = smin(h, ellipsoid(x, y, z, [1.42, 1.2, 0], [0.24, 0.17, 0.17]), 0.08);
  d = smin(d, h, 0.1);
  d += 0.024 * folds(x, y);
  const leg = (P, r, blend) => {
    let l = limb(x, y, z, P[0], P[1], r[0], r[1]);
    l = smin(l, limb(x, y, z, P[1], P[2], r[1], r[2]), blend);
    l = smin(l, limb(x, y, z, P[2], P[3], r[2], r[3]), 0.06);
    return smin(l, ellipsoid(x, y, z, [P[4][0] - 0.01, 0.07, P[4][2]], [0.175, 0.12, 0.165]), 0.06);
  };
  d = smin(d, smin(leg(FRONT, [0.25, 0.185, 0.125, 0.12], 0.08), leg(HIND, [0.31, 0.21, 0.125, 0.115], 0.1), 0.02), 0.1);
  return Math.max(d, -y);
}

const jawShape = (x, y, z) => smin(ellipsoid(x, y, z, [1.87, 0.945, 0], [0.16, 0.055, 0.12]), limb(x, y, z, [1.5, 1.06, 0], [1.84, 0.965, 0], 0.12, 0.07), 0.05);

function grow({ attach }) {
  attach(sculpt(jawShape, [1.34, 0.85, -0.2], [2.08, 1.2, 0.2], 0.02), 'jaw', (x) => ({ pale: 0.5 * smoothstep(1.75, 1.95, x) }));
  toenails(attach, FRONT[4], HIND[4], { count: 3, reach: 0.165, size: 0.052 });
}

/* ---------- Horns ---------- */

function addHorns(head, J, { baby }) {
  const m = new THREE.MeshStandardMaterial({ color: '#8d7f6c', roughness: 0.6 });
  const at = (pts) => pts.map(([x, y]) => [x - J[0], y - J[1], 0]);
  if (baby) head.add(horn(at([[1.92, 1.12], [1.945, 1.19], [1.955, 1.235]]), 0.07, m)); // just a little button
  else head.add(horn(at([[1.9, 1.08], [2.0, 1.32], [2.01, 1.54], [1.93, 1.76]]), 0.1, m), horn(at([[1.68, 1.22], [1.73, 1.4], [1.73, 1.52], [1.7, 1.61]]), 0.08, m));
}

/* ---------- The rhino ---------- */

const spec = {
  id: 'rhino', size: 1.7, voice: 'snort',
  body, bounds: [[-1.4, -0.05, -0.66], [2.2, 1.92, 0.66]], detail: 0.028, soft: 0.045,
  front: FRONT, hind: HIND, legRadii: { front: [0.17, 0.115, 0.12], hind: [0.21, 0.14, 0.11, 0.12] },
  width: 0.55, radius: 1.65, lap: 9.2, bounce: 0.07, legLength: 1.05, hoof: [0.03, -0.16],
  spine: [
    ['hips', null, [-0.1, 1.18, 0], [-0.7, 1.22, 0], 0.4],
    ['chest', 'hips', [0.1, 1.18, 0], [0.6, 1.3, 0], 0.4],
    ['neck1', 'chest', [0.9, 1.36, 0], [1.12, 1.36, 0], 0.28, 0.09],
    ['head', 'neck1', [1.2, 1.36, 0], [1.9, 1.08, 0], 0.15, 0.06],
    ['jaw', 'head', [1.45, 1.08, 0], [1.9, 0.94, 0], null],
  ],
  tail: { points: [[-1.12, 1.42], [-1.25, 1.37], [-1.33, 1.18], [-1.35, 0.98], [-1.35, 0.8]], radius: [0.042, 0.02], brush: 0.12, phase: () => 0 },
  grow,
  pattern: () => (x, y, z, ny) => ({
    phase: folds(x, y), dark: 0,
    pale: Math.max(0.4 * smoothstep(-0.4, -0.9, ny) * smoothstep(0.5, 0.65, y), 0.45 * smoothstep(1.85, 2.02, x) * smoothstep(1.12, 1.0, y)),
  }),
  coat: {
    furLength: 0, inkGrain: 0.05,
    glsl: `mark = 1.;
        ink = vec3(.40, .37, .325) * (1. - .38 * min(vPhase, 1.)) * mix(.82, 1.08, smoothstep(.2, 1.7, vRest.y));
        cream = vec3(.72, .53, .45);
        hoof = vec3(.03);`,
  },
  face: {
    eye: [1.57, 1.3, 0.95], eyeTilt: -0.35, lashes: true, nostril: [1.99, 1.09, 1.5], mouth: [2.04, 0.99],
    ears: { at: [1.24, 1.54, 0.14], scale: [1.25, 0.92, 1.3], tilt: 0.3, inner: [0.66, 0.47, 0.4], outer: [0.37, 0.34, 0.3] },
  },
  extras: addHorns,
  meal: hayMeal,
  hit: { size: [3.5, 1.9, 1.3], at: [0.4, 0.95, 0] },
  gait: {
    walk: { speed: 1.05, A: 0.28, duty: 0.65, off: { hL: 0, fL: 0.22, hR: 0.5, fR: 0.72 }, flex: 0.55 },
    run: { speed: 4.6, A: 0.52, duty: 0.38, off: { hL: 0, hR: 0.12, fL: 0.5, fR: 0.64 }, flex: 1 },
  },
  pose: {
    neckShare: [[1, 0.6]], look: 0.25, hop: 0.22, hopLegs: 0.7,
    run: { neck: -0.05, pump: 0.05, head: 0.05, rock: 0.06 },
    graze: { neck: -0.4, head: -0.22, pitch: 0, chew: 5, still: 0.8 },
    hello: { neck: 0.16 }, sleep: { neck: -0.18, head: -0.1 },
  },
};

export const createRhino = (options) => createQuadruped(spec, options);

const calf = babyOf(spec, {
  baby: { scale: 0.45, bones: { head: 1.18 } },
  coat: { ...spec.coat, glsl: spec.coat.glsl.replace('vec3(.40, .37, .325)', 'vec3(.50, .455, .41)') },
});

export const createRhinoBaby = (options) => createQuadruped(calf, options);
