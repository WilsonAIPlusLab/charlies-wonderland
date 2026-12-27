import * as THREE from 'three';
import { smin, ellipsoid, limb } from '../lib/sdf.js';
import { babyOf, createQuadruped } from './quadruped.js';
import { berryMeal } from './meals.js';

/* ---------- Sculpture: a Thomson's gazelle, all legs and springs ---------- */

const FRONT = [[0.3, 0.7, 0.08], [0.285, 0.55, 0.085], [0.31, 0.34, 0.08], [0.305, 0.1, 0.08], [0.33, 0.035, 0.08]];
const HIND = [[-0.36, 0.74, 0.08], [-0.28, 0.55, 0.095], [-0.43, 0.36, 0.085], [-0.395, 0.1, 0.085], [-0.37, 0.035, 0.085]];

function body(x, y, z) {
  z = Math.abs(z);
  let d = ellipsoid(x, y, z, [-0.34, 0.765, 0], [0.21, 0.18, 0.14]);
  d = smin(d, ellipsoid(x, y, z, [-0.03, 0.745, 0], [0.36, 0.17, 0.15]), 0.08);
  d = smin(d, ellipsoid(x, y, z, [0.28, 0.76, 0], [0.18, 0.195, 0.125]), 0.08);
  d = smin(d, limb(x, y, z, [0.36, 0.86, 0], [0.56, 1.17, 0], 0.105, 0.058, 1.2), 0.08);
  let h = limb(x, y, z, [0.585, 1.215, 0], [0.7, 1.15, 0], 0.068, 0.054, 1.05);
  h = smin(h, limb(x, y, z, [0.7, 1.15, 0], [0.815, 1.07, 0], 0.05, 0.035), 0.04);
  h = smin(h, ellipsoid(x, y, z, [0.625, 1.16, 0.012], [0.062, 0.055, 0.04]), 0.035);
  d = smin(d, h, 0.04);
  let f = limb(x, y, z, FRONT[0], FRONT[1], 0.082, 0.048);
  f = smin(f, limb(x, y, z, FRONT[1], FRONT[2], 0.043, 0.024), 0.025);
  f = smin(f, limb(x, y, z, FRONT[2], FRONT[3], 0.023, 0.017), 0.02);
  f = smin(f, limb(x, y, z, FRONT[3], FRONT[4], 0.021, 0.027), 0.015);
  let b = limb(x, y, z, HIND[0], HIND[1], 0.125, 0.08);
  b = smin(b, limb(x, y, z, HIND[1], HIND[2], 0.068, 0.028), 0.04);
  b = smin(b, limb(x, y, z, HIND[2], HIND[3], 0.024, 0.017), 0.02);
  b = smin(b, limb(x, y, z, HIND[3], HIND[4], 0.021, 0.027), 0.015);
  d = smin(d, smin(f, b, 0.01), 0.05);
  return Math.max(d, -y);
}

/* ---------- Ringed horns that curve back, then forward ---------- */

function addHorns(head, J, { baby }) {
  if (baby) return;
  const black = new THREE.MeshStandardMaterial({ color: '#2c211d', roughness: 0.6 }), q = new THREE.Vector3(), v = new THREE.Vector3();
  for (const s of [1, -1]) {
    const c = new THREE.CatmullRomCurve3([[0.6, 1.26, 0.026], [0.575, 1.35, 0.036], [0.525, 1.45, 0.058], [0.5, 1.55, 0.07], [0.515, 1.64, 0.066]].map(([x, y, z]) => new THREE.Vector3(x - J[0], y - J[1], z * s)));
    const g = new THREE.TubeGeometry(c, 110, 1, 12), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = Math.floor(i / 13) / 110, ring = t < 0.76 ? 1 + 0.13 * Math.sin(t * 95) : 1;
      c.getPointAt(t, q);
      p.setXYZ(i, ...v.fromBufferAttribute(p, i).sub(q).multiplyScalar(0.0195 * ring * (1.004 - t) ** 0.55).add(q).toArray());
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, black);
    m.castShadow = true;
    head.add(m);
  }
}

/* ---------- The gazelle ---------- */

