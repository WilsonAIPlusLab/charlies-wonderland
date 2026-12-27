import * as THREE from 'three';
import { mix, smoothstep, smin, ellipsoid, limb } from '../lib/sdf.js';
import { babyOf, createQuadruped } from './quadruped.js';
import { peckMeal } from './meals.js';
import { names, neckPoses, restAngles, wings } from './birds.js';

/* ---------- Sculpture ---------- */

const HIND = [[0, 1.05, 0.15], [-0.1, 0.52, 0.14], [0, 0.07, 0.13], [0, 0.07, 0.13], [0.2, 0.03, 0.13]];
const NECK = [[0.4, 1.34], [0.535, 1.45], [0.575, 1.64], [0.56, 1.84], [0.55, 2.03], [0.575, 2.2], [0.64, 2.3], [0.74, 2.3]];
const curve = new THREE.CatmullRomCurve3(NECK.slice(0, 7).map(([x, y]) => new THREE.Vector3(x, y, 0))).getSpacedPoints(26).map((p) => [p.x, p.y, 0]);
const thick = (t) => mix(0.085, 0.04, smoothstep(0, 0.55, t));

function trunk(x, y, z) {
  let d = ellipsoid(x, y, z, [0, 1.24, 0], [0.54, 0.33, 0.3]);
  d = smin(d, ellipsoid(x, y, z, [0.28, 1.27, 0], [0.26, 0.25, 0.22]), 0.12);
  return smin(d, limb(x, y, z, [-0.36, 1.31, 0], [-0.6, 1.33, 0], 0.2, 0.1), 0.12);
}
function legs(x, y, z) {
  let d = limb(x, y, z, [0.02, 1.08, 0.15], [0.05, 0.86, 0.155], 0.17, 0.125);
  d = smin(d, limb(x, y, z, [0.05, 0.86, 0.155], HIND[1], 0.118, 0.043), 0.05);
  d = smin(d, ellipsoid(x, y, z, HIND[1], [0.055, 0.062, 0.05]), 0.03);
  d = smin(d, limb(x, y, z, HIND[1], HIND[2], 0.038, 0.033), 0.03);
  // two toes: a big one in front and a small one outside
  d = smin(d, limb(x, y, z, [0, 0.05, 0.13], [0.19, 0.034, 0.125], 0.042, 0.032), 0.03);
  return smin(d, limb(x, y, z, [0, 0.04, 0.14], [0.1, 0.026, 0.205], 0.03, 0.023), 0.02);
}
function neck(x, y, z) {
  let d = 9;
  for (let i = 0; i < 26; i++) d = Math.min(d, limb(x, y, z, curve[i], curve[i + 1], thick(i / 26), thick((i + 1) / 26)));
  d = smin(d, ellipsoid(x, y, z, [0.68, 2.315, 0], [0.088, 0.058, 0.055]), 0.05);
  return smin(d, limb(x, y, z, [0.74, 2.302, 0], [0.855, 2.278, 0], 0.035, 0.021, 0.8), 0.025); // the wide, flat beak
}
function body(x, y, z) {
  z = Math.abs(z);
  return smin(smin(trunk(x, y, z), legs(x, y, z), 0.05), neck(x, y, z), 0.1);
}

// phase: how far down the neck (0 at the head, 1 at the body), or 2 for white plumes. pale: bare skin.
function paint(x, y, z) {
  z = Math.abs(z);
  let best = 9, t = 0;
  for (let i = 0; i <= 26; i++) { const d = Math.hypot(x - curve[i][0], y - curve[i][1], z); if (d < best) { best = d; t = i / 26; } }
  const up = y > 1.4 && x > 0.4, phase = up ? 1 - t : 1;
  const bare = up ? smoothstep(0.1, 0.17, t) : smoothstep(0.02, -0.02, legs(x, y, z) - trunk(x, y, z) + 0.01) * smoothstep(1.02, 0.96, y);
  const beak = y > 2.2 ? smoothstep(0.752, 0.764, x) : 0;
  return { phase, pale: bare, dark: Math.max(beak, y < 0.09 ? smoothstep(0.19, 0.205, x) : 0) };
}

