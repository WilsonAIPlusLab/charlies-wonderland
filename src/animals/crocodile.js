import * as THREE from 'three';
import { clamp, mix, smoothstep, smin, ellipsoid, limb } from '../lib/sdf.js';
import { babyOf, createQuadruped } from './quadruped.js';
import { fishMeal } from './meals.js';
import { sculpt } from './parts.js';

/* ---------- Sculpture ---------- */

const FRONT = [[0.42, 0.25, 0.17], [0.36, 0.2, 0.29], [0.43, 0.11, 0.345], [0.43, 0.05, 0.36], [0.53, 0.025, 0.385]];
const HIND = [[-0.5, 0.25, 0.16], [-0.38, 0.2, 0.3], [-0.52, 0.11, 0.36], [-0.5, 0.05, 0.37], [-0.38, 0.025, 0.395]];
const LIP = 0.245; // height of the mouth line
const wavy = (x) => LIP + 0.012 * Math.sin((x - 0.9) * 21) * smoothstep(0.9, 1.0, x); // a crocodile's smile is never straight

function body(x, y, z) {
  z = Math.abs(z);
  let d = ellipsoid(x, y, z, [0, 0.265, 0], [0.62, 0.165, 0.265]);
  d = smin(d, ellipsoid(x, y, z, [-0.48, 0.26, 0], [0.34, 0.15, 0.2]), 0.12);
  d = smin(d, ellipsoid(x, y, z, [0.5, 0.275, 0], [0.32, 0.145, 0.2]), 0.12);
  // the tail: strong and tall, thinner and thinner to its tip
  d = smin(d, limb(x, y, z, [-0.62, 0.25, 0], [-1.15, 0.16, 0], 0.145, 0.085, 1.25), 0.1);
  d = smin(d, limb(x, y, z, [-1.12, 0.165, 0], [-1.72, 0.07, 0], 0.088, 0.02, 1.7), 0.04);
  // flat head and a long upper jaw with a flat underside
  let h = ellipsoid(x, y, z, [0.84, 0.3, 0], [0.2, 0.1, 0.16]);
  let m = limb(x, y, z, [0.95, 0.275, 0], [1.42, 0.262, 0], 0.118, 0.066);
  m = Math.max(m, y - mix(0.355, 0.292, clamp((x - 0.9) / 0.5)));
  m = smin(m, ellipsoid(x, y, z, [1.42, 0.29, 0], [0.05, 0.032, 0.05]), 0.03);
  h = smin(h, m, 0.05);
  h = Math.max(h, (wavy(x) - y) * smoothstep(0.72, 0.8, x) - (1 - smoothstep(0.72, 0.8, x)));
  d = smin(d, h, 0.05);
  d = smin(d, ellipsoid(x, y, z, [0.88, 0.395, 0.078], [0.062, 0.042, 0.042]), 0.03); // eyes on top
  let f = limb(x, y, z, FRONT[0], FRONT[1], 0.085, 0.062);
  f = smin(f, limb(x, y, z, FRONT[1], FRONT[2], 0.06, 0.042), 0.03);
  f = smin(f, limb(x, y, z, FRONT[2], FRONT[3], 0.04, 0.036), 0.02);
  for (const a of [-0.45, -0.15, 0.15, 0.45]) f = smin(f, limb(x, y, z, FRONT[3], [0.43 + 0.13 * Math.cos(a + 0.2), 0.014, 0.36 + 0.13 * Math.sin(a + 0.2)], 0.026, 0.012), 0.012);
  let b = limb(x, y, z, HIND[0], HIND[1], 0.115, 0.08);
  b = smin(b, limb(x, y, z, HIND[1], HIND[2], 0.074, 0.045), 0.04);
  b = smin(b, limb(x, y, z, HIND[2], HIND[3], 0.042, 0.038), 0.02);
  for (const a of [-0.4, -0.13, 0.13, 0.4]) b = smin(b, limb(x, y, z, HIND[3], [-0.5 + 0.16 * Math.cos(a + 0.2), 0.014, 0.37 + 0.16 * Math.sin(a + 0.2)], 0.03, 0.013), 0.014);
  d = smin(d, smin(f, b, 0.02), 0.05);
  return Math.max(d, -y);
}

