import * as THREE from 'three';
import { mix, smoothstep, smin, ellipsoid, limb } from '../lib/sdf.js';
import { babyOf, createQuadruped } from './quadruped.js';
import { treeMeal } from './meals.js';

/* ---------- Sculpture ---------- */

const FRONT = [[0.5, 2.1, 0.17], [0.47, 1.72, 0.18], [0.5, 0.98, 0.17], [0.49, 0.27, 0.17], [0.53, 0.09, 0.17]];
const HIND = [[-0.64, 2.08, 0.17], [-0.52, 1.62, 0.19], [-0.79, 1.02, 0.18], [-0.73, 0.27, 0.18], [-0.69, 0.09, 0.18]];

function body(x, y, z) {
  z = Math.abs(z);
  // sloping back: high shoulders, low rump
  let d = ellipsoid(x, y, z, [-0.6, 2.12, 0], [0.42, 0.42, 0.32]);
  d = smin(d, ellipsoid(x, y, z, [-0.03, 2.2, 0], [0.68, 0.42, 0.36]), 0.2);
  d = smin(d, ellipsoid(x, y, z, [0.48, 2.32, 0], [0.42, 0.5, 0.32]), 0.2);
  d = smin(d, ellipsoid(x, y, z, [0.36, 2.62, 0], [0.32, 0.24, 0.16]), 0.18);
  // the long neck
  d = smin(d, limb(x, y, z, [0.68, 2.55, 0], [1.06, 3.3, 0], 0.27, 0.175, 1.25), 0.22);
  d = smin(d, limb(x, y, z, [1.06, 3.3, 0], [1.42, 4.02, 0], 0.175, 0.125, 1.2), 0.08);
  // head
  let h = limb(x, y, z, [1.47, 4.09, 0], [1.72, 3.96, 0], 0.148, 0.112, 1.1);
  h = smin(h, limb(x, y, z, [1.72, 3.96, 0], [1.98, 3.81, 0], 0.108, 0.088, 1.05), 0.08);
  h = smin(h, ellipsoid(x, y, z, [2.0, 3.8, 0], [0.105, 0.088, 0.088]), 0.05);
  h = smin(h, ellipsoid(x, y, z, [1.55, 3.98, 0.03], [0.14, 0.12, 0.09]), 0.07);
  d = smin(d, h, 0.08);
  // legs
  let f = limb(x, y, z, FRONT[0], FRONT[1], 0.2, 0.135);
  f = smin(f, limb(x, y, z, FRONT[1], FRONT[2], 0.125, 0.074), 0.07);
  f = smin(f, ellipsoid(x, y, z, [0.51, 0.98, 0.17], [0.085, 0.12, 0.08]), 0.06);
  f = smin(f, limb(x, y, z, FRONT[2], FRONT[3], 0.066, 0.053), 0.06);
  f = smin(f, limb(x, y, z, FRONT[3], FRONT[4], 0.062, 0.095), 0.05);
  let b = limb(x, y, z, HIND[0], HIND[1], 0.27, 0.18);
  b = smin(b, limb(x, y, z, HIND[1], HIND[2], 0.16, 0.078), 0.1);
  b = smin(b, limb(x, y, z, HIND[2], HIND[3], 0.071, 0.054), 0.06);
  b = smin(b, limb(x, y, z, HIND[3], HIND[4], 0.062, 0.095), 0.05);
  d = smin(d, smin(f, b, 0.02), 0.13);
  return Math.max(d, -y);
}

/* ---------- Patches: scatter seeds over the skin, then leave pale lines halfway between them ---------- */

const onHead = (x, y) => smoothstep(1.5, 1.66, x) * smoothstep(3.5, 3.7, y);
const spacing = (x, y) => {
  let r = mix(0.31, 0.2, smoothstep(2.7, 3.9, y));
  r = mix(r, 0.17, smoothstep(1.75, 1.2, y));
  return mix(r, 0.1, onHead(x, y));
};

function patches(positions) {
  const n = positions.length / 3, seeds = [];
  let s = 11;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < n * 1.5; t++) {
    const i = Math.floor(rnd() * n) * 3, x = positions[i], y = positions[i + 1], z = positions[i + 2], r = spacing(x, y);
    if (seeds.every((q) => Math.hypot(q[0] - x, q[1] - y, q[2] - z) > (q[3] + r) / 2)) seeds.push([x, y, z, r]);
  }
  return (x, y, z, ny) => {
    // wobble the edges so patches look hand-torn, not tiled
    const wx = x + 0.018 * Math.sin(y * 23 + z * 17), wy = y + 0.018 * Math.sin(x * 21 + z * 19), wz = z + 0.014 * Math.sin(y * 19 + x * 13);
    const d2 = (q) => (q[0] - wx) ** 2 + (q[1] - wy) ** 2 + (q[2] - wz) ** 2;
    let a = seeds[0], best = Infinity;
    for (const q of seeds) { const d = d2(q); if (d < best) { best = d; a = q; } }
    let edge = 0.2;
    for (const q of seeds) {
      if (q === a) continue;
      const gap = Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]);
      if (gap < 0.9) edge = Math.min(edge, (d2(q) - best) / (2 * gap));
    }
    const line = 0.019 + 0.07 * smoothstep(1.5, 0.75, y) + 0.2 * smoothstep(0.8, 0.6, y) + 0.018 * onHead(x, y) + 0.2 * smoothstep(1.8, 1.95, x) * onHead(x, y);
    return {
      phase: edge - line,
      dark: smoothstep(0.155, 0.13, y),
      pale: smoothstep(-0.6, -0.92, ny) * smoothstep(1.45, 1.65, y) * smoothstep(2.3, 2.1, y),
    };
  };
}

