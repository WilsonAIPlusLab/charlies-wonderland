import * as THREE from 'three';
import { clamp, mix, smoothstep, smin, ellipsoid, limb } from '../lib/sdf.js';
import { babyOf, createQuadruped } from './quadruped.js';
import { shrimpMeal } from './meals.js';
import { names, neckPoses, wings } from './birds.js';

/* ---------- Sculpture: only the soft parts; legs, beak and wings are fitted on ---------- */

const HIND = [[0, 0.74, 0.056], [-0.035, 0.38, 0.056], [0, 0.03, 0.056], [0, 0.03, 0.056], [0.06, 0.01, 0.056]];
// the S of the neck, from the chest up to the back of the head
const NECK = [[0.25, 0.87], [0.4, 0.9], [0.46, 1.02], [0.38, 1.16], [0.28, 1.28], [0.27, 1.41], [0.34, 1.51], [0.42, 1.52]];
const curve = new THREE.CatmullRomCurve3(NECK.slice(0, 7).map(([x, y]) => new THREE.Vector3(x, y, 0))).getSpacedPoints(26).map((p) => [p.x, p.y, 0]);

function body(x, y, z) {
  z = Math.abs(z);
  let d = ellipsoid(x, y, z, [0.02, 0.8, 0], [0.26, 0.15, 0.135]);
  d = smin(d, ellipsoid(x, y, z, [0.15, 0.825, 0], [0.155, 0.13, 0.115]), 0.06);
  d = smin(d, limb(x, y, z, [-0.14, 0.825, 0], [-0.33, 0.79, 0], 0.095, 0.028), 0.07);
  d = smin(d, limb(x, y, z, [0, 0.73, 0.056], [-0.018, 0.585, 0.056], 0.056, 0.02), 0.05);
  let n = 9;
  for (let i = 0; i < 26; i++) n = Math.min(n, limb(x, y, z, curve[i], curve[i + 1], mix(0.054, 0.031, Math.min(1, i / 17)), mix(0.054, 0.031, Math.min(1, (i + 1) / 17))));
  d = smin(d, n, 0.09);
  d = smin(d, ellipsoid(x, y, z, [0.4, 1.517, 0], [0.066, 0.049, 0.041]), 0.03);
  // the top of the famous bent beak
  let b = limb(x, y, z, [0.44, 1.512, 0], [0.503, 1.487, 0], 0.029, 0.023);
  b = smin(b, limb(x, y, z, [0.503, 1.487, 0], [0.53, 1.43, 0], 0.023, 0.01), 0.02);
  return smin(d, b, 0.015);
}

/* ---------- Neck poses, as the angle each piece points at and how far it has turned round ---------- */

const posed = neckPoses(NECK), Y = new THREE.Vector3(0, 1, 0), Q = () => new THREE.Quaternion();
const FLY = posed([[22], [30], [28], [20], [14], [8], [0]]);
const TUCK = posed([[28], [80, 0.5], [22, 1.9], [0, 2.7], [-14, 2.95], [-22, 3], [-14, 3]]); // asleep, head laid on its back
const PROUD = posed([[45], [80], [100], [100], [88], [70], [14]]);

/* ---------- Wings ---------- */

const ROWS = [ // feathers, length inner and outer, width, colour, chick's colour, how much of it shows when folded
  [13, 0.27, 0.36, 0.058, '#15100f', '#4b4745', 0.56],
  [11, 0.2, 0.2, 0.062, '#f2664f', '#8f8a86', 1.55],
  [10, 0.12, 0.11, 0.066, '#fb9c8f', '#a9a49f', 1.4],
];
const addWings = wings({ rows: ROWS, at: [0.15, 0.845, 0.112] });

