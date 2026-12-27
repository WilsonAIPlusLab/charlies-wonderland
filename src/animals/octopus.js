import { loft, sculptor } from './loft.js';
import { createSwimmer } from './swimmer.js';
import { octopusTricks } from './tricks.js';

// Octopus. It swims bag first with its arms trailing (so the bag points to +X); on the sand it stands up on its arms.
const ARMS = [22.5, 67.5, 112.5, 157.5].map((d) => (d * Math.PI) / 180), JOINTS = [0, 0.2, 0.44, 0.7], OUT = 0.69, BACK = 0.724;
const parts = {
  blend: 0.07,
  body: loft([[-0.14, 0, 0.1, 0.1], [-0.02, 0, 0.14, 0.15], [0.12, 0, 0.13, 0.15], [0.26, 0.01, 0.19, 0.2], [0.44, 0.02, 0.225, 0.235], [0.62, 0.02, 0.19, 0.2], [0.76, 0.01, 0.1, 0.11]], { cap: [0.06, 0.12] }),
  lumps: [[[0.055, -0.02, 0.135], [0.062, 0.062, 0.052], 0.05, 1], [[0.12, -0.15, 0], [0.05, 0.05, 0.035], 0.03]],
  fins: ARMS.map((q, i) => ({ f: loft([[0, 0, 0.082, 0.082], [0.2, 0, 0.066, 0.066], [0.5, 0, 0.044, 0.044], [0.8, 0, 0.026, 0.026], [1.02, 0, 0.0145, 0.0145]], { o: [-0.07, 0.085 * Math.cos(q), 0.085 * Math.sin(q)], a: [-BACK, OUT * Math.cos(q), OUT * Math.sin(q)], b: [OUT, BACK * Math.cos(q), BACK * Math.sin(q)], cap: [0.04, 0.03] }), pair: true, bones: [1, 2, 3, 4].map((j) => `a${i}${j}`), joints: JOINTS, len: 1.02, blend: 0.075 })),
};
const spec = {
  id: 'octopus', kind: 'octopus', stroke: 'arms', arms: ARMS, stands: 0.3, level: true, size: 1.7, voice: null, form: { f: sculptor(parts), fins: parts.fins }, slit: null,
  bounds: [[-0.9, -0.84, -0.84], [0.84, 0.84, 0.84]], detail: 0.0135, soft: 0.06,
  bones: [['root', 0, 0], ['head', 0.17, 0], ['jaw', 0.2, 0], ...ARMS.flatMap((q, i) => [1, -1].flatMap((s) => JOINTS.map((l, j) => { const n = s > 0 ? 'R' : 'L', r = 0.085 + OUT * l; return [`a${i}${j + 1}${n}`, -0.07 - BACK * l, r * Math.cos(q), r * Math.sin(q) * s, j ? `a${i}${j}${n}` : 'root']; })))],
  radius: 0.6, girth: 0.2, nose: [-0.12, 0], hole: [0.12, -0.18], eye: [0.055, -0.02, 0.62], eyeOn: 'root', iris: '#e9b93c', slitEye: 0.34,
  speed: 0.95, fast: 4.2, turn: 1.4, beat: 0.62, sway: 1, depth: [1.8, 4], leap: 0, hit: [1.7, 1.1, 1.1], mouthPink: [0.8, 0.5, 0.5],
  coat: `
    float r = length(p.yz), l = max(0., (-.07 - p.x) / .724), mid = .085 + l * .69, thick = mix(.08, .016, clamp(l, 0., 1.));
    vec3 q3 = p * 17.; float n = .5 + .25 * (sin(q3.x * 1.3 + sin(q3.y * 1.2) * 1.7) + sin(q3.z * 1.5 + sin(q3.x * .9) * 1.6));
    float bump = sin(p.x * 95. + sin(p.y * 60.) * 1.5) * sin(p.y * 88. + sin(p.z * 70.)) * sin(p.z * 92.);
    vec3 a = mix(vec3(.62, .17, .075), uMood.rgb, uMood.a), b = mix(vec3(.80, .34, .15), uMood.rgb * 1.35 + .06, uMood.a);
    col = mix(a, b, smoothstep(.35, .75, n)) * (1. + .18 * bump);
    if (l > .03) {
      float under = smoothstep(.12, -.12, (r - mid) / thick);
      vec3 pale = mix(vec3(.93, .74, .62), uMood.rgb * .5 + .5, uMood.a * .5);
      float turn = mod(atan(p.z, p.y) + 6.28318, .785398) - .3927, side = turn * r, gap = mix(.052, .022, clamp(l, 0., 1.));
      float ring = length(vec2(mod(l, gap) - gap * .5, abs(side) - thick * .42)) / (gap * .5);
      pale = mix(pale, pale * vec3(.62, .45, .42), smoothstep(.25, .1, abs(ring - .72)));
      col = mix(col, pale, under);
    }
    shine = .75;`,
  tricks: octopusTricks,
};
export const createOctopus = (options) => createSwimmer(spec, options);
const baby = { ...spec, id: 'octopus-baby', from: 'octopus', scale: 0.42, coat: spec.coat.replace('vec3(.62, .17, .075)', 'vec3(.72, .30, .16)').replace('vec3(.80, .34, .15)', 'vec3(.90, .52, .30)') };
export const createOctopusBaby = (options) => createSwimmer(baby, options);
