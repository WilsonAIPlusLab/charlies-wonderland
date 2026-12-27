import { fin, loft, sculptor } from './loft.js';
import { createSwimmer } from './swimmer.js';
import { dolphinTricks } from './tricks.js';
import { mix, smoothstep } from '../lib/sdf.js';

// Bottlenose dolphin: a short beak with a smile, a curved fin, grey above and pale below.
const slit = { corner: 0.98, half: 0.009, soft: 0.1, y: (x) => mix(-0.03, -0.074, smoothstep(0.97, 1.12, x)) + 0.012 * smoothstep(1.2, 1.4, x) };
const parts = {
  slit, blend: 0.045,
  body: loft([[-1.32, 0.025, 0.035, 0.026], [-1.12, 0.03, 0.075, 0.045], [-0.85, 0.025, 0.135, 0.095], [-0.45, 0.01, 0.215, 0.18], [0, 0, 0.265, 0.245], [0.4, 0, 0.262, 0.25], [0.7, 0, 0.222, 0.215], [0.93, 0, 0.17, 0.168], [1.1, -0.01, 0.11, 0.11]], { cap: [0.05, 0.13] }),
  lumps: [[[0.99, 0.045, 0], [0.165, 0.125, 0.135], 0.04]],
  fins: [
    { f: loft([[1.0, -0.055, 0.075, 0.095], [1.15, -0.066, 0.055, 0.068], [1.3, -0.068, 0.044, 0.052], [1.43, -0.066, 0.035, 0.042]], { cap: [0.02, 0.045] }), blend: 0.035, len: 1 },
    { f: fin([-0.06, 0.19, 0], [-0.3, 1, 0], [[0, 0, 0.205, 0.034], [0.12, -0.03, 0.15, 0.028], [0.24, -0.08, 0.09, 0.02], [0.36, -0.15, 0.022, 0.013]]), len: 0.36 },
    { f: fin([0.55, -0.13, 0.13], [-0.55, -0.42, 0.68], [[0, 0, 0.085, 0.03], [0.14, 0, 0.09, 0.027], [0.3, -0.04, 0.062, 0.02], [0.45, -0.1, 0.018, 0.012]]), pair: true, bone: 'fin', len: 0.45 },
    { f: fin([-1.27, 0.025, 0], [-0.12, 0, 1], [[0, 0, 0.115, 0.028], [0.14, -0.02, 0.105, 0.022], [0.28, -0.065, 0.066, 0.017], [0.4, -0.13, 0.018, 0.012]]), pair: true, len: 0.4 },
  ],
};
const spec = {
  id: 'dolphin', kind: 'whale', size: 2.8, voice: 'dolphin', form: { f: sculptor(parts), fins: parts.fins }, slit,
  bounds: [[-1.52, -0.55, -0.62], [1.5, 0.62, 0.62]], detail: 0.0155, soft: 0.12,
  bones: [['root', 0.15, 0], ['head', 0.82, 0], ['jaw', 1.0, -0.05], ['t1', -0.2, 0], ['t2', -0.6, 0.02], ['t3', -0.92, 0.03], ['t4', -1.2, 0.03], ['finL', 0.54, -0.14, -0.16], ['finR', 0.54, -0.14, 0.16]],
  radius: 1.25, girth: 0.28, nose: [1.4, -0.066], hole: [0.86, 0.16], eye: [0.915, 0.005, 0.42], teeth: { from: 1.1, to: 1.4, n: 12, size: 0.014, half: 0.046, color: '#fffdf2' },
  speed: 1.7, fast: 5.2, turn: 1.15, beat: 0.75, sway: 0.9, depth: [3.2, 6.8], breath: 19, leap: 2.3, hit: [2.9, 0.9, 0.9], mouthPink: [0.88, 0.47, 0.48],
  coat: `
    float line = -.02 + .035 * sin(p.x * 3.4 + 1.2) - .05 * smoothstep(-.2, -1., p.x);
    vec3 back = vec3(.125, .165, .215), side = vec3(.30, .36, .42), belly = vec3(.86, .85, .83);
    col = mix(side, back, smoothstep(-.02, .13, p.y - line + .05 * smoothstep(.1, .9, p.x)));
    float b = smoothstep(.0, -.105, p.y - line + .035);
    if (p.x > .97) b = smoothstep(-.062, -.082, p.y);
    b *= 1. - smoothstep(.17, .21, s) * step(p.x, .6);
    if (p.x < -1.08) b *= .35;
    col = mix(col, belly, b);
    col = mix(col, back, .55 * smoothstep(.022, .006, abs(p.y - .012 - (p.x - .92) * .1)) * smoothstep(.9, .95, p.x) * smoothstep(1.1, 1.04, p.x)); // the dark line from eye to beak
    col *= 1. - .75 * smoothstep(.024, .017, length((p.xz - vec2(.86, 0.)) * vec2(.8, 1.))) * step(.08, p.y);
    shine = 1.;`,
  tricks: dolphinTricks,
};
export const createDolphin = (options) => createSwimmer(spec, options);
const calf = { ...spec, id: 'dolphin-baby', from: 'dolphin', scale: 0.5, head: 1.12, coat: spec.coat.replace('vec3(.125, .165, .215)', 'vec3(.155, .20, .255)') };
export const createDolphinBaby = (options) => createSwimmer(calf, options);
