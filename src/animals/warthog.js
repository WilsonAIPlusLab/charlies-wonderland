import * as THREE from 'three';
import { mix, smoothstep, smin, ellipsoid, limb } from '../lib/sdf.js';
import { babyOf, createQuadruped } from './quadruped.js';
import { rootMeal } from './meals.js';
import { horn, sculpt } from './parts.js';

/* ---------- Sculpture ---------- */

const FRONT = [[0.36, 0.58, 0.12], [0.32, 0.41, 0.125], [0.36, 0.25, 0.12], [0.36, 0.07, 0.12], [0.39, 0.035, 0.12]];
const HIND = [[-0.42, 0.56, 0.11], [-0.33, 0.39, 0.125], [-0.5, 0.25, 0.115], [-0.45, 0.07, 0.115], [-0.42, 0.035, 0.115]];

function shape(x, y, z, warts) {
  z = Math.abs(z);
  let d = ellipsoid(x, y, z, [-0.4, 0.56, 0], [0.23, 0.2, 0.165]);
  d = smin(d, ellipsoid(x, y, z, [-0.06, 0.55, 0], [0.42, 0.205, 0.185]), 0.1);
  d = smin(d, ellipsoid(x, y, z, [0.34, 0.58, 0], [0.24, 0.225, 0.175]), 0.1);
  d = smin(d, limb(x, y, z, [0.44, 0.63, 0], [0.7, 0.67, 0], 0.165, 0.13), 0.1);
  // a long, flat, shovel of a head
  let h = ellipsoid(x, y, z, [0.75, 0.68, 0], [0.16, 0.125, 0.125]);
  h = smin(h, limb(x, y, z, [0.8, 0.65, 0], [1.08, 0.525, 0], 0.092, 0.06, 0.8), 0.06);
  h = smin(h, ellipsoid(x, y, z, [1.05, 0.505, 0.045], [0.08, 0.05, 0.06]), 0.04); // lips swell over the tusks
  h = smin(h, ellipsoid(x, y, z, [1.145, 0.505, 0], [0.026, 0.056, 0.066]), 0.025); // snout disc
  h = smin(h, ellipsoid(x, y, z, [0.805, 0.755, 0.07], [0.055, 0.04, 0.04]), 0.04); // eyes sit up high
  h = smin(h, ellipsoid(x, y, z, [0.75, 0.6, 0.08], [0.12, 0.09, 0.06]), 0.05);
  if (warts) {
    h = smin(h, limb(x, y, z, [0.835, 0.63, 0.085], [0.815, 0.61, 0.2 * warts], 0.048, 0.024), 0.03);
    h = smin(h, limb(x, y, z, [0.985, 0.6, 0.065], [0.98, 0.625, 0.125 * warts], 0.03, 0.014), 0.025);
  }
  d = smin(d, h, 0.07);
  let f = limb(x, y, z, FRONT[0], FRONT[1], 0.1, 0.062);
  f = smin(f, limb(x, y, z, FRONT[1], FRONT[2], 0.058, 0.04), 0.04);
  f = smin(f, limb(x, y, z, FRONT[2], FRONT[3], 0.035, 0.029), 0.02);
  f = smin(f, limb(x, y, z, [0.365, 0.05, 0.12], [0.39, 0.02, 0.12], 0.033, 0.04), 0.02);
  let b = limb(x, y, z, HIND[0], HIND[1], 0.135, 0.085);
  b = smin(b, limb(x, y, z, HIND[1], HIND[2], 0.075, 0.037), 0.05);
  b = smin(b, limb(x, y, z, HIND[2], HIND[3], 0.034, 0.028), 0.02);
  b = smin(b, limb(x, y, z, [-0.445, 0.05, 0.115], [-0.42, 0.02, 0.115], 0.032, 0.039), 0.02);
  d = smin(d, smin(f, b, 0.02), 0.06);
  return Math.max(d, -y);
}
const body = (x, y, z) => shape(x, y, z, 1), smooth = (x, y, z) => shape(x, y, z, 0.8);

const jawShape = (x, y, z) => smin(limb(x, y, z, [0.8, 0.57, 0], [1.07, 0.462, 0], 0.05, 0.03, 0.75), ellipsoid(x, y, z, [1.06, 0.462, 0], [0.05, 0.022, 0.042]), 0.02);
const growJaw = ({ attach }) => attach(sculpt(jawShape, [0.7, 0.4, -0.12], [1.16, 0.66, 0.12], 0.014), 'jaw', () => ({}));

