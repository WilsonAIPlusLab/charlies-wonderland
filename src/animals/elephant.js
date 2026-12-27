import * as THREE from 'three';
import { mix, smoothstep, smin, ellipsoid, limb } from '../lib/sdf.js';
import { babyOf, createQuadruped } from './quadruped.js';
import { melonMeal } from './meals.js';

const TAU = Math.PI * 2;

/* ---------- Sculpture ---------- */

const FRONT = [[0.6, 1.62, 0.33], [0.58, 1.15, 0.34], [0.62, 0.62, 0.33], [0.61, 0.22, 0.33], [0.64, 0.14, 0.33]];
const HIND = [[-0.72, 1.6, 0.31], [-0.6, 1.12, 0.33], [-0.8, 0.6, 0.32], [-0.76, 0.22, 0.32], [-0.73, 0.14, 0.32]];
const TRUNK = [[1.62, 2.16, 0.215], [1.84, 1.86, 0.165], [1.95, 1.5, 0.138], [2.0, 1.12, 0.115], [2.02, 0.77, 0.096], [2.07, 0.46, 0.082], [2.19, 0.32, 0.076]];

function body(x, y, z) {
  z = Math.abs(z);
  let d = ellipsoid(x, y, z, [-0.62, 1.8, 0], [0.6, 0.6, 0.48]);
  d = smin(d, ellipsoid(x, y, z, [-0.02, 1.76, 0], [0.88, 0.66, 0.58]), 0.2);
  d = smin(d, ellipsoid(x, y, z, [0.58, 1.86, 0], [0.55, 0.62, 0.48]), 0.2);
  d = smin(d, limb(x, y, z, [0.85, 2.02, 0], [1.2, 2.24, 0], 0.42, 0.36, 1.1), 0.2);
  // domed head with full cheeks
  let h = ellipsoid(x, y, z, [1.33, 2.4, 0], [0.39, 0.42, 0.35]);
  h = smin(h, ellipsoid(x, y, z, [1.42, 2.1, 0.07], [0.3, 0.3, 0.24]), 0.14);
  h = smin(h, ellipsoid(x, y, z, [1.45, 1.86, 0], [0.21, 0.12, 0.13]), 0.08);
  d = smin(d, h, 0.16);
  let t = 9;
  for (let i = 0; i < 6; i++) t = smin(t, limb(x, y, z, [TRUNK[i][0], TRUNK[i][1], 0], [TRUNK[i + 1][0], TRUNK[i + 1][1], 0], TRUNK[i][2], TRUNK[i + 1][2]), 0.04);
  d = smin(d, t, 0.09);
  const leg = (P, r, blend) => {
    let l = limb(x, y, z, P[0], P[1], r[0], r[1]);
    l = smin(l, limb(x, y, z, P[1], P[2], r[1], r[2]), blend);
    l = smin(l, limb(x, y, z, P[2], P[3], r[2], r[3]), 0.08);
    return smin(l, ellipsoid(x, y, z, [P[4][0] - 0.01, 0.08, P[4][2]], [0.225, 0.16, 0.205]), 0.08);
  };
  d = smin(d, smin(leg(FRONT, [0.28, 0.2, 0.165, 0.165], 0.1), leg(HIND, [0.36, 0.24, 0.165, 0.16], 0.12), 0.02), 0.13);
  return Math.max(d, -y);
}

/* ---------- Ears and toenails ---------- */

const EAR = [1.2, 2.5, 0.31];

function grow({ attach }) {
  for (const s of [1, -1]) {
    const g = new THREE.SphereGeometry(1, 40, 28), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const back = (1 - x) / 2; // 0 at the hinge, 1 at the outer edge
      const drop = y < 0 ? 1 + 0.25 * back : 1;
      const wave = 0.035 * Math.sin(y * 7) * back * back;
      p.setXYZ(i, EAR[0] + 0.04 - back * 0.95 * (1 - 0.18 * Math.max(0, -y)), EAR[1] - 0.22 + y * 0.6 * drop * mix(0.72, 1, back), s * (EAR[2] + z * mix(0.05, 0.02, back) + wave + back * back * 0.1));
    }
    if (s < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; }
    g.computeVertexNormals();
    // the side you see from the front is rosy
    attach(g, s > 0 ? 'earR' : 'earL', (x, y, z, nx) => ({ phase: 0, pale: 0.75 * smoothstep(0, 0.35, nx) * smoothstep(EAR[0] - 0.02, EAR[0] - 0.2, x) }));
  }
  for (const [bone, P] of [['f3', FRONT[4]], ['h4', HIND[4]]])
    for (const s of [1, -1]) for (let i = -1.5; i <= 1.5; i++) {
      const a = i * 0.48, r = 0.198;
      const nail = new THREE.SphereGeometry(1, 12, 10).scale(0.022, 0.05, 0.043).rotateY(-a).translate(P[0] - 0.01 + Math.cos(a) * r * 1.08, 0.07, s * P[2] + Math.sin(a) * r);
      attach(nail, bone + (s > 0 ? 'R' : 'L'), () => ({ pale: 1 }));
    }
}

