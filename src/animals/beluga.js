import { fin, loft, sculptor } from './loft.js';
import { createSwimmer } from './swimmer.js';
import { belugaTricks } from './tricks.js';
import { mix, smoothstep } from '../lib/sdf.js';

// The white whale, or beluga: a round forehead, a smile, a real neck, and no fin on its back.
const slit = { corner: 1.62, half: 0.015, soft: 0.14, y: (x) => mix(-0.015, -0.105, smoothstep(1.6, 1.86, x)) };
const parts = {
  slit, blend: 0.08,
  body: loft([[-2.0, 0.05, 0.06, 0.045], [-1.75, 0.055, 0.12, 0.07], [-1.35, 0.045, 0.22, 0.15], [-0.8, 0.02, 0.38, 0.33], [-0.1, 0, 0.5, 0.48], [0.5, 0, 0.49, 0.48], [0.95, 0, 0.41, 0.41], [1.25, 0, 0.325, 0.32], [1.5, 0.015, 0.3, 0.29], [1.75, 0.02, 0.26, 0.25], [1.95, 0, 0.17, 0.17]], { cap: [0.08, 0.2] }),
  lumps: [[[1.75, 0.15, 0], [0.25, 0.2, 0.225], 0.07], [[1.93, -0.1, 0], [0.17, 0.078, 0.125], 0.05], [[-0.35, 0.47, 0], [0.75, 0.055, 0.05], 0.06]],
  fins: [
    { f: fin([0.88, -0.24, 0.28], [-0.42, -0.42, 0.8], [[0, 0, 0.12, 0.05], [0.2, 0.01, 0.17, 0.05], [0.42, 0.0, 0.18, 0.04], [0.6, -0.05, 0.12, 0.028]], [0.02, 0.13]), pair: true, bone: 'fin', len: 0.6 },
    { f: fin([-1.9, 0.05, 0], [-0.1, 0, 1], [[0, 0, 0.19, 0.045], [0.25, -0.02, 0.2, 0.038], [0.45, -0.07, 0.15, 0.03], [0.64, -0.14, 0.05, 0.022]]), pair: true, len: 0.62 },
  ],
};
const spec = {
  id: 'beluga', kind: 'whale', size: 4.1, voice: 'beluga', form: { f: sculptor(parts), fins: parts.fins }, slit,
  bounds: [[-2.25, -0.85, -0.95], [2.2, 0.75, 0.95]], detail: 0.024, soft: 0.16,
  bones: [['root', 0.2, 0], ['head', 1.27, 0], ['jaw', 1.66, -0.06], ['t1', -0.35, 0], ['t2', -0.95, 0.02], ['t3', -1.45, 0.05], ['t4', -1.8, 0.05], ['finL', 0.86, -0.25, -0.33], ['finR', 0.86, -0.25, 0.33]],
  radius: 1.85, girth: 0.5, nose: [2.08, -0.1], hole: [1.42, 0.3], eye: [1.5, 0.02, 0.72], neck: 1, // the only whale that can really turn its head
  speed: 0.95, fast: 3.4, turn: 0.75, beat: 0.5, sway: 0.9, depth: [1.5, 4.6], breath: 24, leap: 0, hit: [4.2, 1.3, 1.3], mouthPink: [0.9, 0.55, 0.56],
  coat: `
    float dapple = sin(p.x * 3.1 + sin(p.z * 4.) * 1.2) * sin(p.y * 5. + p.x * 1.7);
    col = TINT * (1. + .018 * dapple);
    float under = smoothstep(.1, -.4, p.y);
    col *= 1. - .05 * under;
    col *= 1. - .10 * smoothstep(.5, .1, abs(p.x - 1.24) / .09) * smoothstep(-.32, 0., -abs(p.y)); // a fold at the neck
    col *= 1. - .75 * smoothstep(.045, .032, length((p.xz - vec2(1.42, 0.)) * vec2(.8, 1.))) * step(.15, p.y);
    col = mix(col, col * vec3(.62, .60, .58), smoothstep(-1.98, -2.12, p.x) * .8); // dark hem on the tail
    shine = .5;`.replace('TINT', 'vec3(.90, .925, .93)'),
  tricks: belugaTricks,
};
export const createBeluga = (options) => createSwimmer(spec, options);
// calves are born grey, and turn white as they grow up
const calf = { ...spec, id: 'beluga-baby', from: 'beluga', scale: 0.46, head: 1.12, coat: spec.coat.replace('vec3(.90, .925, .93)', 'vec3(.22, .245, .275)') };
export const createBelugaBaby = (options) => createSwimmer(calf, options);