/* ---------- Horn-like ossicones ---------- */

function addOssicones(head, J) {
  const hide = new THREE.MeshStandardMaterial({ color: '#c08a4a', roughness: 0.85 });
  const tuft = new THREE.MeshStandardMaterial({ color: '#2a1812', roughness: 0.95 });
  for (const s of [1, -1]) {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.042, 0.2, 14).translate(0, 0.1, 0), hide);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.043, 18, 14).scale(1, 0.95, 1).translate(0, 0.205, 0), tuft);
    stem.castShadow = knob.castShadow = true;
    g.add(stem, knob);
    g.position.set(1.475 - J[0], 4.2 - J[1], 0.062 * s);
    g.rotation.set(0.16 * s, 0, 0.3);
    head.add(g);
  }
}

/* ---------- The giraffe ---------- */

const spec = {
  id: 'giraffe', size: 2, voice: 'hum',
  body, bounds: [[-1.12, -0.05, -0.52], [2.18, 4.32, 0.52]], detail: 0.024, soft: 0.045,
  front: FRONT, hind: HIND, legRadii: { front: [0.12, 0.062, 0.075], hind: [0.18, 0.11, 0.062, 0.075] },
  width: 0.36, radius: 1.55, lap: 12.2, legLength: 2.0, hoof: [0.04, -0.27],
  spine: [
    ['hips', null, [-0.1, 2.15, 0], [-0.62, 2.12, 0], 0.34],
    ['chest', 'hips', [0.05, 2.2, 0], [0.5, 2.35, 0], 0.36],
    ['neck1', 'chest', [0.72, 2.62, 0], [0.94, 3.07, 0], 0.2, 0.12],
    ['neck2', 'neck1', [0.94, 3.07, 0], [1.18, 3.54, 0], 0.16, 0.12],
    ['neck3', 'neck2', [1.18, 3.54, 0], [1.4, 3.98, 0], 0.13, 0.12],
    ['head', 'neck3', [1.45, 4.06, 0], [2.0, 3.82, 0], 0.12],
    ['jaw', 'head', [1.62, 3.88, 0], [1.94, 3.73, 0], 0.03],
  ],
  tail: { points: [[-0.9, 2.3], [-0.99, 2.22], [-1.07, 2.02], [-1.09, 1.74], [-1.09, 1.42]], radius: [0.05, 0.02], brush: 0.48, phase: () => -1 },
  mane: { from: [0.68, 2.6], to: [1.4, 4.04], angle: [2.68, 1.9], crest: 0.95, count: 130, length: 0.13, width: 0.02, darkTip: 0.3, phase: () => 1 },
  pattern: patches,
  coat: {
    furLength: 0.013, inkGrain: 0.12,
    glsl: `float aa = max(fwidth(vPhase), .0015) * .8;
        mark = smoothstep(-aa, aa, vPhase);
        float centre = smoothstep(0., .1, vPhase);
        float face = smoothstep(1.5, 1.85, vRest.x) * smoothstep(3.5, 3.7, vRest.y);
        cream = mix(vec3(.90, .74, .50), vec3(.74, .50, .28), face * .75);
        ink = mix(vec3(.40, .155, .045), vec3(.27, .09, .027), centre);
        hoof = vec3(.05, .032, .024);`,
  },
  face: {
    eye: [1.63, 4.05, 1.18], eyeTilt: -0.35, lashes: true, nostril: [2.045, 3.835, 1.1], mouth: [2.03, 3.735], tongue: '#4b3357',
    ears: { at: [1.4, 4.14, 0.115], scale: 1.12, tilt: 1.15, inner: [0.62, 0.4, 0.3], outer: [0.78, 0.5, 0.25] },
  },
  extras: addOssicones,
  meal: treeMeal, browses: true,
  hit: { size: [3.6, 4.6, 1.3], at: [0.4, 2.3, 0] },
  gait: {
    // giraffes pace: both legs on one side swing almost together
    walk: { speed: 1.5, A: 0.25, duty: 0.63, off: { hL: 0, fL: 0.12, hR: 0.5, fR: 0.62 }, flex: 0.62 },
    run: { speed: 6.6, A: 0.42, duty: 0.34, off: { hL: 0, hR: 0.1, fL: 0.48, fR: 0.6 }, flex: 1.05 },
  },
  pose: {
    neckShare: [[1, 0.35], [0.8, 0.4], [0.7, 0.4]], look: 0.4, hop: 0.45,
    run: { neck: -0.13, pump: 0.09, head: 0.2, rock: 0.05 },
    graze: { neck: 0.03, head: 0.05, pitch: 0, chew: 5, still: 0 }, // chewing the cud, gazing around
    hello: { neck: -0.16 }, sleep: { neck: -0.24, head: -0.25 },
  },
};

export const createGiraffe = (options) => createQuadruped(spec, options);

const calf = babyOf(spec, {
  baby: { scale: 0.47, bones: { neck1: 0.74, head: 1.62 } },
  coat: { ...spec.coat, glsl: spec.coat.glsl.replace('vec3(.40, .155, .045)', 'vec3(.56, .25, .08)').replace('vec3(.27, .09, .027)', 'vec3(.42, .165, .05)') },
});

export const createGiraffeBaby = (options) => createQuadruped(calf, options);