/* ---------- Tusks and the water spray ---------- */

function addTusksAndWater(head, J, { root, baby }) {
  const ivory = new THREE.MeshStandardMaterial({ color: '#fff3d9', roughness: 0.35 });
  if (!baby) for (const s of [1, -1]) {
    const c = new THREE.CatmullRomCurve3([[1.52, 2.0, 0.2], [1.68, 1.82, 0.24], [1.9, 1.74, 0.27], [2.1, 1.82, 0.26]].map(([x, y, z]) => new THREE.Vector3(x - J[0], y - J[1], z * s)));
    const g = new THREE.TubeGeometry(c, 24, 1, 12), p = g.attributes.position, q = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const t = Math.floor(i / 13) / 24;
      c.getPointAt(t, q); v.fromBufferAttribute(p, i).sub(q).multiplyScalar(0.05 * Math.sqrt(1.001 - t)).add(q);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, ivory); m.castShadow = true;
    head.add(m);
  }
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshStandardMaterial({ color: '#8fe0ff', emissive: '#3aa6d8', emissiveIntensity: 0.35, roughness: 0.1, transparent: true, opacity: 0.9 }), 150);
  drops.frustumCulled = false; drops.visible = false;
  root.add(drops);
  return { drops, list: Array.from({ length: 150 }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3() })), next: 0, wet: false };
}

/* ---------- Trunk poses: how far each of the six joints bends ---------- */

const RAISED = [0.8, 0.84, 0.7, 0.49, 0.05, -0.75];
const SNIFF = [0.1, -0.05, 0.05, 0.1, 0.35, 0.35];
const m4 = new THREE.Matrix4(), tip = new THREE.Vector3();

function animate({ B, S, time, dt, damp, extra }) {
  let pose = null, k = 5;
  if (S.mode === 'treat') {
    pose = S.trunk; k = 7;
  } else if (S.mode === 'hop' || S.mode === 'splash' || S.mode === 'hello' || S.flaunt) pose = RAISED.map((r) => r * smoothstep(S.dur, S.dur - 0.5, S.t));
  else if (S.mode === 'graze') pose = SNIFF.map((r) => r * (1 + 0.6 * Math.sin(time * 1.6)));
  const calm = S.mode === 'sleep' ? 0.25 : 1;
  for (let i = 0; i < 6; i++) {
    const b = B['trunk' + (i + 1)];
    const idle = Math.sin(time * 0.9 - i * 0.55) * 0.05 * calm + (i > 3 ? 0.08 : 0) + S.run * 0.12;
    b.rotation.z = damp(b.rotation.z, pose ? pose[i] : idle, k, dt);
    b.rotation.x = Math.sin(time * 0.7 - i * 0.5) * 0.06 * calm * (pose ? 0.4 : 1);
  }
  const flap = S.mode === 'sleep' ? 0 : Math.max(0, Math.sin(time * 0.5)) * Math.sin(time * 3.2) * 0.22;
  const spread = S.mode === 'hop' || S.mode === 'splash' || S.mode === 'hello' || S.flaunt ? 0.95 : 0.6;
  S.earSpread = damp(S.earSpread ?? 0.6, spread, 5, dt);
  B.earR.rotation.y = S.earSpread + flap; B.earL.rotation.y = -S.earSpread - flap;

  // shower time
  const spraying = (S.mode === 'hop' || S.mode === 'splash') && S.t > 0.55 && S.t < S.dur - 0.7;
  if (spraying && !extra.wet) extra.splash();
  extra.wet = spraying;
  if (spraying) {
    B.hips.updateWorldMatrix(true, true);
    for (let n = 0; n < Math.max(1, Math.round(dt * 110)); n++) {
      const d = extra.list[extra.next++ % 150];
      tip.set(0.15, -0.14, 0); B.trunk6.localToWorld(tip); extra.drops.parent.worldToLocal(tip);
      d.p.copy(tip); d.life = 1.5;
      d.v.set(-0.5 + Math.random() * 2.2, 2.6 + Math.random() * 1.6, (Math.random() - 0.5) * 2);
    }
  }
  let alive = 0;
  extra.list.forEach((d, i) => {
    d.life -= dt;
    const s = d.life > 0 && d.p.y > 0 ? Math.min(1, d.life * 2) : 0;
    if (s) { alive++; d.v.y -= 8 * dt; d.p.addScaledVector(d.v, dt); }
    m4.makeScale(s, s * 1.25, s).setPosition(d.p);
    extra.drops.setMatrixAt(i, m4);
  });
  extra.drops.visible = alive > 0;
  extra.drops.instanceMatrix.needsUpdate = true;
}

/* ---------- The elephant ---------- */

