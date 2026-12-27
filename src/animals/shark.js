import { fin, loft, sculptor } from './loft.js';
import { createSwimmer } from './swimmer.js';
import { hammerTricks, reefTricks } from './tricks.js';

// Two sharks. Their tails stand upright and sweep from side to side, and their mouths are underneath.
const scaled = (rows, k) => rows.map((r) => r.map((v) => v * k));

/* ---------- blacktip reef shark ---------- */
const reefSlit = { corner: 0.62, half: 0.0085, soft: 0.05, y: (x) => -0.045 - (x - 0.62) * 0.2 };
const reefParts = {
  slit: reefSlit, blend: 0.03,
  body: loft([[-0.72, 0.012, 0.02, 0.015], [-0.6, 0.012, 0.032, 0.026], [-0.42, 0.008, 0.055, 0.045], [-0.18, 0, 0.094, 0.076], [0.08, 0, 0.124, 0.102], [0.32, 0, 0.13, 0.115], [0.52, 0, 0.112, 0.112], [0.68, 0, 0.083, 0.1], [0.8, 0.004, 0.053, 0.078], [0.88, 0.01, 0.03, 0.05]], { cap: [0.03, 0.08] }),
  fins: [
    { f: fin([0.24, 0.085, 0], [-0.4, 1, 0], [[0, 0, 0.115, 0.019], [0.07, -0.005, 0.085, 0.016], [0.15, -0.03, 0.05, 0.012], [0.23, -0.07, 0.013, 0.008]]), len: 0.23 },
    { f: fin([-0.36, 0.045, 0], [-0.4, 1, 0], [[0, 0, 0.045, 0.011], [0.05, -0.012, 0.026, 0.009], [0.085, -0.035, 0.01, 0.007]]), len: 0.08 },
    { f: fin([-0.38, -0.03, 0], [-0.4, -1, 0], [[0, 0, 0.045, 0.011], [0.05, -0.012, 0.026, 0.009], [0.085, -0.035, 0.01, 0.007]]), len: 0.08 },
    { f: fin([-0.1, -0.06, 0.035], [-0.4, -0.45, 0.8], [[0, 0, 0.055, 0.012], [0.05, -0.008, 0.038, 0.01], [0.105, -0.03, 0.01, 0.007]]), pair: true, len: 0.1 },
    { f: fin([0.39, -0.055, 0.07], [-0.42, -0.24, 0.87], [[0, 0, 0.085, 0.018], [0.1, -0.005, 0.066, 0.015], [0.22, -0.035, 0.04, 0.011], [0.35, -0.085, 0.012, 0.008]]), pair: true, bone: 'fin', len: 0.35 },
    { f: fin([-0.68, 0.01, 0], [-0.8, 0.66, 0], [[0, 0, 0.055, 0.015], [0.12, 0.004, 0.056, 0.012], [0.27, 0, 0.036, 0.009], [0.41, -0.012, 0.014, 0.007]]), len: 0.4 },
    { f: fin([-0.7, 0.0, 0], [-0.42, -0.9, 0], [[0, 0, 0.055, 0.014], [0.09, -0.008, 0.036, 0.011], [0.19, -0.03, 0.01, 0.007]]), len: 0.18 },
  ],
};
const reef = {
  id: 'reefshark', kind: 'shark', size: 1.85, voice: null, form: { f: sculptor(reefParts), fins: reefParts.fins }, slit: reefSlit,
  bounds: [[-1.1, -0.28, -0.46], [0.95, 0.4, 0.46]], detail: 0.0105, soft: 0.09,
  bones: [['root', 0.2, 0], ['head', 0.5, 0], ['jaw', 0.63, -0.05], ['t1', 0.0, 0], ['t2', -0.26, 0], ['t3', -0.48, 0.01], ['t4', -0.66, 0.01], ['finL', 0.38, -0.06, -0.09], ['finR', 0.38, -0.06, 0.09]],
  radius: 0.85, girth: 0.14, nose: [0.78, -0.06], eye: [0.735, 0.016, 0.3], iris: '#c9c3a4', slitEye: 0.45, teeth: { from: 0.65, to: 0.76, n: 7, size: 0.011, half: 0.066, color: '#ffffff', sharp: true }, gills: true,
  speed: 1.0, fast: 4.2, turn: 1.25, beat: 0.85, sway: 1, depth: [2.2, 5.6], leap: 0, hit: [2, 0.6, 0.75], mouthPink: [0.82, 0.5, 0.5],
  coat: `
    vec3 back = vec3(.285, .245, .19), belly = vec3(.90, .885, .85);
    float line = -.012 + .02 * smoothstep(.2, -.3, p.x);
    col = mix(belly, back, smoothstep(-.014, .016, p.y - line));
    col = mix(col, belly, .75 * smoothstep(.012, .0, abs(p.y - line - .012 - .05 * (p.x + .2))) * smoothstep(.25, .1, p.x) * smoothstep(-.5, -.2, p.x)); // the white streak
    if (s > .125) col = mix(belly, back, step(-.075, p.y + (s - .1) * .28));
    float g = 0.; for (int i = 0; i < 5; i++) { float q = .565 - float(i) * .026; g = max(g, smoothstep(.0045, .002, abs(p.x - q + (p.y + .01) * .22))); }
    col *= 1. - .6 * g * smoothstep(.062, .05, abs(p.y + .008)) * step(.05, s) * step(s, .125); // five gills
    float tip = max(smoothstep(.232, .238, p.y) * step(-.2, p.x), smoothstep(.335, .342, s));
    tip = max(tip, smoothstep(.222, .228, p.y) * step(p.x, -.6)); tip = max(tip, smoothstep(-.128, -.134, p.y) * step(p.x, -.5)); tip = max(tip, smoothstep(.103, .108, p.y) * step(p.x, -.33) * step(-.5, p.x)); tip = max(tip, smoothstep(-.09, -.096, p.y) * step(p.x, -.33) * step(-.55, p.x));
    col = mix(col, vec3(.018), tip);
    col = mix(col, vec3(.95), smoothstep(.206, .212, p.y) * (1. - tip) * step(-.2, p.x) * .8);
    shine = .6;`,
  tricks: reefTricks,
};
export const createReefShark = (options) => createSwimmer(reef, options);
const reefPup = { ...reef, id: 'reefshark-baby', from: 'reefshark', scale: 0.5, head: 1.1 };
export const createReefSharkBaby = (options) => createSwimmer(reefPup, options);