// Long, wild hair from between the ears all along the back, and whiskers on the cheeks.
function grow(tools) {
  const { tuft, weightsAt, rnd } = tools, unit = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); };
  growJaw(tools);
  const N = 460;
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1), x = mix(0.8, -0.42, u) + rnd() * 0.03, s = i % 2 ? 1 : -1, z = s * (0.004 + 0.035 * (rnd() + 0.5));
    let y = 1; while (body(x, y, z) > 0.002 && y > 0.4) y -= 0.004;
    const long = mix(0.1, 0.25, smoothstep(0, 0.2, u)) * mix(1, 0.42, smoothstep(0.5, 1, u)) * (0.75 + 0.5 * (rnd() + 0.5));
    // it stands up a little, then falls to both sides
    const d = unit([-0.55 + rnd() * 0.4, 0.5 - 0.35 * smoothstep(0, 0.4, u) + rnd() * 0.35, s * (0.35 + 0.5 * (rnd() + 0.5))]);
    const w = weightsAt(x, y, z), n = unit([d[0] - 0.35, d[1] - 1.1, d[2] * 1.1]);
    tuft([x, y - 0.01, z], d, [1, 0, 0], long * 0.5, 0.0085, 1, 0, 0, w);
    tuft([x + d[0] * long * 0.44, y - 0.01 + d[1] * long * 0.44, z + d[2] * long * 0.44], n, [1, 0, 0], long * 0.7, 0.0075, 1, 0, 0, w);
  }
  for (let i = 0; i < 150; i++) { // a crest along the middle
    const x = mix(0.8, -0.44, i / 149), z = rnd() * 0.02;
    let y = 1; while (body(x, y, z) > 0.002 && y > 0.4) y -= 0.004;
    tuft([x, y - 0.01, z], unit([-0.85, 0.42 + rnd() * 0.3, rnd() * 0.7]), [0, 0, 1], 0.11, 0.011, 1, 0, 0, weightsAt(x, y, z));
  }
  for (const s of [1, -1]) for (let i = 0; i < 26; i++) {
    const x = 0.76 + rnd() * 0.16, y = 0.55 + rnd() * 0.05;
    let z = 0.2; while (body(x, y, z) > 0 && z > 0) z -= 0.004;
    tuft([x, y, s * (z - 0.004)], unit([-0.6 + rnd() * 0.3, -0.6, s * 0.35]), [1, 0, 0], 0.09, 0.006, 0.9, 0, 0, weightsAt(x, y, z));
  }
}
// Piglets have a short fringe, and little white cheek whiskers that look like tusks.
function growPiglet(tools) {
  const { tuft, weightsAt, rnd } = tools;
  growJaw(tools);
  for (let i = 0; i < 130; i++) {
    const x = mix(0.76, -0.3, i / 129), z = rnd() * 0.03;
    let y = 1; while (smooth(x, y, z) > 0.002 && y > 0.4) y -= 0.004;
    tuft([x, y - 0.008, z], [-0.75, 0.62, rnd() * 0.5], [0, 0, 1], 0.07, 0.007, 1, 0, 0, weightsAt(x, y, z));
  }
  for (const s of [1, -1]) for (let i = 0; i < 22; i++) {
    const x = 0.93 + rnd() * 0.07, y = 0.545 + rnd() * 0.03;
    let z = 0.2; while (smooth(x, y, z) > 0 && z > 0) z -= 0.004;
    tuft([x, y, s * (z - 0.004)], [-0.55, 0.42, s * 0.7], [1, 0, 0], 0.085, 0.006, -1, 0, 0, weightsAt(x, y, z));
  }
}

/* ---------- Tusks and snout ---------- */

function addFace(head, J, { baby }) {
  const add = (g, m) => { m = new THREE.Mesh(g, m); head.add(m); return m; };
  const dark = new THREE.MeshStandardMaterial({ color: '#2b1712', roughness: 0.6 }), snout = new THREE.MeshStandardMaterial({ color: baby ? '#b57a68' : '#7d5145', roughness: 0.55 });
  let nose = 1.1; while (shape(nose, 0.505, 0, 0) < 0) nose += 0.002;
  add(new THREE.SphereGeometry(1, 24, 16).scale(0.011, 0.05, 0.06).translate(nose - 0.004 - J[0], 0.505 - J[1], 0), snout);
  for (const s of [1, -1]) {
    add(new THREE.SphereGeometry(1, 12, 10).scale(0.006, 0.016, 0.012).translate(nose + 0.005 - J[0], 0.51 - J[1], 0.024 * s), dark);
    if (baby) continue;
    const ivory = new THREE.MeshStandardMaterial({ color: '#fff3d6', roughness: 0.35 }), at = (x, y, z) => [x - J[0], y - J[1], z * s];
    head.add(horn([at(1.05, 0.485, 0.07), at(1.075, 0.5, 0.135), at(1.075, 0.57, 0.18), at(1.05, 0.655, 0.175), at(1.02, 0.7, 0.145)], 0.021, ivory));
    head.add(horn([at(1.06, 0.475, 0.06), at(1.09, 0.5, 0.1), at(1.095, 0.555, 0.115)], 0.013, ivory));
  }
}

/* ---------- The warthog ---------- */

