import * as THREE from 'three';
import { mix, smoothstep, smin, ellipsoid, limb } from '../lib/sdf.js';
import { babyOf, createQuadruped } from './quadruped.js';
import { grassMeal } from './meals.js';

const TAU = Math.PI * 2;

/* ---------- Sculpture ---------- */

const POLL = [1.0, 1.78], HEAD_DIR = [0.743, -0.669];
const FRONT = [[0.42, 0.98, 0.13], [0.4, 0.76, 0.14], [0.43, 0.44, 0.135], [0.42, 0.15, 0.135], [0.45, 0.05, 0.135]];
const HIND = [[-0.55, 1.05, 0.13], [-0.45, 0.78, 0.15], [-0.67, 0.48, 0.14], [-0.62, 0.15, 0.14], [-0.585, 0.05, 0.14]];

function body(x, y, z) {
  z = Math.abs(z);
  let d = ellipsoid(x, y, z, [-0.52, 1.08, 0], [0.35, 0.33, 0.265]);
  d = smin(d, ellipsoid(x, y, z, [-0.03, 1.03, 0], [0.55, 0.315, 0.29]), 0.14);
  d = smin(d, ellipsoid(x, y, z, [0.43, 1.07, 0], [0.32, 0.345, 0.245]), 0.14);
  // neck and head
  d = smin(d, limb(x, y, z, [0.5, 1.17, 0], [0.96, 1.7, 0], 0.235, 0.135, 1.3), 0.14);
  let hd = limb(x, y, z, [1.02, 1.77, 0], [1.2, 1.62, 0], 0.135, 0.112, 1.12);
  hd = smin(hd, limb(x, y, z, [1.2, 1.62, 0], [1.4, 1.445, 0], 0.108, 0.092, 1.1), 0.08);
  hd = smin(hd, ellipsoid(x, y, z, [1.08, 1.65, 0.03], [0.125, 0.12, 0.085]), 0.07);
  d = smin(d, hd, 0.07);
  // front leg
  let f = limb(x, y, z, FRONT[0], FRONT[1], 0.15, 0.1);
  f = smin(f, limb(x, y, z, FRONT[1], FRONT[2], 0.088, 0.051), 0.05);
  f = smin(f, limb(x, y, z, FRONT[2], FRONT[3], 0.047, 0.037), 0.05);
  f = smin(f, limb(x, y, z, FRONT[3], FRONT[4], 0.046, 0.06), 0.035);
  // hind leg
  let b = limb(x, y, z, HIND[0], HIND[1], 0.2, 0.135);
  b = smin(b, limb(x, y, z, HIND[1], HIND[2], 0.12, 0.058), 0.07);
  b = smin(b, limb(x, y, z, HIND[2], HIND[3], 0.049, 0.038), 0.045);
  b = smin(b, limb(x, y, z, HIND[3], HIND[4], 0.046, 0.06), 0.035);
  d = smin(d, smin(f, b, 0.02), 0.09);
  return Math.max(d, -y);
}

/* ---------- Stripes: one smooth "phase" that flows over the whole animal ---------- */

const FB = TAU / 0.135;
function stripePhase(x, y, z) {
  const px = -0.2, py = 0.74, R = 0.37;
  let s = x;
  // On the rump the stripes fan round from upright to level, then ring the leg.
  if (x < px) s = y >= py ? px - R * Math.atan2(px - x, y - py) : px - (R * Math.PI) / 2 - (py - y) * 1.6;
  let phi = s * FB;
  const wf = smoothstep(0.95, 0.72, y) * smoothstep(0.18, 0.28, x);
  phi = mix(phi, (0.42 + (0.85 - y) * 1.6) * FB, wf);
  const t = (x - 0.5) * 0.68 + (y - 1.15) * 0.73;
  phi = mix(phi, 0.5 * FB + (t * TAU) / 0.115, Math.max(smoothstep(-0.05, 0.2, t), smoothstep(0.5, 0.66, x) * smoothstep(0.7, 0.85, y)));
  const dn = limb(x, y, z, [0.5, 1.17, 0], [0.92, 1.66, 0], 0.235, 0.135, 1.3);
  const dh = limb(x, y, z, [1.04, 1.75, 0], [1.4, 1.445, 0], 0.14, 0.092, 1.1);
  const wh = smoothstep(-0.05, 0.07, dn - dh);
  if (wh > 0) {
    const th = headT(x, y);
    const ph = 0.5 * FB + (0.83 * TAU) / 0.115 - ((th - Math.abs(z) * 0.8) * TAU) / 0.078;
    phi = mix(phi, ph, wh);
  }
  return phi + 0.5 * Math.sin(y * 8 + x * 4) + 0.35 * Math.sin(x * 13 - y * 6 + z * 7);
}
const headT = (x, y) => (x - POLL[0]) * HEAD_DIR[0] + (y - POLL[1]) * HEAD_DIR[1];