/* ---------- hammerhead ---------- */
const K = 1.62, hammerSlit = { corner: 0.96, half: 0.012, soft: 0.07, y: (x) => -0.07 - (x - 0.96) * 0.2 };
const hammerParts = {
  slit: hammerSlit, blend: 0.045,
  body: loft([[-1.16, 0.02, 0.032, 0.024], [-0.97, 0.02, 0.052, 0.042], [-0.68, 0.013, 0.09, 0.072], [-0.3, 0, 0.152, 0.122], [0.13, 0, 0.2, 0.162], [0.52, 0, 0.205, 0.175], [0.84, 0, 0.16, 0.15], [1.04, 0.0, 0.1, 0.12], [1.2, 0.0, 0.058, 0.1]], { cap: [0.05, 0.08] }),
  fins: [
    { f: fin([1.12, 0.005, 0], [-0.02, 0, 1], [[0, 0, 0.13, 0.055], [0.12, 0.015, 0.125, 0.046], [0.24, 0.0, 0.105, 0.04], [0.36, -0.035, 0.085, 0.036], [0.45, -0.06, 0.07, 0.034]], [0.01, 0.05]), pair: true, len: 0.45, blend: 0.05 },
    { f: fin([0.42, 0.14, 0], [-0.32, 1, 0], [[0, 0, 0.19, 0.032], [0.13, -0.01, 0.145, 0.026], [0.3, -0.05, 0.085, 0.018], [0.46, -0.11, 0.02, 0.011]]), len: 0.46 },
    ...[[[-0.58, 0.072, 0], [-0.4, 1, 0]], [[-0.62, -0.05, 0], [-0.4, -1, 0]]].map(([o, d]) => ({ f: fin(o, d, scaled([[0, 0, 0.045, 0.011], [0.05, -0.012, 0.026, 0.009], [0.085, -0.035, 0.01, 0.007]], K)), len: 0.13 })),
    { f: fin([-0.16, -0.1, 0.06], [-0.4, -0.45, 0.8], scaled([[0, 0, 0.055, 0.012], [0.05, -0.008, 0.038, 0.01], [0.105, -0.03, 0.01, 0.007]], K)), pair: true, len: 0.16 },
    { f: fin([0.6, -0.1, 0.11], [-0.4, -0.28, 0.87], [[0, 0, 0.125, 0.027], [0.14, -0.005, 0.095, 0.022], [0.3, -0.045, 0.055, 0.016], [0.45, -0.1, 0.018, 0.011]]), pair: true, bone: 'fin', len: 0.45 },
    { f: fin([-1.1, 0.016, 0], [-0.78, 0.68, 0], scaled([[0, 0, 0.055, 0.015], [0.12, 0.004, 0.056, 0.012], [0.29, 0, 0.036, 0.009], [0.46, -0.012, 0.014, 0.007]], K)), len: 0.72 },
    { f: fin([-1.13, 0.0, 0], [-0.42, -0.9, 0], scaled([[0, 0, 0.055, 0.014], [0.09, -0.008, 0.036, 0.011], [0.19, -0.03, 0.01, 0.007]], K)), len: 0.3 },
  ],
};
const hammer = {
  id: 'hammerhead', kind: 'shark', size: 2.9, voice: null, form: { f: sculptor(hammerParts), fins: hammerParts.fins }, slit: hammerSlit,
  bounds: [[-1.85, -0.45, -0.62], [1.4, 0.68, 0.62]], detail: 0.0165, soft: 0.13,
  bones: [['root', 0.3, 0], ['head', 0.82, 0], ['jaw', 0.97, -0.07], ['t1', 0.0, 0], ['t2', -0.42, 0.01], ['t3', -0.78, 0.02], ['t4', -1.07, 0.02], ['finL', 0.58, -0.11, -0.14], ['finR', 0.58, -0.11, 0.14]],
  radius: 1.35, girth: 0.22, nose: [1.1, -0.09], eye: [1.075, 0.006, 0.42], eyeAt: 0.45, iris: '#d8c26a', slitEye: 0.55, teeth: { from: 1.0, to: 1.1, n: 6, size: 0.013, half: 0.075, color: '#ffffff', sharp: true }, gills: true, level: true, // it does not lean when it turns
  speed: 1.05, fast: 4.0, turn: 1.1, beat: 0.62, sway: 1, depth: [1.6, 4.4], leap: 0, hit: [3.1, 0.9, 1.1], mouthPink: [0.82, 0.5, 0.5],
  coat: `
    vec3 back = vec3(.235, .245, .235), belly = vec3(.89, .88, .85);
    float line = -.03 + .02 * smoothstep(.3, -.4, p.x) + .028 * smoothstep(.85, 1.0, p.x);
    col = mix(belly, back, smoothstep(-.022, .025, p.y - line));
    if (s > .19 && p.x < .8) col = mix(belly, back, step(-.115, p.y + (s - .15) * .32));
    float g = 0.; for (int i = 0; i < 5; i++) { float q = .845 - float(i) * .04; g = max(g, smoothstep(.007, .003, abs(p.x - q + (p.y + .02) * .2))); }
    col *= 1. - .6 * g * smoothstep(.1, .08, abs(p.y + .012)) * step(.07, s) * step(s, .19);
    col = mix(col, vec3(.05), .8 * smoothstep(.52, .56, s) * step(p.x, .5));
    shine = .6;`,
  tricks: hammerTricks,
};
export const createHammerhead = (options) => createSwimmer(hammer, options);
const hammerPup = { ...hammer, id: 'hammerhead-baby', from: 'hammerhead', scale: 0.42, head: 1.1 };
export const createHammerheadBaby = (options) => createSwimmer(hammerPup, options);
