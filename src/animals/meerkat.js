import * as THREE from 'three';
import { smoothstep, smin, ellipsoid, limb } from '../lib/sdf.js';
import { babyOf, createQuadruped } from './quadruped.js';
import { beetleMeal } from './meals.js';

// Sculpted at twice the size it has in the zoo, where it is drawn a little bigger than life so that small eyes can find it.

/* ---------- Sculpture ---------- */

const FRONT = [[0.34, 0.41, 0.085], [0.31, 0.27, 0.1], [0.34, 0.15, 0.095], [0.35, 0.05, 0.095], [0.42, 0.025, 0.095]];
const HIND = [[-0.36, 0.38, 0.085], [-0.24, 0.24, 0.115], [-0.42, 0.13, 0.105], [-0.37, 0.05, 0.105], [-0.24, 0.025, 0.105]];

function body(x, y, z) {
  z = Math.abs(z);
  let d = ellipsoid(x, y, z, [-0.3, 0.4, 0], [0.21, 0.155, 0.145]);
  d = smin(d, ellipsoid(x, y, z, [-0.02, 0.395, 0], [0.34, 0.135, 0.128]), 0.1);
  d = smin(d, ellipsoid(x, y, z, [0.3, 0.425, 0], [0.2, 0.14, 0.128]), 0.1);
  d = smin(d, limb(x, y, z, [0.4, 0.46, 0], [0.64, 0.68, 0], 0.105, 0.09), 0.09);
  // round head, short pointed nose
  let h = ellipsoid(x, y, z, [0.7, 0.745, 0], [0.135, 0.115, 0.118]);
  h = smin(h, limb(x, y, z, [0.78, 0.735, 0], [0.945, 0.695, 0], 0.068, 0.027), 0.06);
  h = smin(h, ellipsoid(x, y, z, [0.75, 0.7, 0.055], [0.08, 0.06, 0.05]), 0.04);
  d = smin(d, h, 0.06);
  let f = limb(x, y, z, FRONT[0], FRONT[1], 0.052, 0.043);
  f = smin(f, limb(x, y, z, FRONT[1], FRONT[2], 0.044, 0.034), 0.03);
  f = smin(f, limb(x, y, z, FRONT[2], FRONT[3], 0.032, 0.03), 0.02);
  f = smin(f, ellipsoid(x, y, z, [0.395, 0.028, 0.095], [0.07, 0.03, 0.038]), 0.025);
  let b = limb(x, y, z, HIND[0], HIND[1], 0.105, 0.065);
  b = smin(b, limb(x, y, z, HIND[1], HIND[2], 0.058, 0.034), 0.04);
  b = smin(b, limb(x, y, z, HIND[2], HIND[3], 0.032, 0.03), 0.02);
  b = smin(b, ellipsoid(x, y, z, [-0.29, 0.028, 0.105], [0.1, 0.03, 0.038]), 0.025);
  d = smin(d, smin(f, b, 0.02), 0.05);
  return Math.max(d, -y);
}

const JAW = new THREE.SphereGeometry(1, 18, 12).scale(0.075, 0.02, 0.034).rotateZ(-0.2).translate(0.865, 0.672, 0);
function grow({ attach }) {
  attach(JAW, 'jaw', () => ({ pale: 1 }));
  // long claws for digging
  for (const [bone, P, x] of [['f3', FRONT[4], 0.045], ['h4', HIND[4], 0.045]]) for (const s of [1, -1]) for (let i = 0; i < 4; i++)
    attach(new THREE.ConeGeometry(0.0075, 0.055, 6).rotateZ(-Math.PI / 2 - 0.35).translate(P[0] + x, 0.02, s * P[2] + (i - 1.5) * 0.017), bone + (s > 0 ? 'R' : 'L'), () => ({ dark: 1 }));
}

function addFace(head, J) {
  let nose = 0.9; while (body(nose, 0.7, 0) < 0) nose += 0.002;
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12).scale(0.018, 0.017, 0.022), new THREE.MeshStandardMaterial({ color: '#1d1210', roughness: 0.3 }));
  m.position.set(nose - J[0], 0.703 - J[1], 0); head.add(m);
}

/* ---------- The meerkat ---------- */

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