const jawShape = (x, y, z) => {
  let d = limb(x, y, z, [0.84, 0.225, 0], [1.4, 0.232, 0], 0.115, 0.058);
  d = smin(d, ellipsoid(x, y, z, [0.8, 0.21, 0], [0.12, 0.07, 0.13]), 0.05);
  d = Math.max(d, 0.175 + 0.02 * smoothstep(0.9, 1.4, x) - y);
  return Math.max(d, y - wavy(x) + 0.004);
};

function grow({ attach, weightsAt }) {
  attach(sculpt(jawShape, [0.62, 0.1, -0.17], [1.52, 0.29, 0.17], 0.013), 'jaw', (x, y) => ({ pale: smoothstep(wavy(x) - 0.012, wavy(x) - 0.006, y) * smoothstep(0.82, 0.88, x) || 0.5 * smoothstep(0.23, 0.19, y) }));
  // rows of bony plates along the back, meeting in a crest on the tail
  const plate = (x, z, size, tall) => {
    let y = 0.7; while (body(x, y, z) > 0 && y > 0.02) y -= 0.003;
    const n = new THREE.Vector3(0, 1, 0), e = 0.01; n.set(body(x + e, y, z) - body(x - e, y, z), body(x, y + e, z) - body(x, y - e, z), body(x, y, z + e) - body(x, y, z - e)).normalize();
    const g = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getY(i); p.setX(i, p.getX(i) - u * 0.35); p.setZ(i, p.getZ(i) * (1 - 0.6 * u * u)); }
    g.scale(size, tall, size * 0.62); g.computeVertexNormals();
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)).translate(x, y - 0.006, z);
    const w = weightsAt(x, y, z);
    attach(g, () => w, () => ({ phase: 1 }));
  };
  for (let x = 0.5; x > -0.66; x -= 0.083) for (const [i, z] of [0.032, 0.095, 0.155].entries()) for (const s of [1, -1]) if (i < 2 || Math.abs(x + 0.05) < 0.45) plate(x + (i % 2) * 0.04, z * s * (x > 0.35 ? 0.75 : 1), 0.044, 0.026 - i * 0.004);
  for (const [x, z] of [[0.62, 0.03], [0.62, 0.085], [0.56, 0.06]]) for (const s of [1, -1]) plate(x, z * s, 0.036, 0.026);
  for (let x = -0.72; x > -1.16; x -= 0.075) for (const s of [1, -1]) plate(x, s * mix(0.045, 0.02, (-0.72 - x) / 0.44), 0.042, 0.042);
  for (let x = -1.18; x > -1.66; x -= 0.066) plate(x, 0, 0.038, mix(0.062, 0.035, (-1.18 - x) / 0.5));
}

/* ---------- Teeth, nostrils ---------- */

function addMouth(head, J, { B, joint, baby }) {
  const K = joint('jaw'), ivory = new THREE.MeshStandardMaterial({ color: '#fff4d8', roughness: 0.35 }), dark = new THREE.MeshStandardMaterial({ color: '#17140d', roughness: 0.6 });
  const tooth = (parent, P, x, z, len, up) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(len * 0.3, len, 7).translate(0, len * 0.4, 0), ivory);
    m.position.set(x - P[0], wavy(x) - P[1], z); if (!up) m.rotation.x = Math.PI; m.rotation.z = up ? -0.06 : 0.06; parent.add(m);
  };
  const edge = (f, x) => { let z = 0.2; while (f(x, f === body ? wavy(x) + 0.008 : wavy(x) - 0.01, z) > 0 && z > 0) z -= 0.002; return z; };
  const n = baby ? 8 : 12;
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const x = 0.95 + (i / (n - 1)) * 0.5, long = 0.028 + 0.012 * Math.abs(Math.sin(i * 1.3));
    tooth(head, J, x, s * (edge(body, x) - 0.006), long, false);
    const q = x + 0.02; if (q < 1.45) tooth(B.jaw, K, q, s * (edge(jawShape, q) - 0.004), i === n - 3 ? 0.046 : long * 0.9, true); // the big lower tooth that always shows
  }
  const pink = new THREE.MeshStandardMaterial({ color: '#e79a8e', emissive: '#7a3a34', emissiveIntensity: 0.4, roughness: 0.5 });
  const roof = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10).scale(0.26, 0.01, 0.07), pink); roof.position.set(1.16 - J[0], LIP + 0.006 - J[1], 0); head.add(roof);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10).scale(0.22, 0.018, 0.058), pink); tongue.position.set(1.1 - K[0], LIP - 0.012 - K[1], 0); B.jaw.add(tongue);
  const throat = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14).scale(0.1, 0.045, 0.1), new THREE.MeshStandardMaterial({ color: '#8d4540', roughness: 0.7 })); throat.position.set(0.8 - J[0], 0.255 - J[1], 0); head.add(throat);
  for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.013, 0.008, 0.009), dark); m.position.set(1.435 - J[0], 0.319 - J[1], 0.022 * s); head.add(m); }
}

