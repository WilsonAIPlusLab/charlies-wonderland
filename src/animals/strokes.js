import * as THREE from 'three';
import { clamp, mix, smoothstep } from '../lib/sdf.js';

// Ways to swim other than with the tail (that one is in swimmer.js): how flippers, wings and arms move.
// On the right side (+Z) a positive turn about X lowers the tip; on the left side it raises it.
const RAD = Math.PI / 180, qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), n = new THREE.Vector3();
const both = (B, name, f) => { for (const s of [1, -1]) f(B[name + (s > 0 ? 'R' : 'L')].rotation, s); };

export const strokes = {
  // A turtle flies through the water, both front flippers together, and steers with the back ones.
  flippers({ B, S, time, k, q }) {
    const g = S.glide * (1 - (S.reach ?? 0)), a = S.phase, wave = (q.paddle ?? 0) * Math.sin(time * 7) * 0.45;
    both(B, 'fa', (r, s) => r.set(s * (-Math.sin(a) * 0.62 * k * g + 0.06 - wave * (s > 0 ? 1 : 0.2)), s * (Math.cos(a) * 0.3 * k * g + 0.34 * (S.reach ?? 0) - S.run * 0.1) , -Math.cos(a) * 0.34 * k * g));
    both(B, 'fb', (r, s) => r.set(s * -Math.sin(a - 0.9) * 0.42 * k * g, s * -0.12 * g, 0));
    both(B, 'h', (r, s) => r.set(s * Math.sin(a * 0.5 + 1) * 0.16, -S.yaw * 0.4 + s * 0.35 * (S.reach ?? 0), 0));
  },
  // A sea lion sweeps its front flippers down and back, then glides with them held to its sides.
  sealion({ B, S, time, k, q }) {
    const a = S.phase, pull = Math.sin(a) * k * S.glide, lift = Math.cos(a) * k * S.glide, wave = (q.paddle ?? 0) * Math.sin(time * 8) * 0.5;
    both(B, 'fa', (r, s) => r.set(s * (0.12 - lift * 0.5 - wave - (s > 0 ? (q.raise ?? 0) * 1.2 : 0)), s * (pull * 0.5 - 0.18 - S.run * 0.12), -lift * 0.25));
    both(B, 'fb', (r, s) => r.set(s * -Math.cos(a - 0.8) * 0.4 * k * S.glide, s * (Math.sin(a - 0.8) * 0.2 * k - 0.12), 0));
  },
  // A manta's wings: the beat runs out to the tips.
  wings({ B, S, k, q }) {
    const a = S.phase, big = clamp(k, 0.45, 1.2) * mix(0.55, 1, S.glide);
    [['wa', 0.3, 0], ['wb', 0.32, 0.75], ['wc', 0.42, 1.5]].forEach(([w, size, late]) => both(B, w, (r, s) => r.set(s * -(Math.sin(a - late) * size * big + 0.03), 0, -Math.cos(a - late) * 0.09 * big)));
    S.scoop = (S.scoop ?? 0) + ((q.scoop ?? 0) - (S.scoop ?? 0)) * 0.06;
    both(B, 'horn', (r, s) => r.set(s * 0.5 * S.scoop, s * 0.32 * S.scoop, -0.32 * S.scoop));
  },
  // An octopus: eight arms. Swimming, they open like an umbrella and snap shut; on the sand they walk.
  arms({ B, S, spec, time, q, pace }) {
    const beat = ((S.phase / (Math.PI * 2)) % 1 + 1) % 1, open = smoothstep(0, 0.55, beat) * (1 - smoothstep(0.58, 0.74, beat)), st = S.stand, walk = clamp(S.speed * 2.6, 0, 1), cover = S.cover ?? 0, tuck = S.tuck ?? 0;
    const puff = 1 + 0.07 * open * (1 - st) + 0.035 * Math.sin(time * 2.1) * st; B.head.scale.setScalar(puff);
    spec.arms.forEach((az, i) => both(B, `a${i}1`, (_, s) => {
      const name = s > 0 ? 'R' : 'L', o = i * 1.9 + (s > 0 ? 0 : 3.1), step = Math.sin(time * 5.2 + o) * walk;
      n.set(0, Math.sin(az) * s, -Math.cos(az));
      const curl = Math.sin(time * 0.7 + o * 2.3), up = s > 0 && i === 1 ? (S.wave ?? 0) : 0, poke = S.poke && s > 0 && i === 1 ? S.poke : 0;
      for (let j = 0; j < 4; j++) {
        // how far each part leans out from straight behind, in degrees; the sculpture has 43.6
        const swim = [10 + 44 * open, 4 + 12 * open, 2 - 14 * open + 5 * Math.sin(time * 3 - j + o), -8 * open + 7 * Math.sin(time * 3 - j + o)][j];
        const land = [54 + step * 10, 25 - step * 14, 12 + curl * 6 - tuck * 40, 12 + curl * 26 - tuck * 70][j], hood = [84, -8, -34, -40][j], high = [122, 14, 10 + 26 * Math.sin(time * 7), 30 * Math.sin(time * 7 - 0.8)][j];
        let deg = mix(swim, land, st); deg = mix(deg, hood, cover); deg = mix(deg, high, up); deg = mix(deg, [74, 22, 4, 0][j], poke);
        qa.setFromAxisAngle(n, (deg - (j ? 0 : 43.6)) * RAD); qb.setFromAxisAngle(X, (Math.cos(time * 5.2 + o) * 0.1 * walk * st + 0.1 * Math.sin(time * 0.9 + o + j)) * (j ? 1.3 : 1));
        B[`a${i}${j + 1}${name}`].quaternion.copy(qb).multiply(qa);
      }
    }));
    void pace;
  },
};
// how hard an octopus pushes at this moment of the beat
export const jet = (phase) => { const b = ((phase / (Math.PI * 2)) % 1 + 1) % 1; return 0.45 + 1.7 * smoothstep(0.58, 0.68, b) * (1 - smoothstep(0.8, 1, b)); };
