import { fin, loft, sculptor } from './loft.js';
import { createSwimmer } from './swimmer.js';
import { mantaTricks } from './tricks.js';
import { ellipsoid } from '../lib/sdf.js';

// Reef manta ray: great wings, two scoops beside a wide mouth, and a thin tail.
const parts = {
  blend: 0.07,
  body: loft([[-1.75, 0.03, 0.019, 0.019], [-1.2, 0.025, 0.021, 0.021], [-0.8, 0.02, 0.032, 0.036], [-0.55, 0.01, 0.075, 0.13], [-0.2, 0, 0.125, 0.25], [0.2, 0, 0.145, 0.3], [0.5, 0, 0.12, 0.29], [0.66, 0, 0.08, 0.27]], { cap: [0.03, 0.1] }),
  fins: [
    { f: fin([0.06, 0, 0.12], [-0.04, 0, 1], [[0, 0, 0.62, 0.115], [0.3, 0.0, 0.52, 0.085], [0.62, -0.02, 0.4, 0.058], [0.95, -0.09, 0.265, 0.038], [1.25, -0.2, 0.13, 0.025], [1.5, -0.33, 0.025, 0.017]], [0.02, 0.04]), pair: true, bones: ['wa', 'wb', 'wc'], joints: [0.08, 0.52, 0.98], len: 1.5, blend: 0.09 },
    { f: loft([[0, 0, 0.075, 0.03], [0.14, 0, 0.078, 0.024], [0.28, -0.012, 0.06, 0.02], [0.36, -0.03, 0.028, 0.017]], { o: [0.62, -0.005, 0.255], a: [0.985, -0.1, -0.14], b: [0.1, 0.995, 0], cap: [0.03, 0.05] }), pair: true, bones: ['horn'], joints: [0], len: 0.36, blend: 0.04 },
    { f: fin([-0.66, 0.05, 0], [-0.55, 1, 0], [[0, 0, 0.07, 0.022], [0.08, -0.02, 0.035, 0.018], [0.13, -0.045, 0.014, 0.014]]), len: 0.13, blend: 0.03 },
  ],
};
const f0 = sculptor(parts), mouth = (x, y, z) => ellipsoid(x, y, z, [0.78, -0.012, 0], [0.3, 0.05, 0.215]) * 0.7;
const f = (x, y, z) => Math.max(f0(x, y, z), -mouth(x, y, z)); f.skin = f0.skin; // the wide-open mouth
const spec = {
  id: 'manta', kind: 'ray', stroke: 'wings', size: 3.1, voice: null, form: { f, fins: parts.fins }, slit: null,
  bounds: [[-1.82, -0.24, -1.7], [1.06, 0.3, 1.7]], detail: 0.0195, soft: 0.05,
  bones: [['root', 0.05, 0], ['head', 1.3, 0], ['jaw', 1.35, 0], ['t1', -0.72, 0.02], ['t2', -1.1, 0.025], ['t3', -1.45, 0.03], ...[1, -1].flatMap((s) => { const n = s > 0 ? 'R' : 'L'; return [['wa' + n, 0.06, 0, 0.2 * s, 'root'], ['wb' + n, 0.04, 0, 0.64 * s, 'wa' + n], ['wc' + n, 0.02, 0, 1.1 * s, 'wb' + n], ['horn' + n, 0.62, -0.005, 0.255 * s, 'root']]; })],
  radius: 1.15, girth: 0.3, wide: 1.45, nose: [0.72, -0.01], eye: [0.6, 0.012, 0.4], eyeZ: 0.292,
  speed: 1.15, fast: 3.6, turn: 0.85, beat: 0.42, sway: 0.5, depth: [2.6, 6.4], leap: 1.5, still: 0.4, hit: [2, 0.7, 3], mouthPink: [0.5, 0.4, 0.42],
  coat: `
    vec3 back = vec3(.035, .045, .06), pale = vec3(.87, .88, .88);
    float edge = sin(p.x * 13. + s * 9.) * .012;
    float up = smoothstep(-.012, .012, p.y - .012 * s);
    vec3 top = mix(back, vec3(.52, .56, .60), smoothstep(.17, .05, abs(p.x - .33 + s * .42 + edge)) * smoothstep(.1, .24, s) * smoothstep(.86, .5, s) * .85);
    vec3 low = pale; low = mix(low, vec3(.30, .32, .35), smoothstep(-.18, -.5, p.x + s * .32) * step(.3, s) * .75);
    vec2 g = p.xz * 9.; vec2 cell = floor(g), h = fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5);
    low = mix(low, back, smoothstep(.2, .14, length(fract(g) - .3 - h * .4)) * step(.62, h.x) * step(p.x, .3) * smoothstep(.75, .55, s));
    float gill = 0.; for (int i = 0; i < 5; i++) gill = max(gill, smoothstep(.009, .004, abs(p.x - .38 + float(i) * .075 + s * .1)));
    low = mix(low, vec3(.16, .16, .19), gill * step(.07, s) * step(s, .21));
    col = mix(low, top, up);
    if (p.x > .6 && s > .2) col = mix(back, col, .25);
    if (p.x > .5 && length(vec3((p.x - .78) / .3, (p.y + .012) / .05, p.z / .215)) < 1.06) col = vec3(.09, .06, .075);
    if (p.x < -.7) col = back;
    shine = .7;`,
  tricks: mantaTricks,
};
export const createManta = (options) => createSwimmer(spec, options);
const pup = { ...spec, id: 'manta-baby', from: 'manta', scale: 0.45 };
export const createMantaBaby = (options) => createSwimmer(pup, options);
