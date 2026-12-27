import { fin, loft, sculptor } from './loft.js';
import { createSwimmer } from './swimmer.js';
import { turtleTricks } from './tricks.js';
import { ellipsoid, smin, smoothstep } from '../lib/sdf.js';

// Green sea turtle: a smooth domed shell, a beak, and long front flippers that beat like wings.
const slit = { corner: 0.79, half: 0.007, soft: 0.04, y: (x) => 0.018 - 0.03 * smoothstep(0.86, 0.95, x) };
const neck = loft([[0.36, -0.01, 0.1, 0.13], [0.55, 0.01, 0.082, 0.09], [0.76, 0.03, 0.08, 0.08]], { cap: [0.05, 0.05] });
const shell = (x, y, z) => {
  const w = z * (1 + 0.32 * smoothstep(0.05, -0.62, x)), dome = ellipsoid(x, y, w, [0, 0, 0], [0.6, y > 0 ? 0.25 : 0.12, 0.47]) * 0.7;
  return smin(dome, ellipsoid(x, y, w, [0, 0.005, 0], [0.635, 0.032, 0.505]) * 0.7, 0.03); // with a rim all round
};
const parts = {
  slit, blend: 0.03, body: (x, y, z) => smin(shell(x, y, z), neck(x, y, z), 0.03),
  lumps: [[[0.82, 0.045, 0], [0.135, 0.095, 0.088], 0.03], [[0.92, 0.02, 0], [0.055, 0.05, 0.05], 0.03], [[-0.62, -0.02, 0], [0.1, 0.03, 0.03], 0.02]],
  fins: [
    { f: fin([0.36, -0.045, 0.27], [-0.42, -0.12, 1], [[0, 0, 0.1, 0.034], [0.16, 0.015, 0.125, 0.032], [0.36, 0.0, 0.105, 0.025], [0.58, -0.05, 0.065, 0.019], [0.78, -0.13, 0.022, 0.014]]), pair: true, bones: ['fa', 'fb'], joints: [0, 0.34], len: 0.78 },
    { f: fin([-0.44, -0.045, 0.2], [-0.85, -0.05, 0.62], [[0, 0, 0.06, 0.028], [0.14, 0, 0.09, 0.024], [0.28, -0.01, 0.075, 0.018], [0.36, -0.02, 0.03, 0.013]]), pair: true, bones: ['h'], joints: [0], len: 0.36 },
  ],
};
const spec = {
  id: 'turtle', kind: 'reptile', stroke: 'flippers', air: true, size: 1.65, voice: null, form: { f: sculptor(parts), fins: parts.fins }, slit,
  bounds: [[-0.86, -0.26, -1.12], [1.02, 0.32, 1.12]], detail: 0.0135, soft: 0.06,
  bones: [['root', 0, 0], ['head', 0.56, 0.01], ['jaw', 0.8, 0.01], ...[1, -1].flatMap((s) => { const n = s > 0 ? 'R' : 'L'; return [['fa' + n, 0.36, -0.045, 0.27 * s, 'root'], ['fb' + n, 0.23, -0.082, 0.585 * s, 'fa' + n], ['h' + n, -0.44, -0.045, 0.2 * s, 'root']]; })],
  radius: 0.85, girth: 0.24, nose: [0.96, 0.0], hole: [0.95, 0.06], eye: [0.862, 0.06, 0.36],
  speed: 0.75, fast: 2.6, turn: 0.95, beat: 0.4, sway: 1, depth: [2, 6.6], breath: 26, leap: 0, still: 0.12, neck: true, hit: [2, 0.7, 1.9], mouthPink: [0.85, 0.55, 0.5],
  coat: `
    vec3 cream = vec3(.80, .70, .42), olive = vec3(.20, .23, .085);
    float n = abs(sin(p.x * 31. + sin(s * 21.) * 1.3) * sin(s * 29. + sin(p.x * 23.) * 1.4));
    col = mix(cream, olive * (.8 + .5 * n), smoothstep(.1, .24, n));
    col = mix(vec3(.86, .80, .56), col, smoothstep(-.075, -.045, p.y)); // pale below
    float w = s * (1. + .32 * smoothstep(.05, -.62, p.x)), e = length(vec2(p.x / .635, w / .505));
    if (e < 1.02 && p.x < .66) {
      if (p.y > .012) { // the plates of the shell, each with rays of brown and gold
        vec2 q = vec2(p.x, s); float a = 9., b = 9.; vec2 c = vec2(0.);
        for (int i = 0; i < 9; i++) {
          vec2 k = i < 5 ? vec2(.46 - float(i) * .235, 0.) : vec2(.32 - float(i - 5) * .235, .275 - .02 * abs(float(i) - 6.));
          float g = length((q - k) * vec2(1., .82)); if (g < a) { b = a; a = g; c = k; } else b = min(b, g);
        }
        vec2 r = q - c + vec2(.09, 0.); float ray = sin(atan(r.y, r.x) * 15. + c.x * 9.) * .5 + .5;
        col = mix(vec3(.17, .10, .035), vec3(.50, .31, .085), ray * smoothstep(.0, .1, a));
        col = mix(vec3(.66, .54, .27), col, smoothstep(.008, .024, b - a));
        if (e > .86) { float m = abs(fract(atan(w * 1.25, p.x) * 4.2) - .5); col = mix(vec3(.66, .54, .27), vec3(.34, .22, .07), smoothstep(.02, .09, m) * smoothstep(.86, .885, e)); }
        shine = 1.;
      } else col = vec3(.86, .78, .50);
    }
    if (p.x > .9) col = mix(col, vec3(.42, .36, .17), .7);
    shine *= .8;`,
  tricks: turtleTricks,
};
export const createTurtle = (options) => createSwimmer(spec, options);
const baby = { ...spec, id: 'turtle-baby', from: 'turtle', scale: 0.4, head: 1.25 };
export const createTurtleBaby = (options) => createSwimmer(baby, options);
