import { fin, loft, sculptor } from './loft.js';
import { createSwimmer } from './swimmer.js';
import { orcaTricks } from './tricks.js';
import { mix, smoothstep } from '../lib/sdf.js';

// Orca: big, black and white, with a tall straight fin and round paddles.
const slit = { corner: 2.12, half: 0.022, soft: 0.2, y: (x) => mix(-0.2, -0.13, smoothstep(2.1, 3, x)) };
const parts = {
  slit, blend: 0.1,
  body: loft([[-2.85, 0.06, 0.09, 0.06], [-2.5, 0.07, 0.17, 0.09], [-2.0, 0.06, 0.29, 0.17], [-1.4, 0.03, 0.46, 0.35], [-0.6, 0, 0.64, 0.56], [0.3, -0.01, 0.72, 0.67], [1.1, -0.01, 0.68, 0.64], [1.8, 0, 0.58, 0.55], [2.3, 0, 0.47, 0.45], [2.7, -0.02, 0.36, 0.34], [3.02, -0.05, 0.26, 0.25]], { cap: [0.1, 0.42] }),
  fins: [
    { f: fin([-0.05, 0.5, 0], [-0.12, 1, 0], [[0, 0, 0.5, 0.085], [0.3, -0.03, 0.4, 0.07], [0.8, -0.13, 0.24, 0.05], [1.35, -0.24, 0.08, 0.03]]), len: 1.35 },
    { f: fin([1.22, -0.33, 0.4], [-0.5, -0.5, 0.72], [[0, 0, 0.19, 0.07], [0.35, 0, 0.27, 0.075], [0.75, -0.03, 0.33, 0.06], [1.08, -0.08, 0.24, 0.04]], [0.02, 0.22]), pair: true, bone: 'fin', len: 1.08 },
    { f: fin([-2.72, 0.06, 0], [-0.12, 0, 1], [[0, 0, 0.3, 0.07], [0.35, -0.03, 0.29, 0.055], [0.7, -0.13, 0.19, 0.042], [1.02, -0.29, 0.06, 0.03]]), pair: true, len: 1 },
  ],
};
const spec = {
  id: 'orca', kind: 'whale', size: 6, voice: 'orca', form: { f: sculptor(parts), fins: parts.fins }, slit,
  bounds: [[-3.25, -1.25, -1.35], [3.15, 2.1, 1.35]], detail: 0.034, soft: 0.28,
  bones: [['root', 0.3, 0], ['head', 1.75, 0], ['jaw', 2.15, -0.2], ['t1', -0.5, 0], ['t2', -1.3, 0.03], ['t3', -2.05, 0.06], ['t4', -2.6, 0.06], ['finL', 1.2, -0.35, -0.46], ['finR', 1.2, -0.35, 0.46]],
  radius: 2.6, girth: 0.72, nose: [2.95, -0.16], hole: [2.0, 0.62], eye: [2.2, -0.06, 0.85], teeth: { from: 2.25, to: 2.86, n: 9, size: 0.055, half: 0.24, color: '#fbf6e6' },
  speed: 1.5, fast: 5.2, turn: 0.55, beat: 0.42, sway: 1, depth: [2.6, 5.4], breath: 26, leap: 1.5, hit: [6, 1.9, 1.9], mouthPink: [0.86, 0.45, 0.47],
  coat: `
    vec3 blackish = vec3(.016, .018, .024), pale = vec3(.90, .91, .88); float w = 0.;
    float bend = p.x + .75 * (p.y + .45);
    float line = mix(-.47, -.17, smoothstep(1.55, 2.35, p.x)) + .40 * exp(-pow((bend + 1.05) / .34, 2.)) - .5 * smoothstep(-1.5, -2.2, p.x) - .10 * exp(-pow((p.x - 1.05) / .4, 2.));
    w = smoothstep(.014, -.014, p.y - line);
    w *= 1. - smoothstep(.30, .33, s) * smoothstep(.45, .6, p.x) * smoothstep(1.75, 1.6, p.x) * step(p.y, 0.); // the paddles stay black
    vec2 e = p.xy - vec2(1.98, .17); e = vec2(e.x * .96 + e.y * .26, e.y * .96 - e.x * .26);
    w = max(w, smoothstep(1.04, .96, length(e / vec2(.33, .125))) * step(.12, s)); // the white patch above the eye
    if (p.x < -2.35 && p.y < .055) w = smoothstep(.1, .16, s); // white under the tail
    if (p.y > 1.) w = 0.;
    col = mix(blackish, pale, w);
    float saddle = smoothstep(.12, -.12, length((p.xy - vec2(-.78, .50)) / vec2(.55, .20)) - 1.) * step(.02, s) * step(p.y, .72);
    col = mix(col, vec3(.30, .32, .35), saddle * .8 * (1. - w));
    col *= 1. - .7 * smoothstep(.07, .05, length((p.xz - vec2(2.0, 0.)) * vec2(.8, 1.))) * step(.3, p.y);
    shine = 1. - w * .55;`,
  tricks: orcaTricks,
};
export const createOrca = (options) => createSwimmer(spec, options);
// newborn orcas have a warm, peachy tint where they will be white
const calf = { ...spec, id: 'orca-baby', from: 'orca', scale: 0.42, head: 1.14, coat: spec.coat.replace('vec3(.90, .91, .88)', 'vec3(.95, .74, .54)') };
export const createOrcaBaby = (options) => createSwimmer(calf, options);