/* ---------- Plumes ---------- */

// A soft feather one unit long, drooping at the tip, with a frilly edge.
function plume(droop) {
  const g = new THREE.SphereGeometry(1, 20, 12).scale(0.5, 0.05, 0.5).translate(-0.47, 0, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setXYZ(i, x, p.getY(i) - droop * x * x, z * (1 + 0.13 * Math.sin(x * 46)) * (0.8 - 0.35 * x));
  }
  g.computeVertexNormals();
  return g;
}
const addWings = wings({
  at: [0.22, 1.33, 0.3], scale: 1.9, feather: plume(0.9), hug: -0.09,
  rows: [
    [14, 0.26, 0.34, 0.075, '#f4eee2', '#a88a60', 1.22],
    [12, 0.22, 0.21, 0.075, '#1a1615', '#b3946c', 1.2],
    [10, 0.14, 0.13, 0.08, '#241f1d', '#b89a72', 1.45],
  ],
});

function grow({ attach, tuft, weightsAt, rnd, body: { positions: p, normals: n } }) {
  // a shaggy coat of long loose feathers
  const spots = [];
  for (let i = 0; i < p.length; i += 3) if (trunk(p[i], p[i + 1], Math.abs(p[i + 2])) < 0.012 && p[i] < 0.42) spots.push(i);
  for (let k = 0; k < 760; k++) {
    const i = spots[Math.floor((rnd() + 0.5) * spots.length) % spots.length], b = [p[i], p[i + 1], p[i + 2]], q = [n[i], n[i + 1], n[i + 2]];
    const d = new THREE.Vector3(-0.85 + rnd() * 0.3, -0.5 + rnd() * 0.3, rnd() * 0.3).addScaledVector(new THREE.Vector3(...q), 0.28).normalize();
    const side = new THREE.Vector3().crossVectors(d, new THREE.Vector3(...q)).normalize();
    if (side.lengthSq() > 0.5) tuft(b, d.toArray(), side.toArray(), 0.15 + rnd() * 0.06, 0.017, 1, 0, 0, weightsAt(...b));
  }
  // the big white tail
  const M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YZX');
  for (let k = 0; k < 22; k++) {
    const yaw = rnd() * 1.5, up = 0.35 - (k % 4) * 0.27 + rnd() * 0.15, len = 0.42 + rnd() * 0.12;
    const g = plume(0.55).scale(len, len * 0.8, 0.16).applyMatrix4(M.makeRotationFromEuler(E.set(0, yaw, -up))).translate(-0.55, 1.35 - (k % 4) * 0.035, -Math.sin(yaw) * -0.06);
    attach(g, 'tail1', () => ({ phase: 2 }));
  }
  const horn = () => ({ dark: 1 });
  attach(new THREE.SphereGeometry(1, 18, 12).scale(0.066, 0.011, 0.031).rotateZ(-0.2).translate(0.795, 2.262, 0), 'jaw', horn);
  for (const [side, s] of [['L', -1], ['R', 1]]) attach(new THREE.ConeGeometry(0.024, 0.075, 12).rotateZ(-Math.PI / 2 - 0.15).translate(0.24, 0.03, 0.125 * s), 'h4' + side, horn);
}

/* ---------- Moves ---------- */

const posed = neckPoses(NECK), X = new THREE.Vector3(1, 0, 0), turn = new THREE.Quaternion();
const SWAY = posed([[70], [100], [112], [112], [100], [80], [10]]); // leaning back to dance
const REST = posed([[-20], [-46], [-36], [-8], [0], [0], [0]]); // asleep, neck along the ground
const LEAN = posed([[36], [58], [72], [80], [76], [48], [-8]]); // running