const spec = {
  id: 'gazelle', size: 0.7, voice: 'bleat',
  body, bounds: [[-0.62, -0.02, -0.24], [0.9, 1.32, 0.24]], detail: 0.0096, soft: 0.018,
  front: FRONT, hind: HIND, legRadii: { front: [0.045, 0.022, 0.024], hind: [0.08, 0.045, 0.022, 0.024] },
  width: 0.16, radius: 0.82, lap: 6.3, legLength: 0.68, hoof: [0.025, -0.1], bounce: 0.3, tapTime: 1.7,
  spine: [
    ['hips', null, [-0.06, 0.74, 0], [-0.36, 0.76, 0], 0.145],
    ['chest', 'hips', [0.04, 0.74, 0], [0.3, 0.77, 0], 0.145],
    ['neck1', 'chest', [0.38, 0.89, 0], [0.47, 1.03, 0], 0.075],
    ['neck2', 'neck1', [0.47, 1.03, 0], [0.555, 1.165, 0], 0.058],
    ['head', 'neck2', [0.575, 1.195, 0], [0.8, 1.08, 0], 0.052],
    ['jaw', 'head', [0.65, 1.12, 0], [0.78, 1.04, 0], 0.014],
  ],
  tail: { points: [[-0.53, 0.85], [-0.56, 0.82], [-0.59, 0.75], [-0.6, 0.68], [-0.605, 0.62]], radius: [0.017, 0.009], brush: 0.12, phase: () => 2 },
  pattern: () => (x, y) => ({ phase: 0, pale: 0, dark: y < 0.045 ? 1 : 0 }),
  coat: {
    furLength: 0.007, inkGrain: 0.2,
    // Everything is painted from the resting position, so the markings stay crisp up close.
    glsl: `vec3 p = vec3(vRest.xy, abs(vRest.z));
        float wob = .006 * sin(p.x * 34.) + .003 * sin(p.x * 83. + 1.);
        float band = .676 - .1 * p.x + wob, trunk = smoothstep(.255, .235, p.x) * smoothstep(-.3, -.27, p.x);
        float stripe = smoothstep(.005, -.005, abs(p.y - band) - .036 * smoothstep(-.31, -.2, p.x) * smoothstep(.27, .12, p.x)) * trunk;
        float under = smoothstep(.0, -.02, p.y - band) * max(trunk, smoothstep(.055, .035, p.z)) * step(p.x, .4);
        float rump = length((p.xy - vec2(-.575, .74)) / vec2(.115, .16));
        float inside = smoothstep(.075, .06, p.z) * smoothstep(.62, .56, p.y);
        float white = max(max(under, smoothstep(1.03, .97, rump)), inside);
        float edge = smoothstep(.09, .05, abs(rump - 1.1)) * smoothstep(.62, .68, p.y) * step(p.x, -.4);
        vec2 q = p.xy - vec2(.585, 1.215);
        float t = dot(q, vec2(.843, -.538)), h = dot(q, vec2(.538, .843)), onHead = step(.47, p.x) * step(1., p.y);
        float brow = onHead * smoothstep(.028, .036, t) * smoothstep(.003, .009, h) * smoothstep(.037, .03, h) * smoothstep(.012, .02, p.z);
        float cheek = onHead * smoothstep(.07, .085, t) * smoothstep(.23, .2, t) * smoothstep(.006, .001, h) * smoothstep(-.024, -.017, h);
        float chin = onHead * smoothstep(-.03, -.038, h) + onHead * smoothstep(.2, .22, t);
        float nose = onHead * smoothstep(.274, .284, t);
        float throat = step(.33, p.x) * step(p.y, 1.13) * smoothstep(-.055, -.085, dot(p.xy - vec2(.36, .86), vec2(-.84, .54)));
        white = clamp(max(white, max(max(brow, chin), throat)), 0., 1.);
        mark = max(max(stripe, edge), max(cheek, nose));
        if (vPhase > 1.) { mark = 1.; }
        vec3 tan = mix(vec3(.60, .32, .125), vec3(.42, .19, .065), smoothstep(.76, .9, p.y) * step(p.x, .4));
        tan = mix(tan, vec3(.36, .13, .045), onHead * smoothstep(.034, .05, h) * smoothstep(.05, .12, t));
        cream = mix(tan, vec3(.92, .86, .76), white);
        ink = vec3(.028, .018, .015);
        hoof = vec3(.03, .022, .02);`,
  },
  face: {
    eye: [0.655, 1.187, 0.66], eyeTilt: -0.45, lashes: true, nostril: [0.835, 1.078, 0.5], mouth: [0.83, 1.045],
    ears: { at: [0.55, 1.255, 0.042], scale: [0.72, 0.76, 0.8], tilt: 0.75, inner: [0.72, 0.52, 0.42], outer: [0.5, 0.25, 0.1] },
  },
  extras: addHorns,
  meal: berryMeal,
  hit: { size: [1.6, 1.6, 0.8], at: [0.1, 0.8, 0] },
  gait: {
    walk: { speed: 1.05, A: 0.32, duty: 0.62, off: { hL: 0, fL: 0.25, hR: 0.5, fR: 0.75 }, flex: 0.8 },
    run: { speed: 6.2, A: 0.7, duty: 0.3, off: { hL: 0, hR: 0.08, fL: 0.48, fR: 0.57 }, flex: 1.4 },
  },
  pose: {
    neckShare: [[1, 0.5], [0.95, 0.6]], look: 0.5,
    hop: 0.75, hopLegs: 0.3, // "pronking": bouncing on four straight legs
    run: { neck: -0.3, pump: 0.08, head: 0.2, rock: 0.1 },
    graze: { neck: -1.12, head: 1.15, pitch: -0.14, chew: 11, still: 1 },
    hello: { neck: 0.1 }, sleep: { neck: -0.45, head: -0.12 },
  },
};

export const createGazelle = (options) => createQuadruped(spec, options);

const fawn = babyOf(spec, {
  baby: { scale: 0.56, bones: { neck1: 0.86, head: 1.36 } },
  coat: { ...spec.coat, glsl: spec.coat.glsl.replace('vec3(.60, .32, .125)', 'vec3(.50, .27, .125)').replace('ink = vec3(.028, .018, .015)', 'ink = vec3(.085, .042, .025)') },
});

export const createGazelleBaby = (options) => createQuadruped(fawn, options);