/* ---------- The crocodile ---------- */

const spec = {
  id: 'crocodile', size: 1.1, voice: 'rumble', tapTime: 2.2,
  body, bounds: [[-1.78, -0.03, -0.54], [1.52, 0.48, 0.54]], detail: 0.0165, soft: 0.028,
  front: FRONT, hind: HIND, legRadii: { front: [0.06, 0.04, 0.04], hind: [0.08, 0.05, 0.04, 0.04] },
  basks: 'beach', patch: 'beach', width: 0.36, radius: 1.3, lap: 8.9, bounce: 0.03, legLength: 0.3, hoof: [0.05, -0.05], belly: [0, 0.095], bite: [1.3, 0.25],
  spine: [
    ['hips', null, [-0.1, 0.26, 0], [-0.52, 0.26, 0], 0.16],
    ['chest', 'hips', [0.05, 0.265, 0], [0.42, 0.275, 0], 0.17],
    ['neck1', 'chest', [0.56, 0.28, 0], [0.72, 0.295, 0], 0.13, 0.05],
    ['head', 'neck1', [0.74, 0.3, 0], [1.42, 0.28, 0], 0.09, 0.04],
    ['jaw', 'head', [0.8, 0.24, 0], [1.42, 0.2, 0], null],
    ['swim1', 'hips', [-0.62, 0.25, 0], [-0.92, 0.2, 0], 0.12, 0.05],
    ['swim2', 'swim1', [-0.92, 0.2, 0], [-1.22, 0.155, 0], 0.08, 0.05],
    ['swim3', 'swim2', [-1.22, 0.155, 0], [-1.72, 0.07, 0], 0.045, 0.05],
  ],
  tail: { points: [[-0.6, 0.25], [-0.62, 0.25], [-0.9, 0.2], [-1.2, 0.15], [-1.7, 0.07]] },
  grow,
  pattern: () => (x, y, z, ny) => {
    const roof = x > 0.86 && ny < -0.7 && y > LIP - 0.03 && y < LIP + 0.03 ? 1 : 0;
    return { phase: 0.5 * smoothstep(0.3, 0.75, Math.sin(x * 15.5 + Math.sin(Math.abs(z) * 11) * 0.8)) * smoothstep(0.75, 0.55, x), dark: 0, pale: Math.max(roof, 0.95 * smoothstep(0.05, -0.75, ny) * smoothstep(0.5, 0.35, y) * smoothstep(0.03, 0.08, y), 0.5 * smoothstep(0.7, 0.9, x) * smoothstep(0.3, 0.25, y)) };
  },
  coat: {
    furLength: 0, inkGrain: 0.06,
    // small square scales, bigger ones on the sides, and a pale belly
    glsl: `vec2 cell = vec2(vRest.x * 34., (vRest.y * 1.3 + abs(vRest.z)) * 38.);
        cell.x += .5 * step(.5, fract(cell.y * .5));
        vec2 e = abs(fract(cell) - .5);
        float line = smoothstep(.36, .5, max(e.x, e.y));
        mark = clamp(vPhase, 0., 1.);
        cream = mix(vec3(.315, .325, .150), vec3(.80, .73, .50), vPale) * (1. - .3 * line);
        cream *= .93 + .14 * strand(vec3(floor(cell), 3.));
        ink = vec3(.150, .165, .080) * (1. - .22 * line);
        hoof = vec3(.05);`,
  },
  face: {
    eye: [0.9, 0.405, 0.62], eyeTilt: 0.1, eyeTurn: 0.35, iris: '#d8b02c', slit: 0.32, mouth: [1.44, 0.245], lashes: false,
  },
  extras: addMouth,
  animate({ B, S, time }) {
    // the whole body winds from side to side: gently on land, and to push itself along in the water
    const go = smoothstep(0.05, 0.6, S.speed), wet = smoothstep(0.1, 0.4, S.wet), a = S.wet > 0.2 ? time * (2.2 + S.speed * 2.4) : S.phase * Math.PI * 2, w = go * mix(0.1, 0.16, wet) + wet * 0.05;
    B.hips.rotation.y += Math.sin(a) * w * 0.6; B.neck1.rotation.y -= Math.sin(a) * w * 0.7;
    B.swim1.rotation.y = Math.sin(a - 0.9) * w * 1.6 + Math.sin(time * 0.5) * 0.05; B.swim2.rotation.y = Math.sin(a - 1.8) * w * 2.1 + Math.sin(time * 0.5 - 0.6) * 0.07; B.swim3.rotation.y = Math.sin(a - 2.7) * w * 2.6 + Math.sin(time * 0.5 - 1.2) * 0.1;
    for (const n of ['swim1', 'swim2', 'swim3']) B[n].rotation.z = -S.pitch * 0.33;
    // legs row out to the side on land, and fold back along the body when it floats
    for (const [s, sz] of [['L', -1], ['R', 1]]) for (const n of ['f1', 'h1']) { const r = B[n + s].rotation; r.y = mix(r.z * 0.8, -1.05, wet * (S.mode === 'splash' ? 0.3 : 1)) * sz * -1; r.x = -sz * 0.27 * S.lie; if (wet > 0.5) r.z *= 0.3; }
  },
  water: { dip: 0.24, floats: 0.27 },
  meal: fishMeal,
  hit: { size: [3.3, 0.7, 1.1], at: [-0.15, 0.3, 0] },
  gait: {
    walk: { speed: 0.6, A: 0.42, duty: 0.64, off: { hL: 0, fL: 0.45, hR: 0.5, fR: 0.95 }, flex: 0.45 },
    run: { speed: 3.0, A: 0.6, duty: 0.45, off: { hL: 0, fR: 0.05, hR: 0.5, fL: 0.55 }, flex: 0.7 },
  },
  pose: {
    neckShare: [[1, 0.55]], look: 0.22, hop: 0, hopLegs: 0, gape: 0.55,
    run: { neck: 0.05, pump: 0.03, head: 0.02, rock: 0.02 },
    graze: { neck: 0.06, head: 0.12, pitch: 0, yawn: 0.6, still: 0.8 },
    hello: { neck: 0.24, roar: 0.4 }, sleep: { neck: -0.05, head: 0 },
    lie: { f1: 0.1, f2: 0, f3: 0, h1: 0.1, h2: 0, h3: 0, h4: 0 },
  },
};

export const createCrocodile = (options) => createQuadruped(spec, options);

// Hatchlings: short snout, big eyes, bright bands.
const hatchling = babyOf(spec, {
  baby: { scale: 0.34, bones: { head: 1.3 } },
  water: { dip: 0.08, floats: 0.09 },
  coat: { ...spec.coat, glsl: spec.coat.glsl.replace('vec3(.315, .325, .150)', 'vec3(.50, .52, .20)').replace('vec3(.150, .165, .080)', 'vec3(.16, .17, .07)') },
});

export const createCrocodileBaby = (options) => createQuadruped(hatchling, options);