function animate({ B, S, time, dt, damp, extra: w, uniforms, baby }) {
  const dance = S.mode === 'hop', boom = S.mode === 'hello' && S.t < S.dur - 0.3, calm = S.speed < 0.2;
  // half open for balance when running, wide and see-sawing when dancing
  const flutter = S.mode === 'idle' && Math.sin(time * 0.6) > 0.93 ? 0.35 : 0;
  w.open = damp(w.open, dance ? 1 : S.run > 0.3 ? 0.7 : boom ? 0.3 : flutter, 6, dt);
  w.flap = damp(w.flap, dance ? 0.45 + (baby ? 0.5 * Math.sin(time * 16) : 0) : S.run > 0.3 ? 0.18 + 0.12 * Math.sin(time * 9) : 0.1, dance && baby ? 30 : 6, dt);
  w.tilt = damp(w.tilt ?? 0, dance && !baby ? Math.sin(S.t * 4.2) * 0.6 : 0, 9, dt);
  w.pose(smoothstep(0, 1, w.open), w.flap, w.tilt);
  const m = damp(w.magic, S.magic ? 1 : 0, 3, dt);
  if (m > 0.01 || w.magic > 0.01) w.paint(m < 0.012 ? 0 : m, time);
  w.magic = m;
  w.proud = damp(w.proud, dance && !baby && S.t > 0.4 && S.t < S.dur - 0.6 ? 1 : 0, 4, dt);
  w.tuck = damp(w.tuck, S.mode === 'sleep' && calm ? 1 : 0, 2.2, dt);
  w.fly = damp(w.fly, S.run > 0.4 ? 1 : 0, 4, dt);
  names.forEach((n, i) => {
    const q = B[n].quaternion;
    if (w.proud > 0.01) { q.slerp(SWAY[i], w.proud); if (i < 5) q.premultiply(turn.setFromAxisAngle(X, Math.sin(S.t * 4.2 - i * 0.25) * 0.17 * w.proud)); }
    if (w.fly > 0.01) q.slerp(LEAN[i], w.fly);
    if (w.tuck > 0.01) q.slerp(REST[i], w.tuck);
  });
  // booming: the neck fills with air, beak shut
  uniforms.uBoom.value = damp(uniforms.uBoom.value, boom && !baby ? 0.75 + 0.25 * Math.sin(S.t * 14) : 0, 7, dt);
  if (boom && !baby) B.jaw.rotation.z = 0;
  if (S.mode !== 'treat') uniforms.uGulp.value = -1;
}

/* ---------- The ostrich ---------- */

// how far each joint turns to bring the beak to the ground
const rest = restAngles(NECK), DOWN = [8, -22, -40, -48, -52, -52, -46].map((d, i) => (d * Math.PI) / 180 - rest[i]);
const bend = DOWN.map((d, i) => d - (i ? DOWN[i - 1] : 0)), yaw = [0.35, 0.12, 0.12, 0.12, 0.12, 0.12];