const spec = {
  id: 'elephant', size: 2, voice: 'trumpet', tapTime: 2.6,
  body, bounds: [[-1.35, -0.05, -0.75], [2.4, 2.95, 0.75]], detail: 0.034, soft: 0.05,
  front: FRONT, hind: HIND, legRadii: { front: [0.2, 0.155, 0.17], hind: [0.25, 0.17, 0.155, 0.17] },
  width: 0.6, radius: 1.75, lap: 1.9, bounce: 0, legLength: 1.5, hoof: [0.03, -0.22],
  spine: [
    ['hips', null, [-0.1, 1.75, 0], [-0.6, 1.78, 0], 0.45],
    ['chest', 'hips', [0.1, 1.78, 0], [0.6, 1.88, 0], 0.45],
    ['neck1', 'chest', [0.9, 2.05, 0], [1.15, 2.2, 0], 0.35, 0.1],
    ['head', 'neck1', [1.15, 2.25, 0], [1.42, 2.3, 0], 0.33, 0.08],
    ['jaw', 'head', [1.32, 1.95, 0], [1.56, 1.84, 0], 0.07],
    ...TRUNK.slice(0, 6).map(([x, y, r], i) => ['trunk' + (i + 1), i ? 'trunk' + i : 'head', [x, y, 0], [TRUNK[i + 1][0], TRUNK[i + 1][1], 0], r * 0.85, 0.06]),
    ['earL', 'head', [EAR[0], EAR[1], -EAR[2]], [0.5, 2.4, -0.4], null],
    ['earR', 'head', [EAR[0], EAR[1], EAR[2]], [0.5, 2.4, 0.4], null],
  ],
  tail: { points: [[-1.13, 2.0], [-1.23, 1.92], [-1.31, 1.68], [-1.34, 1.38], [-1.34, 1.08]], radius: [0.055, 0.024], brush: 0.2, phase: (y) => (y * TAU) / 0.06 },
  grow, animate,
  pattern: () => (x, y, z, ny) => {
    const trunk = smoothstep(1.66, 1.8, x);
    return {
      // rings along the trunk, loose folds elsewhere
      phase: mix(y * 24 + Math.sin(x * 7 + z * 5) * 2.2 + Math.sin(y * 9 - x * 5) * 1.4, (y * TAU) / 0.075, trunk),
      dark: 0,
      pale: Math.max(0.35 * smoothstep(-0.5, -0.9, ny) * smoothstep(0.9, 1.1, y), 0.35 * smoothstep(1.5, 1.65, x) * smoothstep(2.4, 2.1, y) * (0.5 + 0.5 * Math.sin(x * 31 + y * 23) * Math.sin(y * 37 + z * 29))),
    };
  },
  coat: {
    furLength: 0, inkGrain: 0.05,
    glsl: `mark = 1.;
        float fold = smoothstep(.72, 1., sin(vPhase)) * mix(.12, 1., smoothstep(1.66, 1.84, vRest.x));
        ink = vec3(.265, .285, .335) * (1. - .22 * fold) * mix(.84, 1.08, smoothstep(.2, 2.6, vRest.y));
        cream = vec3(.72, .50, .47) * (1. - .1 * fold);
        hoof = vec3(.03);`,
  },
  face: { eye: [1.56, 2.33, 1.25], eyeTilt: -0.35, lashes: true, mouth: [1.6, 1.82] },
  extras: (head, J, ctx) => Object.assign(addTusksAndWater(head, J, ctx), { splash: ctx.sound.splash }),
  water: { rear: 0.16 },
  meal: melonMeal,
  hit: { size: [3.8, 3, 1.7], at: [0.45, 1.5, 0] },
  gait: {
    walk: { speed: 1.15, A: 0.24, duty: 0.66, off: { hL: 0, fL: 0.2, hR: 0.5, fR: 0.7 }, flex: 0.45 },
    run: { speed: 3, A: 0.36, duty: 0.55, off: { hL: 0, fL: 0.22, hR: 0.5, fR: 0.72 }, flex: 0.6 },
  },
  pose: {
    neckShare: [[1, 0.7]], look: 0.25, hop: 0, hopLegs: 0.3,
    run: { neck: 0.04, pump: 0.04, head: 0.05, rock: 0.02 },
    graze: { neck: -0.06, head: 0, pitch: 0, chew: 5, still: 0.5 },
    hello: { neck: 0.12 }, sleep: { neck: -0.14, head: -0.05 },
  },
};

export const createElephant = (options) => createQuadruped(spec, options);

const calf = babyOf(spec, {
  water: { rear: 0.2, floats: 0.55 },
  baby: { scale: 0.45, bones: { head: 1.22, trunk1: 0.78 } },
  coat: { ...spec.coat, glsl: spec.coat.glsl.replace('vec3(.265, .285, .335)', 'vec3(.37, .365, .41)') },
});

export const createElephantBaby = (options) => createQuadruped(calf, options);
