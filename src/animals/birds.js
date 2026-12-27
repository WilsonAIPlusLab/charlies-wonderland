import * as THREE from 'three';
import { mix } from '../lib/sdf.js';

// What the birds share: a neck of many joints that can be posed, and wings of real feathers.

export const names = ['neck1', 'neck2', 'neck3', 'neck4', 'neck5', 'neck6', 'head'];
const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), Q = () => new THREE.Quaternion();
export const restAngles = (NECK) => names.map((_, i) => Math.atan2(NECK[i + 1][1] - NECK[i][1], NECK[i + 1][0] - NECK[i][0]));

// Neck poses, as the angle each piece points at (degrees) and how far it has turned round.
export const neckPoses = (NECK) => (list) => {
  const rest = restAngles(NECK);
  let above = Q();
  return list.map(([deg, yaw = 0], i) => {
    const q = Q().setFromAxisAngle(Y, yaw).multiply(Q().setFromAxisAngle(Z, (deg * Math.PI) / 180 - rest[i])), local = above.clone().invert().multiply(q);
    above = q;
    return local;
  });
};

// Wings: rows of feathers that fold flat or fan out.
const flat = new THREE.SphereGeometry(1, 10, 8).scale(0.5, 0.012, 0.5).translate(-0.46, 0, 0);
export const wings = ({ rows: ROWS, at, scale = 1, feather = flat, hug = 0.2 }) => (head, J, { B, baby, joint }) => {
  const total = ROWS.reduce((n, r) => n + r[0], 0), C = joint('chest');
  const M = new THREE.Matrix4(), X = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3(), S = new THREE.Vector3(), color = new THREE.Color();
  const wings = [1, -1].map((s) => {
    const m = new THREE.InstancedMesh(feather, new THREE.MeshStandardMaterial({ roughness: 0.8 }), total);
    m.castShadow = true; m.frustumCulled = false;
    m.position.set(at[0] - C[0], at[1] - C[1], at[2] * s); m.scale.setScalar(scale);
    B.chest.add(m);
    return { m, s };
  });
  const paint = (rainbow, time) => wings.forEach(({ m }) => {
    let k = 0;
    for (const [n, , , , pink, grey] of ROWS) for (let i = 0; i < n; i++, k++) {
      color.set(baby ? grey : pink);
      if (rainbow > 0.01) color.lerp(new THREE.Color().setHSL((k * 0.037 + time * 0.18) % 1, 0.85, 0.55), rainbow);
      m.setColorAt(k, color);
    }
    m.instanceColor.needsUpdate = true;
  });
  // open: 0 folded against the body, 1 fully spread. flap: how high the tips are. tilt: one wing up, the other down.
  const pose = (open, flap, tilt = 0) => wings.forEach(({ m, s }) => {
    let k = 0;
    ROWS.forEach(([n, l0, l1, w, , , shown], row) => {
      for (let i = 0; i < n; i++, k++) {
        const t = i / (n - 1), out = t * 0.4, fan = 0.05 + 1.3 * t ** 1.6;
        // where the feather points when spread and when folded
        X.set(-Math.cos(fan), -0.04, Math.sin(fan)).lerp(W.set(-1, mix(-0.12, 0.16, t), -hug), 1 - open).normalize();
        U.set(0, 1, 0).lerp(W.set(-0.2, 0.34 - t * 0.5, 1), 1 - open);
        U.addScaledVector(X, -U.dot(X)).normalize();
        W.crossVectors(X.negate(), U);
        const x = mix((row ? 0.05 : -0.05) - 0.05 * t, 0.03 + 0.05 * Math.sin(t * 3) - 0.03 * t, open), y = mix(0.06 - 0.15 * t + row * 0.004, row * 0.007, open), z = mix(0.036 - 0.03 * Math.abs(t - 0.4) + row * 0.006, out, open);
        const a = (flap + s * tilt) * open * (0.75 + 0.5 * t), c = Math.cos(a), q = Math.sin(a);
        const lift = (v) => v.set(v.x, v.y * c + v.z * q, (v.z * c - v.y * q) * s);
        lift(X); lift(U); lift(W); S.set(x, y * c + z * q, (z * c - y * q) * s);
        if (s < 0) W.negate();
        const len = mix(l0, l1, t) * mix(shown, 1, open), wide = w * mix(row ? 1.5 : 1, 1.15, open);
        M.makeBasis(X.multiplyScalar(len), U.multiplyScalar(w), W.multiplyScalar(wide)).setPosition(S);
        m.setMatrixAt(k, M);
      }
    });
    m.instanceMatrix.needsUpdate = true;
  });
  paint(0, 0); pose(0, 0);
  return { pose, paint, open: 0, flap: 0, tuck: 0, fly: 0, proud: 0, magic: 0 };
};