function animate({ B, S, time, dt, damp, extra: w }) {
  const flapping = S.mode === 'hop' || S.run > 0.3 || S.mode === 'splash', salute = (S.mode === 'hello' && S.t < S.dur - 0.4) || S.flaunt;
  w.open = damp(w.open, flapping || salute ? 1 : 0, 7, dt);
  w.flap = damp(w.flap, flapping ? 0.25 + 0.75 * Math.sin(time * 15) : 0.35, flapping ? 30 : 6, dt);
  w.pose(smoothstep(0, 1, w.open), w.flap);
  const m = damp(w.magic, S.magic ? 1 : 0, 3, dt);
  if (m > 0.01 || w.magic > 0.01) w.paint(m < 0.012 ? 0 : m, time);
  w.magic = m;
  const calm = S.speed < 0.2;
  w.tuck = damp(w.tuck, S.mode === 'sleep' && calm ? 1 : 0, 2.5, dt);
  w.fly = damp(w.fly, S.run > 0.4 ? 1 : 0, 4, dt);
  w.proud = damp(w.proud, salute || S.mode === 'splash' || S.mode === 'hop' ? 1 : 0, 6, dt);
  names.forEach((n, i) => {
    const q = B[n].quaternion;
    if (w.proud > 0.01) { q.slerp(PROUD[i], w.proud); if (n === 'head') q.multiply(Q().setFromAxisAngle(Y, Math.sin(time * 9) * 0.7 * w.proud)); } // flamingos wag their heads when they dance
    if (w.fly > 0.01) q.slerp(FLY[i], w.fly);
    if (w.tuck > 0.01) q.slerp(TUCK[i], w.tuck);
  });
}

/* ---------- Legs, webbed feet, lower beak and tail ---------- */

function grow({ attach }) {
  const leg = () => ({ dark: 1 });
  const rod = (a, b, r0, r1) => {
    const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), g = new THREE.CylinderGeometry(r1, r0, d.length(), 10, 4).translate(0, d.length() / 2, 0);
    return g.applyQuaternion(Q().setFromUnitVectors(Y, d.normalize())).translate(...a);
  };
  for (const [side, s] of [['L', -1], ['R', 1]]) {
    const [hip, ankle, toe] = HIND.map(([x, y, z]) => [x, y, z * s]);
    attach(rod([mix(hip[0], ankle[0], 0.35), mix(hip[1], ankle[1], 0.35), hip[2]], ankle, 0.017, 0.0115), 'h1' + side, leg);
    attach(new THREE.SphereGeometry(1, 14, 10).scale(0.0165, 0.024, 0.0165).translate(...ankle), 'h1' + side, leg);
    attach(rod(ankle, toe, 0.0115, 0.0105), 'h2' + side, leg);
    // three toes with skin between them
    const foot = new THREE.CylinderGeometry(1, 1, 1, 24, 1), p = foot.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i)), front = Math.max(0, Math.cos(a)), reach = r * (0.018 + 0.088 * front ** 0.6 * (0.84 + 0.16 * Math.cos(a * 6.4)));
      p.setXYZ(i, toe[0] + Math.cos(a) * reach, p.getY(i) > 0 ? 0.012 * (1 - reach * 7) + 0.004 : 0, toe[2] + Math.sin(a) * reach * 0.95);
    }
    foot.computeVertexNormals();
    attach(foot, 'h3' + side, leg);
    attach(new THREE.SphereGeometry(0.0145, 12, 10).translate(...toe), 'h3' + side, leg);
  }
  const c = new THREE.CatmullRomCurve3([[0.43, 1.489], [0.475, 1.471], [0.502, 1.44], [0.514, 1.41]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const jaw = new THREE.TubeGeometry(c, 16, 1, 10), p = jaw.attributes.position, v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 11) / 16;
    c.getPointAt(t, q); v.fromBufferAttribute(p, i).sub(q).multiplyScalar(0.0165 * (1.02 - t) ** 0.45).add(q);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  jaw.computeVertexNormals();
  attach(jaw, 'jaw', (x, y) => beak(x, y));
  for (let i = -2; i <= 2; i++) attach(new THREE.SphereGeometry(1, 10, 8).scale(0.085, 0.007, 0.022).translate(-0.05, 0, 0).rotateZ(0.22).rotateY(i * 0.2).translate(-0.29, 0.8 - Math.abs(i) * 0.006, i * 0.009), 'tail1', () => ({ phase: 1 }));
}
// pale beak with a black tip
function beak(x, y) {
  const t = (x - 0.45) * 0.45 - (y - 1.5) * 0.9;
  return { pale: smoothstep(0.448, 0.456, x), dark: smoothstep(0.036, 0.042, t) };
}

/* ---------- The flamingo ---------- */