const spec = {
  id: 'meerkat', size: 0.75, scale: 0.52, voice: 'chirp',
  body, bounds: [[-0.6, -0.03, -0.2], [1.02, 0.92, 0.2]], detail: 0.011, soft: 0.02,
  front: FRONT, hind: HIND, legRadii: { front: [0.05, 0.032, 0.032], hind: [0.08, 0.045, 0.032, 0.032] },
  basks: 'lookout', patch: 'lookout', digsAt: 'sand', width: 0.17, radius: 0.72, lap: 7.6, legLength: 0.36, hoof: [0.03, -0.05], belly: [0, 0.27],
  spine: [
    ['hips', null, [-0.14, 0.4, 0], [-0.36, 0.4, 0], 0.13],
    ['chest', 'hips', [0.02, 0.4, 0], [0.32, 0.42, 0], 0.125],
    ['neck1', 'chest', [0.42, 0.48, 0], [0.56, 0.61, 0], 0.09, 0.04],
    ['head', 'neck1', [0.6, 0.66, 0], [0.88, 0.71, 0], 0.08, 0.035],
    ['jaw', 'head', [0.74, 0.69, 0], [0.92, 0.67, 0], null],
  ],
  tail: { points: [[-0.46, 0.42], [-0.52, 0.41], [-0.72, 0.31], [-0.92, 0.18], [-1.12, 0.07]], radius: [0.044, 0.012], brush: 0, phase: (y) => smoothstep(0.15, 0.1, y) },
  grow,
  pattern: () => (x, y, z, ny) => {
    const Z2 = Math.abs(z), eye = Math.hypot((x - 0.785) / 1.25, y - 0.77) , face = smoothstep(0.66, 0.74, x) * smoothstep(0.62, 0.66, y);
    // the famous dark patches round the eyes, and broken bands across the back
    const patch = smoothstep(0.05, 0.036, eye) * smoothstep(0.03, 0.05, Z2);
    const bands = smoothstep(0.35, 0.85, Math.sin(x * 62 + Math.sin(z * 30) * 0.7)) * smoothstep(0.39, 0.46, y) * smoothstep(0.24, 0.12, x) * (0.6 + 0.4 * Math.sin(z * 55 + x * 20)) * 0.6;
    const snout = smoothstep(0.9, 0.94, x) * 0.8;
    return { phase: Math.max(patch, snout, bands), dark: 0, pale: patch > 0.2 ? 0 : Math.max(face * 0.75, 0.85 * smoothstep(-0.25, -0.8, ny) * smoothstep(0.2, 0.28, y), smoothstep(0.42, 0.34, y) * smoothstep(0.25, 0.4, x) * 0.6) };
  },
  coat: {
    furLength: 0.017, inkGrain: 0.15,
    glsl: `mark = clamp(vPhase, 0., 1.);
        cream = mix(vec3(.62, .42, .245), vec3(.93, .84, .70), vPale);
        cream = mix(cream, vec3(.56, .35, .19), .35 * smoothstep(.35, .5, vRest.y) * step(vRest.x, .4));
        ink = vec3(.085, .05, .035);
        hoof = vec3(.05, .035, .03);`,
  },
  face: {
    eye: [0.79, 0.77, 0.68], eyeTilt: 0.05, eyeTurn: 0.55, iris: '#8a4d1c', mouth: [0.92, 0.672],
    ears: { at: [0.655, 0.735, 0.108], scale: [0.62, 0.32, 1], tilt: 0.75, inner: [0.09, 0.055, 0.04], outer: [0.13, 0.08, 0.055] },
  },
  extras: addFace,
  animate({ B, S, time }) {
    // whatever the body does, the head stays level and turns about the vertical
    const over = S.pitch + S.neck;
    B.neck1.rotation.set(0, 0, S.neck);
    B.head.quaternion.setFromAxisAngle(Z, -over).multiply(qa.setFromAxisAngle(Y, S.look * 1.15)).multiply(qb.setFromAxisAngle(Z, over + S.head));
    // standing up, the tail is a third leg
    const u = S.up, sway = Math.sin(time * 1.4) * 0.12;
    B.tail1.rotation.z += -0.55 * u; B.tail2.rotation.z += -0.45 * u; B.tail3.rotation.z += -0.3 * u;
    B.tail1.rotation.x *= 1 - 0.7 * u; B.tail2.rotation.x = B.tail2.rotation.x * (1 - 0.7 * u) + sway * u * 0.4;
    if (S.run > 0.1) { B.tail1.rotation.z -= S.run * 0.5; }
  },
  meal: beetleMeal,
  hit: { size: [1.7, 1.5, 0.9], at: [0.05, 0.65, 0] },
  gait: {
    walk: { speed: 0.8, A: 0.34, duty: 0.6, off: { hL: 0, fL: 0.25, hR: 0.5, fR: 0.75 }, flex: 0.8 },
    run: { speed: 3.4, A: 0.62, duty: 0.4, off: { hL: 0, hR: 0.08, fL: 0.5, fR: 0.6 }, flex: 1.2 },
  },
  pose: {
    neckShare: [[1, 0]], look: 0.6, hop: 0.24,
    run: { neck: -0.3, pump: 0.06, head: 0.25, rock: 0.14 },
    graze: { neck: -1.05, head: 0.35, pitch: -0.18, chew: 12, still: 0.7 }, drink: { neck: -1.1, head: 0.4, pitch: -0.2 },
    sentry: { pitch: 1.28, neck: -0.42, head: -0.8, f1: 0.3, f2: 0.4, f3: -1.2 },
    hello: { neck: 0.05 }, sleep: { neck: -0.75, head: -0.2 },
    lie: { f1: 1.2, f2: -0.6, f3: -0.4, h1: 0.9, h2: -1.4, h3: 1.4, h4: -0.8 },
  },
};

export const createMeerkat = (options) => createQuadruped(spec, options);

// Pups are paler and fluffier, with a big head.
const pup = babyOf(spec, {
  baby: { scale: 0.29, bones: { head: 1.25 } },
  coat: { ...spec.coat, furLength: 0.024, glsl: spec.coat.glsl.replace('vec3(.62, .42, .245)', 'vec3(.74, .55, .36)').replace('mark = clamp(vPhase, 0., 1.);', 'mark = clamp(vPhase, 0., 1.) * mix(.75, 1., step(.6, vRest.x));') },
});

export const createMeerkatBaby = (options) => createQuadruped(pup, options);