const spec = {
  id: 'warthog', size: 0.8, voice: 'oink',
  body, bounds: [[-0.72, -0.03, -0.26], [1.22, 0.94, 0.26]], detail: 0.0135, soft: 0.022,
  front: FRONT, hind: HIND, legRadii: { front: [0.065, 0.036, 0.034], hind: [0.1, 0.055, 0.034, 0.034] },
  patch: 'mud', width: 0.2, radius: 0.85, lap: 6.9, legLength: 0.52, hoof: [0.02, -0.07], belly: [0, 0.35],
  spine: [
    ['hips', null, [-0.08, 0.56, 0], [-0.42, 0.56, 0], 0.17],
    ['chest', 'hips', [0.04, 0.57, 0], [0.34, 0.59, 0], 0.19],
    ['neck1', 'chest', [0.46, 0.63, 0], [0.62, 0.67, 0], 0.14, 0.05],
    ['head', 'neck1', [0.66, 0.68, 0], [1.08, 0.54, 0], 0.09, 0.04],
    ['jaw', 'head', [0.78, 0.58, 0], [1.06, 0.46, 0], null],
  ],
  tail: { points: [[-0.58, 0.68], [-0.625, 0.66], [-0.66, 0.53], [-0.67, 0.4], [-0.675, 0.27]], radius: [0.015, 0.009], brush: 0.09, phase: () => 0 },
  grow,
  pattern: () => (x, y, z, ny) => ({
    phase: 0, dark: smoothstep(0.075, 0.06, y),
    pale: Math.max(0.75 * Math.exp(-(((x - 0.8) / 0.05) ** 2) - ((y - 0.72) / 0.025) ** 2), 0.5 * smoothstep(-0.4, -0.9, ny) * smoothstep(0.3, 0.4, y)),
  }),
  coat: {
    furLength: 0.007, inkGrain: 0.25, thick: '.4 + .6 * step(.3, position.y)',
    // hair carries 1; sparse bristles let the grey-brown skin show
    glsl: `mark = clamp(vPhase, 0., 1.);
        cream = mix(vec3(.30, .195, .135), vec3(.55, .40, .29), vPale) * mix(.82, 1.08, smoothstep(.1, .8, vRest.y)) * (.92 + .12 * sin(vRest.x * 23. + sin(vRest.y * 31.)));
        cream = mix(cream, cream * vec3(.74, .70, .72), smoothstep(.72, .95, vRest.x));
        ink = mix(vec3(.105, .052, .028), vec3(.23, .115, .055), .5 + .5 * sin(vRest.x * 60. + vRest.z * 90.));
        hoof = vec3(.06, .04, .034);`,
  },
  face: {
    eye: [0.825, 0.765, 0.56], eyeTilt: -0.35, eyeTurn: 0.25, lashes: true, mouth: [1.1, 0.46],
    ears: { at: [0.665, 0.775, 0.095], scale: [1.05, 0.72, 1], tilt: 0.42, inner: [0.4, 0.25, 0.2], outer: [0.27, 0.17, 0.115] },
  },
  extras: addFace,
  // the famous flag: the tail goes straight up when a warthog runs
  animate({ B, S, time }) {
    B.tail1.rotation.z -= S.run * 1.95; B.tail2.rotation.z = S.run * 0.1; B.tail3.rotation.z = S.run * (0.55 + 0.25 * Math.sin(time * 13));
  },
  meal: rootMeal,
  hit: { size: [2.0, 1.15, 0.8], at: [0.25, 0.55, 0] },
  gait: {
    walk: { speed: 0.95, A: 0.31, duty: 0.62, off: { hL: 0, fL: 0.25, hR: 0.5, fR: 0.75 }, flex: 0.75 },
    run: { speed: 5.4, A: 0.62, duty: 0.34, off: { hL: 0, hR: 0.12, fL: 0.46, fR: 0.6 }, flex: 1.3 },
  },
  pose: {
    neckShare: [[1, 0.55]], look: 0.3, hop: 0.3,
    run: { neck: 0.08, pump: 0.05, head: 0.05, rock: 0.08 },
    graze: { neck: -0.42, head: 0.05, pitch: 0, chew: 9, still: 0.8 }, drink: { neck: -0.75, head: -0.2, pitch: -0.12 },
    // warthogs kneel on their wrists to reach short grass
    bow: { f1: 0.1, f2: -1.75, f3: -0.2, pitch: -0.27 },
    hello: { neck: 0.16 }, sleep: { neck: -0.2, head: -0.1 },
    lie: { f1: 1.1, f2: -2.2, f3: -0.2, h1: 1.2, h2: -1.7, h3: 1.1, h4: -0.5 },
  },
};

export const createWarthog = (options) => createQuadruped(spec, options);

const piglet = babyOf(spec, {
  baby: { scale: 0.46, bones: { head: 1.28 } },
  body: smooth, shape: 'piglet', grow: growPiglet,
  coat: { ...spec.coat, glsl: spec.coat.glsl.replace('vec3(.30, .195, .135)', 'vec3(.47, .27, .165)').replace('vec3(.55, .40, .29)', 'vec3(.72, .52, .38)').replace('ink = mix(vec3(.105, .052, .028), vec3(.23, .115, .055)', 'if (vPhase < -.5) cream = vec3(.95, .90, .80); ink = mix(vec3(.25, .12, .06), vec3(.36, .19, .09)') },
});

export const createWarthogBaby = (options) => createQuadruped(piglet, options);