/* ---------- The zebra ---------- */

const spec = {
  id: 'zebra', size: 1, voice: 'bark',
  body, bounds: [[-1.0, -0.04, -0.42], [1.62, 2.02, 0.42]], detail: 0.0165, soft: 0.03,
  front: FRONT, hind: HIND, legRadii: { front: [0.08, 0.045, 0.05], hind: [0.13, 0.08, 0.045, 0.05] },
  width: 0.29, radius: 1.25, lap: 6.3, legLength: 0.95, hoof: [0.03, -0.15],
  spine: [
    ['hips', null, [-0.1, 1.05, 0], [-0.55, 1.08, 0], 0.27],
    ['chest', 'hips', [0.05, 1.05, 0], [0.45, 1.08, 0], 0.27],
    ['neck1', 'chest', [0.55, 1.2, 0], [0.76, 1.46, 0], 0.17],
    ['neck2', 'neck1', [0.76, 1.46, 0], [0.96, 1.72, 0], 0.13],
    ['head', 'neck2', [1.0, 1.74, 0], [1.4, 1.48, 0], 0.11],
    ['jaw', 'head', [1.12, 1.6, 0], [1.34, 1.38, 0], 0.03],
  ],
  tail: { points: [[-0.76, 1.27], [-0.82, 1.22], [-0.91, 1.08], [-0.94, 0.9], [-0.945, 0.74]], radius: [0.042, 0.022], brush: 0.3, phase: (y) => (y * TAU) / 0.07 },
  mane: { from: [0.5, 1.2], to: [0.99, 1.75], angle: [2.36, 0.98], crest: 0.82, count: 105, length: 0.135, width: 0.014, darkTip: 0.75, phase: (x, y) => stripePhase(x, y, 0) },
  pattern: () => (x, y, z, ny) => {
    const muzzle = x > 1.05 && y > 1.2 ? smoothstep(0.37, 0.46, headT(x, y)) : 0;
    return {
      phase: stripePhase(x, y, z),
      dark: Math.max(muzzle * 0.98, smoothstep(0.1, 0.085, y)),
      pale: smoothstep(-0.55, -0.9, ny) * smoothstep(0.5, 0.62, y) * smoothstep(1.05, 0.95, y),
    };
  },
  coat: {
    furLength: 0.01, inkGrain: 0.3,
    glsl: `float aa = max(fwidth(vPhase), .02) * .8;
        mark = smoothstep(-aa, aa, sin(vPhase) + .06);
        cream = vec3(.93, .87, .77);
        ink = vec3(.017, .014, .016);
        hoof = mix(vec3(.045, .034, .033), vec3(.02), step(vRest.y, .2));`,
  },
  face: {
    eye: [1.165, 1.7, 1], eyeTilt: -0.6, nostril: [1.425, 1.475, 1], mouth: [1.41, 1.405],
    ears: { at: [0.965, 1.865, 0.075], scale: 1, tilt: -0.2, dark: [0.02, 0.017, 0.018], inner: [0.34, 0.2, 0.18], outer: [0.93, 0.87, 0.77] },
  },
  meal: grassMeal,
  hit: { size: [2.7, 2.2, 1], at: [0.3, 1.1, 0] },
  gait: {
    walk: { speed: 1.15, A: 0.3, duty: 0.62, off: { hL: 0, fL: 0.25, hR: 0.5, fR: 0.75 }, flex: 0.75 },
    run: { speed: 6.2, A: 0.62, duty: 0.32, off: { hL: 0, hR: 0.12, fL: 0.46, fR: 0.6 }, flex: 1.35 },
  },
  pose: {
    neckShare: [[1, 0.5], [0.95, 0.6]], look: 0.28, hop: 0.42,
    run: { neck: -0.28, pump: 0.09, head: 0.22, rock: 0.07 },
    graze: { neck: -1.08, head: 1.2, pitch: -0.17, chew: 9, still: 1 },
    hello: { neck: 0.12 }, sleep: { neck: -0.42, head: -0.1 },
  },
};

export const createZebra = (options) => createQuadruped(spec, options);

// Foals are born with soft brown stripes.
const foal = babyOf(spec, {
  baby: { scale: 0.54, bones: { neck1: 0.86, head: 1.4 } },
  coat: { ...spec.coat, glsl: spec.coat.glsl.replace('vec3(.017, .014, .016)', 'vec3(.115, .052, .028)') },
});

export const createZebraBaby = (options) => createQuadruped(foal, options);