const spec = {
  id: 'ostrich', size: 1, voice: 'boom', biped: true,
  body, bounds: [[-0.78, -0.03, -0.38], [0.92, 2.42, 0.38]], detail: 0.0125, soft: 0.022,
  hind: HIND, legRadii: { hind: [0.1, 0.036, 0.034, 0.03] },
  width: 0.34, radius: 0.85, lap: 7.6, legLength: 1.02, hoof: [0.05, -0.07], belly: [0, 0.96], bounce: 0.12, tapTime: 4.6,
  spine: [
    ['hips', null, [0, 1.22, 0], [-0.45, 1.3, 0], 0.27],
    ['chest', 'hips', [0.08, 1.24, 0], [0.3, 1.27, 0], 0.24],
    ...names.slice(0, 6).map((n, i) => [n, i ? names[i - 1] : 'chest', [...NECK[i], 0], [...NECK[i + 1], 0], mix(0.075, 0.04, Math.min(1, i / 3)), 0.03]),
    ['head', 'neck6', [...NECK[6], 0], [0.84, 2.28, 0], 0.045],
    ['jaw', 'head', [0.735, 2.276, 0], [0.84, 2.25, 0], null],
  ],
  tail: { points: [[-0.55, 1.34], [-0.55, 1.34], [-0.7, 1.32], [-0.8, 1.3], [-0.9, 1.28]] },
  pattern: () => paint,
  coat: {
    furLength: 0.05, inkGrain: 0.25,
    thick: '1. - .93 * aPale', // bare neck and legs
    // food sliding down, and the neck swelling to boom
    swell: '(exp(-pow((aPhase - uGulp) / .06, 2.)) * .034 + uBoom * .05 * smoothstep(.12, .4, aPhase)) * smoothstep(1., .86, aPhase) * (1. - aDark)',
    glsl: `mark = 1.;
        float skin = vRest.y > 1.4 ? 1. : 0.;
        ink = mix(vec3(.022, .018, .017), vec3(1.08, .98, .80), max(smoothstep(1.4, 1.6, vPhase), skin * smoothstep(.95, .9, vPhase)));
        cream = mix(vec3(.74, .47, .39), vec3(.76, .40, .33), skin);
        cream *= 1. - .16 * smoothstep(.55, .5, vRest.y) * smoothstep(.2, .9, sin(vRest.y * 190.)) * step(.1, vRest.y);
        cream = mix(cream, vec3(.44, .33, .28), skin * smoothstep(2.31, 2.35, vRest.y) * .7);
        hoof = vRest.y > 1. ? vec3(.70, .42, .27) : vec3(.16, .11, .09);`,
  },
  face: { eye: [0.69, 2.325, 0.74], eyeTilt: -0.15, lashes: true, nostril: [0.8, 2.3, 0.4], mouth: [0.865, 2.268] },
  grow, extras: addWings, animate,
  meal: peckMeal,
  hit: { size: [1.7, 2.5, 1], at: [0.05, 1.25, 0] },
  gait: {
    walk: { speed: 1.15, A: 0.36, duty: 0.6, off: { hL: 0, hR: 0.5 }, flex: 0.85 },
    run: { speed: 6.8, A: 0.72, duty: 0.36, off: { hL: 0, hR: 0.5 }, flex: 1.15 },
  },
  pose: {
    neckShare: bend.slice(0, 6).map((b, i) => [b, yaw[i]]), look: 0.75, hop: 0, hopLegs: 0, kneel: true,
    run: { neck: 0, pump: 0, head: 0, rock: 0.03 },
    graze: { neck: 0.98, head: 0, pitch: -0.5, chew: 12, still: 0.6 },
    drink: { neck: 0.98, head: 0.1, pitch: -0.52 },
    hello: { neck: 0 }, sleep: { neck: 0, head: 0 },
    lie: { h1: -1.42, h2: 2.86, h3: -1.44 },
  },
};

export const createOstrich = (options) => createQuadruped(spec, options);

// Chicks are fluffy all over, sandy brown with dark speckles.
const chick = babyOf(spec, {
  baby: { scale: 0.4, bones: { neck1: 0.86, head: 1.45 } }, tapTime: 1.3,
  pose: { ...spec.pose, hop: 0.3, hopLegs: 1, kneel: false },
  coat: { ...spec.coat, furLength: 0.055, thick: 'position.y > 1.4 ? .6 : 1. - .9 * aPale', glsl: `mark = 1.;
        float neck = smoothstep(1., .8, vPhase);
        float speck = smoothstep(.35, .75, sin(vRest.x * 34. + sin(vRest.y * 21.) * 1.6) * sin(vRest.y * 38. + sin(vRest.z * 25.) * 1.3 + vRest.x * 9.));
        ink = mix(vec3(.50, .33, .17), vec3(.11, .065, .035), speck * (1. - neck));
        ink = mix(ink, vec3(.66, .47, .26), neck);
        cream = mix(vec3(.62, .44, .31), vec3(.66, .47, .26), neck);
        cream = mix(cream, vec3(.20, .12, .06), neck * smoothstep(.3, .8, sin(vRest.y * 60.) * sin(atan(vRest.z, vRest.x - .56) * 4.)) * .7);
        if (vPhase > 1.4) ink = vec3(.44, .30, .16);
        hoof = vRest.y > 1. ? vec3(.50, .33, .22) : vec3(.18, .12, .09);` },
});

export const createOstrichBaby = (options) => createQuadruped(chick, options);