const bend = [-0.72, -1.17, -1.24, -0.39, 0.44, 0.46], yaw = [0.55, 0.12, 0.1, 0.1, 0.1, 0.1];
const spec = {
  id: 'flamingo', size: 0.5, voice: 'honk', biped: true, oneLeg: true,
  body, bounds: [[-0.42, 0.52, -0.2], [0.58, 1.6, 0.2]], detail: 0.0078, soft: 0.012,
  hind: HIND, legRadii: { hind: [0.022, 0.01, 0.01, 0.01] },
  width: 0.17, radius: 0.5, lap: 6.3, legLength: 0.7, hoof: [0, -0.03], bounce: 0.12, tapTime: 1.8,
  spine: [
    ['hips', null, [0, 0.79, 0], [-0.22, 0.81, 0], 0.12],
    ['chest', 'hips', [0.04, 0.8, 0], [0.19, 0.835, 0], 0.115],
    ...names.slice(0, 6).map((n, i) => [n, i ? names[i - 1] : 'chest', [...NECK[i], 0], [...NECK[i + 1], 0], mix(0.05, 0.03, i / 5), 0.02]),
    ['head', 'neck6', [...NECK[6], 0], [0.5, 1.49, 0], 0.036],
    ['jaw', 'head', [0.435, 1.487, 0], [0.5, 1.44, 0], null],
  ],
  tail: { points: [[-0.27, 0.8], [-0.28, 0.8], [-0.32, 0.79], [-0.35, 0.78], [-0.38, 0.77]] },
  pattern: () => (x, y) => (x > 0.44 && y > 1.38 ? { phase: 0, ...beak(x, y) } : { phase: 0, dark: 0, pale: 0 }),
  coat: {
    furLength: 0.007, inkGrain: 0.1,
    glsl: `mark = 1.;
        float blush = clamp(smoothstep(.95, 1.45, vRest.y) * .75 + smoothstep(.74, .62, vRest.y) * .5 + vPhase * .5, 0., 1.);
        ink = mix(vec3(.94, .40, .40), vec3(.92, .19, .185), blush);
        cream = vec3(.93, .74, .68);
        hoof = vRest.y > 1. ? vec3(.02, .016, .016) : mix(vec3(.80, .20, .19), vec3(.62, .10, .11), smoothstep(.06, .0, abs(vRest.y - .38)));`,
  },
  face: { eye: [0.413, 1.527, 0.4], eyeTilt: -0.2, iris: '#f4d14b', mouth: [0.522, 1.418] },
  grow, extras: addWings, animate,
  meal: shrimpMeal,
  water: { dance: true, shallows: true },
  hit: { size: [1.05, 1.7, 0.85], at: [0.1, 0.85, 0] },
  gait: {
    walk: { speed: 0.75, A: 0.34, duty: 0.6, off: { hL: 0, hR: 0.5 }, flex: 1 },
    run: { speed: 3.4, A: 0.6, duty: 0.42, off: { hL: 0, hR: 0.5 }, flex: 1.1 },
  },
  pose: {
    neckShare: bend.map((b, i) => [b, yaw[i]]), look: 0.6, hop: 0.42,
    run: { neck: 0, pump: 0, head: 0, rock: 0.03 },
    // reach for the ground, or only as far as the water when wading
    graze: { neck: (deep) => clamp(1.04 - deep * 0.62, 0.5, 1.04), head: -0.12, pitch: -0.35, chew: 20, still: 0.4 },
    hello: { neck: 0 }, sleep: { neck: 0, head: 0 },
  },
};

export const createFlamingo = (options) => createQuadruped(spec, options);

// Chicks are fluffy and grey; the pink comes later, from their food.
const chick = babyOf(spec, {
  baby: { scale: 0.5, bones: { neck1: 0.8, head: 1.5 } },
  water: { dance: true, floats: 0.36 },
  coat: { ...spec.coat, furLength: 0.013, glsl: spec.coat.glsl
    .replace('vec3(.94, .40, .40)', 'vec3(.58, .54, .51)').replace('vec3(.92, .19, .185)', 'vec3(.70, .66, .62)')
    .replace('vec3(.93, .74, .68)', 'vec3(.42, .39, .38)').replace('vec3(.80, .20, .19)', 'vec3(.17, .15, .15)').replace('vec3(.62, .10, .11)', 'vec3(.12, .10, .10)') },
});

export const createFlamingoBaby = (options) => createQuadruped(chick, options);
