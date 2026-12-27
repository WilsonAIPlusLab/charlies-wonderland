import { fin, loft, sculptor } from './loft.js';
import { createSwimmer } from './swimmer.js';
import { sealionTricks } from './tricks.js';

// California sea lion: small ears, whiskers, a long bendy neck, and big front flippers that do all the work.
const slit = { corner: 1.0, half: 0.008, soft: 0.05, y: (x) => 0.012 + (x - 1.0) * 0.06 };
const parts = {
  slit, blend: 0.05,
  body: loft([[-1.04, 0, 0.045, 0.06], [-0.82, 0, 0.09, 0.105], [-0.45, 0, 0.175, 0.175], [-0.05, 0, 0.245, 0.235], [0.28, 0.01, 0.25, 0.235], [0.52, 0.03, 0.185, 0.175], [0.72, 0.045, 0.135, 0.13], [0.88, 0.06, 0.125, 0.118]], { cap: [0.05, 0.09] }),
  lumps: [[[0.93, 0.062, 0], [0.145, 0.112, 0.11], 0.05], [[1.09, 0.022, 0], [0.095, 0.062, 0.066], 0.05], [[1.12, 0.03, 0.03], [0.05, 0.036, 0.034], 0.02, 1], [[1.175, 0.045, 0], [0.025, 0.022, 0.028], 0.015]],
  fins: [
    { f: fin([0.24, -0.12, 0.15], [-0.42, -0.42, 0.85], [[0, 0, 0.13, 0.045], [0.18, 0, 0.12, 0.034], [0.4, -0.02, 0.092, 0.024], [0.6, -0.06, 0.055, 0.018], [0.74, -0.12, 0.02, 0.013]]), pair: true, bones: ['fa', 'fb'], joints: [0, 0.34], len: 0.74 },
    { f: fin([-0.98, 0, 0.045], [-1, 0, 0.3], [[0, 0, 0.045, 0.03], [0.14, 0.0, 0.07, 0.022], [0.3, 0.0, 0.085, 0.016], [0.36, 0, 0.05, 0.013]]), pair: true, len: 0.36 },
  ],
};
// fins are long along +X; the hind pair points straight back, so give it a sideways spread instead
parts.fins[1].f = loft([[0, 0, 0.026, 0.045], [0.14, 0, 0.022, 0.068], [0.3, 0, 0.016, 0.085], [0.37, 0, 0.013, 0.05]], { o: [-0.98, 0, 0.05], a: [-0.958, 0, 0.287], b: [0, 1, 0], cap: [0.02, 0.05] });
const spec = {
  id: 'sealion', kind: 'seal', stroke: 'sealion', air: true, vertical: true, tongue: true, size: 2.4, voice: 'sealion', form: { f: sculptor(parts), fins: parts.fins }, slit,
  bounds: [[-1.42, -0.62, -0.86], [1.26, 0.34, 0.86]], detail: 0.0145, soft: 0.14,
  bones: [['root', 0.1, 0], ['head', 0.55, 0.02], ['jaw', 1.0, 0], ['t1', -0.15, 0], ['t2', -0.45, 0], ['t3', -0.72, 0], ['t4', -0.96, 0], ...[1, -1].flatMap((s) => { const n = s > 0 ? 'R' : 'L'; return [['fa' + n, 0.24, -0.12, 0.15 * s, 'root'], ['fb' + n, 0.1, -0.26, 0.43 * s, 'fa' + n]]; })],
  radius: 1.05, girth: 0.25, nose: [1.17, 0.01], hole: [1.15, 0.06], eye: [1.0, 0.088, 0.46], ears: [0.87, 0.1, 0.112], whiskers: [1.12, 0.022, 0.058], teeth: { from: 1.04, to: 1.14, n: 4, size: 0.02, half: 0.036, color: '#fff6df', sharp: true },
  speed: 1.7, fast: 4.8, turn: 1.75, beat: 0.5, sway: 0.75, depth: [2.6, 6.8], breath: 17, leap: 1.4, neck: true, still: 0.06, hit: [2.6, 0.9, 1.2], mouthPink: [0.86, 0.46, 0.46],
  coat: `
    float n = sin(p.x * 60. + sin(p.y * 37.) * 2.) * sin(p.y * 71. + p.z * 53.);
    vec3 back = vec3(.17, .092, .048), belly = vec3(.33, .20, .11);
    col = mix(belly, back, smoothstep(-.16, .08, p.y)) * (1. + .05 * n);
    col = mix(col, vec3(.36, .23, .14), .75 * smoothstep(1.0, 1.1, p.x)); // a paler muzzle
    float d = max(smoothstep(.27, .4, s), smoothstep(-.98, -1.08, p.x)); col = mix(col, vec3(.055, .036, .03), d * .85);
    col = mix(col, vec3(.02), smoothstep(1.166, 1.178, p.x) * smoothstep(.02, .035, p.y));
    shine = .95;`,
  tricks: sealionTricks,
};
export const createSealion = (options) => createSwimmer(spec, options);
const pup = { ...spec, id: 'sealion-baby', from: 'sealion', scale: 0.5, head: 1.16, coat: spec.coat.replace('vec3(.17, .092, .048)', 'vec3(.10, .056, .034)').replace('vec3(.33, .20, .11)', 'vec3(.19, .115, .068)') };
export const createSealionBaby = (options) => createSwimmer(pup, options);
