import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bumps, matte, mesh, narrator, table } from './things.js';

// Nothing about the huddle is drawn in advance. Every penguin makes a little heat and loses it to the air: faster when its sides are open, much
// faster when the wind reaches it, slower behind and between others. Cold ones on the windy side leave, walk around and join again on the sheltered
// side, so those who were at the edge become the middle (Zitterbart and others, 2011: small steps that pass through the huddle like a wave; here
// about ten times faster than in life). In still air the middle grows too warm, and they spread out.
const TOP = 0.4, ICE = TOP + 0.17, H = 0.6, D0 = 0.198, N = 24, LONE = 0, STAR = 1, MUM = 23, AIR = -22, TAU = Math.PI * 2, S = THREE.MathUtils.smoothstep, L = THREE.MathUtils.lerp, V = (x, y, z) => new THREE.Vector3(x, y, z);
const ground = (x, z) => ICE + 0.011 * bumps(x * 1.6 + 4, 3.1, z * 4.5, 2), turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

/* a closed skin through rings: f(angle 0..1 with the front in the middle, 0..1 from one end to the other) */
function loft(nu, nv, f) {
  const pos = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f((i / nu) * TAU - Math.PI, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; const v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } // no seam at the back
  return g;
}
const rings = (list) => { const c = new THREE.CatmullRomCurve3(list.map(([y, x, z]) => V(x, y, z))), m = new THREE.CatmullRomCurve3(list.map(([y, , , o = 0]) => V(o, y, 0))), p = V(0, 0, 0), q = V(0, 0, 0); return (v) => { c.getPoint(v, p); m.getPoint(v, q); return [p.y, Math.max(0, p.x), Math.max(0, p.z), q.x]; }; };
const orb = (r, x, y, z, a = 1, b = 1, c = 1, n = 10, m = 7) => new THREE.SphereGeometry(r, n, m).scale(a, b, c).translate(x, y, z), join = (...g) => mergeGeometries(g.map((o) => { const k = o.clone(); k.deleteAttribute('uv'); return k; }));

/* an emperor penguin, one unit tall, facing +Z; the parts that move are separate */
const bodyRing = rings([[0.12, 0, 0], [0.095, 0.05, 0.055], [0.045, 0.088, 0.1], [0.05, 0.112, 0.12], [0.1, 0.142, 0.143, 0.002], [0.2, 0.162, 0.158, 0.005], [0.33, 0.166, 0.16, 0.008], [0.46, 0.154, 0.146, 0.008], [0.56, 0.134, 0.128, 0.006], [0.64, 0.109, 0.106, 0.004], [0.7, 0.089, 0.091, 0.005], [0.755, 0.079, 0.082, 0.009], [0.8, 0.066, 0.07, 0.012], [0.83, 0.02, 0.02, 0.012]]);
const bodyGeo = (nu = 30, nv = 20) => loft(nu, nv, (a, v) => { const [y, x, z, o] = bodyRing(v), tail = v > 0.12 && y < 0.2 ? S(-Math.cos(a), 0.8, 1) * (1 - y / 0.2) : 0; return [Math.sin(a) * x, y - 0.03 * tail, Math.cos(a) * z * (Math.cos(a) > 0 ? 1.07 : 0.9) + o - 0.06 * tail]; });
const headRing = rings([[-0.075, 0.03, 0.03], [-0.055, 0.0795, 0.083], [0, 0.0725, 0.077, 0.001], [0.045, 0.063, 0.069, 0.006], [0.085, 0.0585, 0.07, 0.013], [0.12, 0.053, 0.0655, 0.016], [0.15, 0.039, 0.05, 0.013], [0.166, 0.02, 0.027, 0.009], [0.17, 0, 0, 0.008]]);
const beak = (s, r, y0) => { const g = loft(8, 6, (a, v) => { const k = r * (1 - v) ** 0.7 + 0.0012; return [Math.sin(a) * k * 0.8, y0 + Math.cos(a) * k * s - 0.018 * v * v - 0.008 * v, 0.066 + 0.112 * v]; }); return g; };
const headGeo = () => join(loft(24, 14, (a, v) => { const [y, x, z, o] = headRing(v); return [Math.sin(a) * x, y, Math.cos(a) * z + o]; }), beak(0.95, 0.0135, 0.094), orb(0.0085, 0.0515, 0.108, 0.043, 1, 1, 1, 8, 6), orb(0.0085, -0.0515, 0.108, 0.043, 1, 1, 1, 8, 6));
const flipGeo = () => { const g = new THREE.SphereGeometry(1, 12, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (1 - p.getY(i)) / 2, w = 0.024 + 0.026 * S(t, 0, 0.35) - 0.03 * S(t, 0.45, 1); p.setXYZ(i, p.getX(i) * 0.0095 * (1.3 - 0.7 * t) + 0.012 * Math.sin(t * 2.6), 0.012 - t * 0.35, p.getZ(i) * w - 0.03 * t * t); } g.deleteAttribute('uv'); g.computeVertexNormals(); return g; };
const footGeo = () => join(orb(0.026, 0, 0.018, 0.002, 1.05, 0.72, 1.35, 8, 5), ...[-1, 0, 1].map((s) => orb(0.0125, s * 0.0235, 0.0115, 0.058 - Math.abs(s) * 0.008, 0.95, 0.85, 3.1, 6, 5).applyMatrix4(new THREE.Matrix4().makeRotationY(s * 0.16))), ...[-1, 0, 1].map((s) => orb(0.0055, s * 0.036, 0.009, 0.098 - Math.abs(s) * 0.012, 0.8, 0.8, 2.6, 5, 3)));
const chickGeo = () => join(orb(0.05, 0, 0, 0, 0.98, 1.12, 0.95, 18, 13), orb(0.037, 0, 0.068, 0.009, 0.98, 1, 1.04, 18, 13), orb(0.0085, 0, 0.061, 0.049, 0.75, 0.6, 1.7, 8, 6), orb(0.0062, 0.0215, 0.077, 0.036, 1, 1, 1, 8, 6), orb(0.0062, -0.0215, 0.077, 0.036, 1, 1, 1, 8, 6), orb(0.02, 0.046, -0.008, 0.012, 0.42, 1.5, 0.9, 8, 6), orb(0.02, -0.046, -0.008, 0.012, 0.42, 1.5, 0.9, 8, 6));

const HEAT = `vec3 heatCol(float t) { t = clamp(t, 0.0, 1.0); vec3 c = mix(vec3(0.010, 0.020, 0.140), vec3(0.030, 0.100, 0.560), smoothstep(0.0, 0.22, t)); c = mix(c, vec3(0.330, 0.050, 0.500), smoothstep(0.22, 0.46, t)); c = mix(c, vec3(0.850, 0.120, 0.090), smoothstep(0.44, 0.64, t)); c = mix(c, vec3(1.000, 0.420, 0.020), smoothstep(0.62, 0.82, t)); return mix(c, vec3(1.000, 0.860, 0.330), smoothstep(0.82, 1.0, t)); }`;
const PAINT = {
  body: `float a = atan(abs(vGrain.x), vGrain.z), y = vGrain.y; float e = y < 0.6 ? mix(1.74, 1.50, smoothstep(0.32, 0.6, y)) : y < 0.665 ? mix(1.50, 1.08, smoothstep(0.6, 0.665, y)) : mix(1.08, 2.02, smoothstep(0.665, 0.735, y));
    float tips = noise3(vec3(a * 16.0, y * 95.0, 1.0)), dark = smoothstep(-0.035, 0.035, a - e + 0.05 * (tips - 0.5)); vec3 back = mix(vec3(0.012, 0.015, 0.022), vec3(0.070, 0.092, 0.125), smoothstep(0.04, 0.6, a - e) * smoothstep(0.74, 0.6, y)) * (0.72 + 0.62 * tips);
    vec3 front = mix(vec3(0.900, 0.880, 0.820), vec3(0.930, 0.690, 0.230), smoothstep(0.52, 0.76, y) * (0.55 + 0.45 * smoothstep(0.2, 1.1, a))); front = mix(front, vec3(0.930, 0.500, 0.045), smoothstep(0.70, 0.78, y) * smoothstep(0.55, 1.0, a)); front *= 0.93 + 0.12 * tips; diffuseColor.rgb = mix(front, back, dark);
    if (!gl_FrontFacing || (y < 0.118 && length(vGrain.xz) < 0.088)) diffuseColor.rgb = vec3(0.520, 0.270, 0.230);`,
  head: `float a = atan(abs(vGrain.x), vGrain.z - 0.01), y = vGrain.y; vec3 black = vec3(0.011, 0.012, 0.016), gold = mix(vec3(0.930, 0.490, 0.040), vec3(0.930, 0.700, 0.260), smoothstep(0.9, 0.2, a));
    float ear = smoothstep(0.0, 0.02, 0.088 - y - 1.2 * pow(abs(a - 1.5), 2.6)) * smoothstep(0.62, 0.78, a + 0.6 * smoothstep(0.035, -0.02, y)) , low = smoothstep(0.012, -0.012, y - 0.03 * a) ; float nape = smoothstep(1.98, 2.06, a); diffuseColor.rgb = mix(black, gold, max(ear, low) * (1.0 - nape));
    if (vGrain.z > 0.083 && y > 0.04 && y < 0.108) { float side = smoothstep(0.004, 0.0068, abs(vGrain.x) + 0.0025 * vGrain.z / 0.1), under = 0.0905 - 0.150 * (vGrain.z - 0.083); diffuseColor.rgb = mix(vec3(0.020, 0.018, 0.020), vec3(0.780, 0.210, 0.120), side * smoothstep(0.0012, 0.0, abs(y - under + 0.003) - 0.0032) * smoothstep(0.165, 0.145, vGrain.z)); }
    if (length(vec3(abs(vGrain.x), y, vGrain.z) - vec3(0.0515, 0.108, 0.043)) < 0.0095) diffuseColor.rgb = vec3(0.030, 0.014, 0.008);`,
  flip: `float t = (0.012 - vGrain.y) / 0.35, inside = smoothstep(0.003, -0.003, vGrain.x - 0.012 * sin(t * 2.6)); diffuseColor.rgb = mix(vec3(0.030, 0.040, 0.055) * (0.75 + 0.6 * noise3(vGrain * vec3(1.0, 130.0, 90.0))), vec3(0.880, 0.870, 0.840), inside * smoothstep(0.98, 0.9, t));`,
  foot: `diffuseColor.rgb = vec3(0.030, 0.028, 0.030) * (0.8 + 0.7 * noise3(vGrain * vec3(200.0, 1.0, 320.0)));`,
  chick: `float a = atan(abs(vGrain.x), vGrain.z - 0.004), y = vGrain.y; vec3 down = vec3(0.420, 0.440, 0.470) * (0.75 + 0.5 * noise3(vGrain * 210.0)); float headk = smoothstep(0.030, 0.037, y), mask = smoothstep(1.42, 1.26, a + 9.0 * abs(y - 0.066)) * smoothstep(0.002, 0.007, a * 0.021 + 0.076 - y); vec3 hd = mix(vec3(0.012), vec3(0.860), mask); diffuseColor.rgb = mix(down, hd, headk);
    if (vGrain.z > 0.0485 && y > 0.05) diffuseColor.rgb = vec3(0.030, 0.027, 0.028); if (length(vec3(abs(vGrain.x), y, vGrain.z) - vec3(0.0215, 0.077, 0.036)) < 0.0068) diffuseColor.rgb = vec3(0.010);`,
  egg: `float a = atan(vGrain.z, vGrain.x) + 3.1416, zig = 0.007 * (abs(fract(a * 2.3) - 0.5) * 4.0 - 1.0) + 0.003 * sin(a * 7.0), ln = abs(vGrain.x * 0.35 + vGrain.y - zig); diffuseColor.rgb = vec3(0.780, 0.830, 0.740) * (0.93 + 0.1 * noise3(vGrain * 160.0)); if (aEgg > 0.0 && a < aEgg * 6.4 && ln < 0.0016 * (0.4 + aEgg)) diffuseColor.rgb *= 0.12;`,
  ice: `vec3 on = normalize(cross(dFdx(vGrain), dFdy(vGrain))); float h = clamp((vGrain.y - LOW) / TALL, 0.0, 1.0), up = smoothstep(0.30, 0.62, abs(on.y)) * smoothstep(SNOW, SNOW + 0.25, h), band = noise3(vec3(vGrain.x * 1.6, vGrain.y * 34.0, vGrain.z * 1.6)), vein = smoothstep(0.03, 0.0, abs(noise3(vGrain * vec3(3.0, 2.2, 3.0)) - 0.5));
    vec3 blue = mix(vec3(0.055, 0.250, 0.420), vec3(0.460, 0.720, 0.850), smoothstep(-0.1, 0.95, h + 0.35 * (band - 0.5))); blue = mix(blue, vec3(0.700, 0.880, 0.950), 0.4 * vein); vec3 snow = vec3(0.760, 0.830, 0.910) * (0.95 + 0.09 * noise3(vGrain * vec3(9.0, 30.0, 30.0))); diffuseColor.rgb = mix(blue, snow, max(up, smoothstep(0.93, 0.98, h)));`,
};

export function createHuddle({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.72, 2.24, TOP, 0));
  const see = { value: 0 };
  /* the fine grain of the shared surfaces, a pattern painted on by place, and over both what a heat camera would show */
  const coat = (kind, rough, grain, extra = {}, warm = 0) => {
    const m = matte('#ffffff', rough, grain), before = m.onBeforeCompile, fixed = !!extra.LOW; m.defines = { ...m.defines, ...extra };
    m.onBeforeCompile = (s) => {
      before(s); s.uniforms.uSee = see;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHeat;' + (fixed ? '' : 'attribute float aHeat;') + (kind === 'body' ? 'attribute float aLift;' : '') + (kind === 'egg' ? 'attribute float aCrack; varying float aEgg;' : ''))
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat = ' + (fixed ? '-1.0' : 'aHeat') + ';' + (kind === 'egg' ? 'aEgg = aCrack;' : '') + (kind === 'body' ? 'float fr = smoothstep(-0.03, 0.07, position.z) * (1.0 - smoothstep(0.035, 0.26, position.y)); transformed.y += aLift * fr * 0.115; transformed.z += aLift * fr * 0.035;' : ''));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHeat; uniform float uSee;' + (kind === 'egg' ? 'varying float aEgg;' : '')).replace('#include <color_fragment>', '#include <color_fragment>\n{' + PAINT[kind] + '}')
        .replace('#include <opaque_fragment>', `{ float ht = vHeat < -0.5 ? 0.05 + 0.05 * noise3(vGrain * 9.0) : vHeat + ${warm.toFixed(2)} + 0.05 * (noise3(vGrain * 14.0) - 0.5); outgoingLight = mix(outgoingLight, heatCol(ht) * (0.50 + 0.50 * abs(normal.z)), uSee); }\n#include <opaque_fragment>`).replace('void main() {', HEAT + '\nvoid main() {');
    };
    m.customProgramCacheKey = () => 'huddle' + kind + grain; return m;
  };

  /* the sea, frozen thick: snow on top, blue ice below; and icebergs frozen into it */
  const slabMat = coat('ice', 0.72, 'paint', { LOW: TOP.toFixed(3), TALL: '0.180', SNOW: '0.640' }), edge = (a, x, z, n) => { const c = Math.abs(Math.cos(a)) / z, s = Math.abs(Math.sin(a)) / x; return 1 / (s ** n + c ** n) ** (1 / n); };
  root.add(mesh(loft(130, 22, (a, v) => { const q = V(Math.sin(a), 0, Math.cos(a)), R = edge(a, 1.78, 1.05, 7); if (v < 0.27) { const h = v / 0.27, r = R * (0.985 + 0.02 * bumps(q.x * 5, h * 2.2, q.z * 5, 3)) - 0.012 * h * h; return [q.x * r, TOP + 0.002 + h * (ground(q.x * R * 0.97, q.z * R * 0.97) - TOP - 0.012), q.z * r]; } const k = (1 - (v - 0.27) / 0.73) * 0.975, x = q.x * R * k, z = q.z * R * k; return [x, ground(x, z), z]; }), slabMat)); root.children.at(-1).castShadow = false;
  const bergMat = coat('ice', 0.6, 'paint', { LOW: (ICE - 0.02).toFixed(3), TALL: '0.700', SNOW: '0.350' });
  const berg = (x, z, w, d, h, s) => loft(w > 0.3 ? 64 : 30, w > 0.3 ? 22 : 12, (a, v) => { const q = V(Math.sin(a), 0, Math.cos(a)), up = Math.min(1, v / 0.66), R = edge(a, w, d, 4), y = ICE - 0.03 + up * h * (1 + 0.16 * bumps(q.x * 1.2 + s, 1, q.z * 1.2, 2)), chip = 0.11 * bumps(q.x * 3.2 + s, up * 2.4, q.z * 3.2 + s, 3), r = R * (1 - 0.12 * up + chip + 0.05 * Math.round(3 * bumps(q.x * 2 + s, up * 1.2, q.z * 2, 1)) / 3); if (v <= 0.66) return [x + q.x * r, y, z + q.z * r]; const k = 1 - (v - 0.66) / 0.34, u = q.x * r * k, t = q.z * r * k; return [x + u, y * k + (1 - k) * (ICE - 0.03 + h * 1.03) + 0.02 * bumps(u * 6, s, t * 6, 2) * (1 - k), z + t]; });
  root.add(mesh(mergeGeometries([berg(0.98, -0.74, 0.6, 0.2, 0.7, 3), berg(0.2, -0.86, 0.26, 0.12, 0.34, 8), berg(-1.2, -0.76, 0.42, 0.18, 0.5, 5), berg(1.6, -0.42, 0.1, 0.1, 0.14, 2), berg(-1.6, -0.36, 0.09, 0.12, 0.11, 6)]), bergMat));

  /* the penguins */
  const inst = (geo, mat, n, cast = true) => { geo.setAttribute('aHeat', new THREE.InstancedBufferAttribute(new Float32Array(n), 1)); const o = new THREE.InstancedMesh(geo, mat, n); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; o.raycast = () => {}; root.add(o); return o; };
  const body = inst(bodyGeo(), coat('body', 0.78, 'skin'), N, false), head = inst(headGeo(), coat('head', 0.52, 'skin', {}, 0.04), N, false), flips = inst(flipGeo(), coat('flip', 0.7, 'skin', {}, -0.05), N * 2, false), feet = inst(footGeo(), coat('foot', 0.6, 'skin', {}, -0.02), N * 2, false);
  const egg = inst(orb(1, 0, 0, 0, 0.037, 0.037, 0.053, 20, 14).applyMatrix4(new THREE.Matrix4().makeRotationY(1.2)), coat('egg', 0.55, 'paint', {}, 0.3), N, false), chicks = inst(chickGeo(), coat('chick', 0.95, 'skin', {}, 0.25), 8), lift = new THREE.InstancedBufferAttribute(new Float32Array(N), 1), crack = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); body.geometry.setAttribute('aLift', lift); egg.geometry.setAttribute('aCrack', crack); body.material.side = THREE.DoubleSide;
  const shellMat = matte('#dfe7d5', 0.6), shells = [0, 1].map((i) => { const m = mesh(new THREE.SphereGeometry(0.036 * H, 18, 8, 0, TAU, 0, 1.45).scale(1, 1.25, 1), shellMat); m.material.side = THREE.DoubleSide; m.visible = false; root.add(m); return m; });
  const ghost = new THREE.InstancedMesh(join(bodyGeo(12, 8), orb(0.075, 0, 0.85, 0.012, 0.85, 1.25, 1, 8, 6), orb(0.014, 0, 0.86, 0.12, 0.8, 0.8, 4, 6, 4)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), N); ghost.castShadow = true; ghost.frustumCulled = false; ghost.raycast = () => {}; root.add(ghost); // a simpler penguin that only casts the shadow
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const homes = [[-1.36, 0.5], [0.16, 0.76]]; for (let t = 0; homes.length < N - 1 && t < 9000; t++) { const p = [-0.72 + rnd() * 2.2, -0.42 + rnd() * 1.2], far = t < 5000 ? 0.32 : 0.27; if (homes.every(([x, z], i) => Math.hypot(x - p[0], z - p[1]) > (i === STAR ? 0.44 : far)) && !(p[1] > 0.5 && p[0] < 0.2)) homes.push(p); } homes.push([-0.2, 0.8]);
  const birds = homes.map(([x, z], i) => ({ i, hx: x, hz: z, x, z, px: x, pz: z, a: 0, face: 0, T: 2, mode: 'free', set: false, walk: 0, phase: rnd() * 6, lift: 0, show: 0, bow: 0, look: 0, tuck: 0, belly: 0, side: 1, ph: rnd() * 60, chick: 0, crack: 0, warm: 0, on: true }));
  const C = { x: 0.16, z: 0.12, r: 0.5 };

  /* snow in the wind, and the breath of the huddle */
  const FL = 130, flakes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }), FL), fl = Array.from({ length: FL }, () => ({ x: -1.8 + 3.6 * rnd(), y: 0.02 + 0.75 * rnd() ** 1.8, z: -0.95 + 1.95 * rnd(), k: 0.6 + 0.7 * rnd() })); flakes.frustumCulled = false; flakes.raycast = () => {}; root.add(flakes);
  const PF = 14, puffs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 p; varying float k; void main() { p = uv * 2.0 - 1.0; k = instanceMatrix[3][3]; vec4 c = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0); c.xy += position.xy * instanceMatrix[0][0]; gl_Position = projectionMatrix * c; k = instanceMatrix[1][1]; }', fragmentShader: 'varying vec2 p; varying float k; void main() { gl_FragColor = vec4(vec3(0.95, 0.97, 1.0), k * smoothstep(1.0, 0.0, length(p))); \n#include <colorspace_fragment>\n }' }), PF), pf = Array.from({ length: PF }, () => ({ t: 9, x: 0, z: 0 })); puffs.frustumCulled = false; puffs.raycast = () => {}; root.add(puffs); let steam = 0;

  const WIDE = { at: [0, 0.98, 0.1], w: 3.75, h: 1.45, pitch: 0.42 }, CLOSE = { at: [0.12, 0.735, 0.82], w: 0.62, h: 0.36, pitch: 0.2 }, telling = () => document.body.classList.contains('telling');
  let wind = 0, gust = 0, dir = -1, huddle = false, age = 0, heat = false, seen = false, broke = false, calls = 0, wave = 0, swap = 0, hot = 0, hatch = -1, mum = -1, blow = 0, near = 0, since = 0, hats = 0, turns = 0, cold = 0;
  const w = { x: 1, z: 0.12 };
  const seeing = (v) => { if (api.view === v) return; api.view = v; if (!telling()) dispatchEvent(new Event('resize')); };
  const home = (b, x = b.hx, z = b.hz) => { Object.assign(b, { x, z, px: x, pz: z, face: b.i === LONE ? 0.5 : b.i === STAR ? -0.12 : (b.ph % 1 - 0.5) * 2.2, T: 2, mode: 'free', set: false, walk: 0, lift: 0, show: 0, bow: 0, look: 0, tuck: 0, belly: 0, chick: 0, crack: 0, warm: 0, shiver: 0, on: b.i !== MUM }); b.a = b.face; };
  const start = () => { birds.forEach((b) => home(b)); gust = 0; wind = 0; dir = -1; huddle = false; age = 0; heat = false; seen = false; broke = false; calls = 0; wave = 0; swap = 0; hot = 0; hatch = -1; mum = -1; near = 0; since = 0; hats = 0; turns = 0; cold = 0; shells.forEach((s) => (s.visible = false)); talk.reset(); seeing(WIDE); };
  const setWind = (on, side) => { if (on) { dir = side ?? -dir; w.x = dir; w.z = 0.12; sound.whoosh(1); } else sound.whoosh(0.3); gust = on ? 1 : 0; since = 0; talk.hurry(); }, near2 = () => { near = 0; seeing(WIDE); };
  const call = () => { near2(); if (huddle) { wave = 9; sound.patter(); return; } huddle = true; age = 0; hot = 0; since = 0; calls++; sound.patter(); talk.hurry(); for (const b of birds) if (b.i !== LONE && b.i !== MUM) { b.mode = 'in'; b.set = false; b.warm = 0; } };
  const part = () => { huddle = false; since = 0; for (const b of birds) if (b.mode !== 'free') { b.mode = 'free'; b.set = false; } sound.patter(); };
  const crackEgg = () => { hatch = 0; birds[STAR].lift = Math.max(birds[STAR].lift, 0.01); sound.clink(1.4); };

  /* how open a penguin is to the air, and how much of the wind reaches it */
  const feel = (b, dt) => {
    let cover = 0, n = 0; for (const o of birds) { if (o === b || !o.on) continue; const x = o.x - b.x, z = o.z - b.z, q = x * x + z * z; if (q > 0.8) continue; if (q < 0.066) n++; const along = -(x * w.x + z * w.z), across = Math.abs(x * w.z - z * w.x); if (along > 0) cover += Math.exp(-((across / 0.13) ** 2) - along / 0.55); }
    const open = 1 - Math.min(1, n / 6), up = Math.exp(-1.7 * cover), loss = 0.0176 + 0.003 * wind + 0.056 * open + 0.17 * wind * up * (0.25 + 0.75 * open); b.open = open; b.up = up; b.T += (AIR + 1.04 / loss - b.T) * (1 - Math.exp(-dt / 5)); if (b.T > 14 && huddle) b.warm += dt;
  };
  const step = (b, x, z, v, dt) => { const d = Math.hypot(x, z); if (d < 1e-4) return 0; const k = Math.min(d, v * dt) / d; b.x += x * k; b.z += z * k; return d; };
  function move(dt, t) {
    age += dt; wave += dt; swap += dt; const inside = birds.filter((b) => b.mode === 'in'); if (huddle) { let far = 0, k = 0; for (const b of inside) if (b.set) { far += Math.hypot(b.x - C.x, b.z - C.z); k++; } C.r += (Math.max(0.3, k ? (far / k) * 1.5 : 0) - C.r) * (1 - Math.exp(-2 * dt)); }
    if (wave > 3.4) wave = 0; const lee = Math.atan2(w.z, w.x); let mx = 0, mz = 0, m = 0; for (const b of inside) if (b.set) { mx += b.x; mz += b.z; m++; } if (m) { mx = mx / m - C.x; mz = mz / m - C.z; }
    // the coldest one on the windy side sets off
    if (huddle && age > 7 && swap > (wind > 0.5 ? 1.5 : 9) && birds.filter((b) => b.mode === 'round').length < 4) { let worst = null; for (const b of inside) if (b.set && b.open > 0.3 && -(b.x - C.x) * w.x - (b.z - C.z) * w.z > 0.45 * C.r && (!worst || b.T < worst.T)) worst = b; if (worst) { worst.mode = 'round'; worst.set = false; worst.side = Math.abs(worst.z - C.z) < 0.12 ? (turns % 2 ? -1 : 1) : Math.sign(worst.z - C.z); turns++; } swap = 0; }
    for (const b of birds) {
      if (!b.on || b.i === MUM) continue; const X = C.x - b.x, Z = C.z - b.z, D = Math.hypot(X, Z) || 1e-3;
      if (b.mode === 'free') { const d = Math.hypot(b.hx - b.x, b.hz - b.z); if (d > 0.012) { step(b, b.hx - b.x, b.hz - b.z, 0.2, dt); if (d > 0.05) b.face = Math.atan2(b.hx - b.x, b.hz - b.z); } else if (wind > 0.3 && b.i !== LONE) b.face = Math.atan2(w.x, w.z) + (b.ph % 1 - 0.5) * 0.7; else if (b.i === LONE && wind > 0.3) b.face = 0.95 * dir; else b.face = b.i === LONE ? 0.5 : b.i === STAR ? -0.12 : (b.ph % 1 - 0.5) * 2.2; }
      else if (b.mode === 'round') {
        const th = Math.atan2(-Z, -X), left = Math.atan2(Math.sin(lee - th), Math.cos(lee - th)), s = b.side * Math.sign(w.x); // around the front or the back, whichever it is on
        const turn = -s, want = C.r + 0.2, tx = -Math.sin(th) * turn, tz = Math.cos(th) * turn, rx = Math.cos(th) * (want - D) * 5, rz = Math.sin(th) * (want - D) * 5; step(b, tx + rx, tz + rz, 0.34, dt); b.face = Math.atan2(tx + rx * 0.5, tz + rz * 0.5); if (Math.abs(left) < 0.55) { b.mode = 'in'; b.set = false; b.wait = 0; }
      } else if (!b.set) { step(b, X, Z, 0.21, dt); b.face = Math.atan2(X, Z); b.wait = b.v < 0.1 || D < 0.06 ? (b.wait ?? 0) + dt : 0; if (b.wait > 0.35) b.set = true; }
      else { const q = wave - (0.75 + ((b.x - C.x) * -w.x + (b.z - C.z) * -w.z)) * 0.9, on = q > 0 && q < 0.75; if (on) step(b, X * 0.6 / D - mx * 3, Z * 0.6 / D - mz * 3, 0.085, dt); b.face = Math.atan2(X / D * 0.7 + w.x * (0.4 + 0.6 * wind), Z / D * 0.7 + w.z + 0.18); }
    }
    for (let it = 0; it < 4; it++) for (let i = 0; i < N; i++) { const a = birds[i]; if (!a.on) continue; for (let j = i + 1; j < N; j++) { const b = birds[j]; if (!b.on) continue; let x = b.x - a.x, z = b.z - a.z, d = Math.hypot(x, z); if (d >= D0 || (a.i === MUM || b.i === MUM) ) continue; if (d < 1e-4) { x = 0.01; d = 0.01; } const A = a.mode === 'round' || a.mode === 'free' ? 1 : a.set ? 0.25 : 0.6, B = b.mode === 'round' || b.mode === 'free' ? 1 : b.set ? 0.25 : 0.6, k = (D0 - d) / d * 0.5; if (D0 - d < 0.0015) continue; a.x -= x * k * A / (A + B); a.z -= z * k * A / (A + B); b.x += x * k * B / (A + B); b.z += z * k * B / (A + B); } }
  }
  const PATH = new THREE.CatmullRomCurve3([[-1.25, 0, -0.98], [-0.86, 0, -0.62], [-0.98, 0, -0.1], [-1.02, 0, 0.34], [-0.72, 0, 0.72], [-0.2, 0, 0.84]].map((p) => V(...p))), at = V(0, 0, 0);
  function mother(dt) {
    const b = birds[MUM]; if (mum < 0) return; if (mum === 0) sound.brush(); mum += dt; b.on = true; const u = mum < 6 ? mum / 6 : 1, e = u < 0.86 ? u : 0.86 + (u - 0.86) * (2 - (u - 0.86) / 0.14) * 0.5; PATH.getPointAt(Math.min(1, u >= 1 ? 1 : e / 0.93 > 1 ? 1 : e / 0.93), at); b.x = at.x; b.z = at.z; PATH.getTangentAt(Math.min(0.999, e / 0.93), at); if (mum < 5.4) b.face = Math.atan2(at.x, at.z); else b.face = 1.25;
    b.belly = 1 - S(mum, 5.2, 6.4); if (mum < 5 && Math.floor(mum / 0.9) !== Math.floor((mum - dt) / 0.9)) sound.brush(); if (mum > 6.4 && mum < 9.5) { b.bowGoal = 0.85; birds[STAR].bowGoal = 0.8; } else b.bowGoal = 0.15;
  }

  /* put every part in its place */
  const B = new THREE.Matrix4(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = V(0, 0, 0), K = V(1, 1, 1), One = V(1, 1, 1), None = new THREE.Matrix4().makeScale(0, 0, 0), local = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), K.setScalar(s)).premultiply(B);
  function draw(dt, t) {
    const ease = (k) => 1 - Math.exp(-k * dt); let eggs = 0, ch = 0;
    for (const b of birds) {
      const i = b.i, heatV = S(b.T, -30, 40) * 0.94 + 0.03; if (!b.on) { for (const o of [body, head, ghost]) o.setMatrixAt(i, None); for (const o of [flips, feet]) { o.setMatrixAt(i * 2, None); o.setMatrixAt(i * 2 + 1, None); } continue; }
      const went = Math.hypot(b.x - b.px, b.z - b.pz), v = dt > 0 ? went / dt : 0; b.v = L(b.v ?? 0, v, ease(6)); b.px = b.x; b.pz = b.z; const slide = b.belly; b.walk += ((slide > 0.4 ? 0 : Math.min(1, v / 0.15)) - b.walk) * ease(7); b.phase += Math.min(went, 0.02) * 62; b.a = turnTo(b.a, b.face, ease(b.set ? 1.1 : 3.2));
      const packed = b.set || b.mode === 'round' ? 1 : 0; b.tuck += (packed - b.tuck) * ease(1.4); b.show = Math.max(0, b.show - dt); const goal = b.show > 0 || (i === STAR && hatch >= 0) ? 1 : b.chick > 0 && !packed ? 0.8 : 0; b.lift += (goal - b.lift) * ease(2.6);
      const peek = b.show > 0 || (i === STAR && hatch >= 0 && hatch < 6) ? 0.95 : 0, idle = Math.sin(t * 0.23 + b.ph), check = !packed && idle > 0.93 ? 0.6 : 0; b.bow += ((b.bowGoal ?? 0) || Math.max(peek, check, b.tuck * 0.62) - 0.08 - b.bow) * ease(2.4) - ((b.bowGoal ?? 0) ? b.bow * ease(2.4) : 0); b.look += ((packed || peek ? 0 : 0.6 * Math.sin(t * 0.37 + b.ph * 2) * Math.max(0, Math.sin(t * 0.16 + b.ph))) - b.look) * ease(2);
      b.shiver = (b.shiver ?? 0) + ((b.T < -10 ? 1 : 0) - (b.shiver ?? 0)) * ease(1); const sh = b.shiver * 0.0016 * Math.sin(t * 55 + b.ph * 9), rock = Math.sin(b.phase) * b.walk, y = ground(b.x, b.z) + 0.001 + 0.004 * Math.abs(rock) + 0.086 * slide * H * 1.75;
      E.set(slide * 1.5 + b.tuck * 0.05 + 0.02 * b.walk, b.a + rock * 0.07, -rock * (i === MUM ? 0.13 : 0.085)); B.compose(P.set(b.x + sh, y, b.z), Q.setFromEuler(E), K.setScalar(H)); body.setMatrixAt(i, B); ghost.setMatrixAt(i, B); lift.setX(i, b.lift); body.geometry.attributes.aHeat.setX(i, heatV);
      head.setMatrixAt(i, local(0, 0.772, 0.006, b.bow * (1 - slide) - slide * 1.15, b.look, 0)); head.geometry.attributes.aHeat.setX(i, heatV);
      const push = slide * (0.5 + 0.5 * Math.sin(t * 6)), out = 0.09 - 0.05 * b.tuck + 0.16 * b.walk + 0.55 * push + (b.set ? 0 : 0.03 * Math.sin(t * 0.8 + b.ph));
      for (const s of [0, 1]) { const g = s ? -1 : 1; flips.setMatrixAt(i * 2 + s, local(g * 0.132, 0.632, -0.012, -0.05 + 0.5 * push, s ? Math.PI : 0, out)); flips.geometry.attributes.aHeat.setX(i * 2 + s, heatV);
        if (slide > 0.5) feet.setMatrixAt(i * 2 + s, local(g * 0.06, 0.03, -0.02, 1.35 + 0.35 * Math.sin(t * 7 + s * Math.PI), 0, 0)); else { const f = Math.sin(b.phase + (s ? Math.PI : 0)), egged = i !== MUM; M.compose(P.set(g * 0.05, Math.max(0, f) * b.walk * (egged ? 0.014 : 0.035), 0.055 + Math.cos(b.phase + (s ? Math.PI : 0)) * b.walk * (egged ? 0.022 : 0.05)), Q.setFromEuler(E.set(-0.12 * Math.max(0, f) * b.walk, g * 0.2, 0)), One); K.setScalar(H); B.compose(P.set(b.x, y - 0.001, b.z), Q.setFromEuler(E.set(0, b.a, 0)), K); feet.setMatrixAt(i * 2 + s, M.premultiply(B)); E.set(slide * 1.5 + b.tuck * 0.05 + 0.02 * b.walk, b.a + rock * 0.07, -rock * (i === MUM ? 0.13 : 0.085)); B.compose(P.set(b.x + sh, y, b.z), Q.setFromEuler(E), K.setScalar(H)); } feet.geometry.attributes.aHeat.setX(i * 2 + s, heatV); }
      if (i === MUM) continue;
      if (b.lift > 0.02 && b.chick < 0.2) { const wob = b.crack > 0 ? 0.12 * Math.sin(t * 17) * Math.max(0, Math.sin(t * 2.3)) : 0; egg.setMatrixAt(eggs, local(0, 0.079, 0.082, 0.1 + wob * 0.4, 0, wob)); crack.setX(eggs, b.crack); egg.geometry.attributes.aHeat.setX(eggs++, 0.55); }
      if (b.chick > 0.05 && b.lift > 0.02 && ch < 8) { const k = b.chick, hop = 0.006 * Math.max(0, Math.sin(t * 5 + b.ph)) * (Math.sin(t * 0.9 + b.ph) > 0 ? 1 : 0); chicks.setMatrixAt(ch, local(0.004 * Math.sin(t * 1.3), 0.078 - 0.006 * k + hop, 0.1 + 0.062 * k, -0.1 + 0.1 * Math.sin(t * 1.7 + b.ph), 0.35 * Math.sin(t * 0.9 + b.ph), 0, 0.62 + 0.54 * k)); chicks.geometry.attributes.aHeat.setX(ch++, 0.6); }
      b.bowGoal = 0;
    }
    egg.count = eggs; chicks.count = ch; ghost.instanceMatrix.needsUpdate = true; for (const o of [body, head, flips, feet, egg, chicks]) { o.instanceMatrix.needsUpdate = true; o.geometry.attributes.aHeat.needsUpdate = true; } lift.needsUpdate = crack.needsUpdate = true;
  }
  function weather(dt, t) {
    wind += (gust - wind) * (1 - Math.exp(-1.6 * dt)); const R = huddle && age > 3 ? C.r + 0.1 : 0, R2 = R * R, ang = Math.atan2(0, 1);
    fl.forEach((f, i) => { // the wind parts around the huddle, as it does around anything in its way
      const x = f.x - C.x, z = f.z - C.z, q = Math.max(x * x + z * z, R2 * 0.6, 0.01), low = f.y < 0.6 ? 1 : 0.3; let vx = 1, vz = 0; if (R2) { vx = 1 - low * R2 * (x * x - z * z) / (q * q); vz = -low * 2 * R2 * x * z / (q * q); }
      const sp = 1.7 * f.k * wind * dir; f.x += vx * sp * dt; f.z += (vz * sp + 0.06 * wind) * dt; if (f.x > 1.75) f.x = -1.74; if (f.x < -1.75) f.x = 1.74; if (Math.abs(f.z) > 1) f.z = -f.z * 0.99; const s = wind * S(1.75 - Math.abs(f.x), 0, 0.25), blocked = R2 && x * x + z * z < R2 * 0.8 && f.y < 0.62;
      M.compose(P.set(f.x, ICE + f.y + 0.012 * Math.sin(t * 5 + i), f.z), Q.setFromEuler(E.set(0, -Math.atan2(vz, vx) + ang, 0)), K.set(0.03 * f.k, 0.0032, 0.0032).multiplyScalar(blocked || s < 0.02 ? 0 : s)); flakes.setMatrixAt(i, M); }); flakes.instanceMatrix.needsUpdate = true; flakes.visible = wind > 0.02;
    if (wind > 0.4 && (blow += dt) > 2.2) { blow = 0; sound.whoosh(0.35); }
    steam -= dt; let any = false; pf.forEach((p, i) => { p.t += dt; if (p.t > 2.6 && steam > 0) { p.t = -Math.random() * 0.8; const a = Math.random() * TAU, r = Math.random() * 0.4; p.x = C.x + Math.cos(a) * r; p.z = C.z + Math.sin(a) * r; } const on = p.t > 0 && p.t < 2.6; any ||= on; M.makeScale(on ? 0.22 + 0.16 * p.t : 0, on ? 0.34 * Math.sin((p.t / 2.6) * Math.PI) : 0, 1).setPosition(p.x + wind * dir * p.t * 0.3, ICE + H + 0.02 + p.t * 0.16, p.z); puffs.setMatrixAt(i, M); }); puffs.instanceMatrix.needsUpdate = true; puffs.visible = any;
  }

  const over = V(0, 0, 0), above = (b, y = 1.12) => over.set(b.x, ICE + H * y, b.z), star = birds[STAR];
  const api = {
    root, name: 'Penguin huddle', color: '#93b4dd', hello: 'How do penguins stay warm in icy wind? Press Wind!', view: WIDE,
    ask: ['Which penguin is the coldest? Which is the warmest?', 'Why do they not stay in the same place?', 'Where is the egg, and why is it not on the ice?', 'What happens when the wind stops?'],
    home: 'Fill a few small jars with warm water. Stand one jar alone and push the others close together with a cloth around them. After twenty minutes, feel the one alone, one at the edge and one in the middle. Then try a real huddle: stand close together outside on a cold day and take turns in the middle.',
    science: 'Male emperor penguins stay on the Antarctic sea ice in winter, when the air can fall to -40 °F and below. Each one keeps a single egg on his feet, under a fold of skin called the brood pouch, for about 65 days, and he does not eat all that time. The female is at sea and comes back around the time the chick hatches. In a huddle, birds shelter each other: the air between them can warm to as much as 99 °F (37 °C). Every 30 to 60 seconds they take small steps that pass through the whole huddle like a wave, and in wind the birds on the cold side move around to the sheltered side. Huddles form and come apart again with the cold, the wind and the sun; how much the heat in the middle itself drives this is still being studied. In this game each penguin gains and loses heat by a simple rule, and everything happens much faster than in life. The heat picture shows how warm it is around each bird; a real heat camera sees mostly the outside of the feathers, which stay almost as cold as the air.',
    show: () => [V(star.x, ICE + 0.3, star.z + 0.08)],
    names: [['Egg', () => (star.lift > 0.5 && star.chick < 0.1 && api.view === CLOSE ? over.set(star.x + 0.16, ICE + 0.05, star.z + 0.1) : null)], ['Chick', () => (star.chick > 0.5 && star.lift > 0.4 ? over.set(star.x + (api.view === CLOSE ? 0.16 : 0.12), ICE + 0.045, star.z + 0.12) : null)], ['Mother', () => (mum > 1 ? above(birds[MUM], birds[MUM].belly > 0.5 ? 0.6 : 1.1) : null)], ['All alone', () => (birds[LONE].mode === 'free' && (huddle || gust) ? above(birds[LONE]) : null)], ['Warm middle', () => (huddle && age > 9 && heat ? over.set(C.x, ICE + H * 1.12, C.z) : null)], ['Windy side', () => (huddle && age > 7 && wind > 0.5 ? over.set(C.x - w.x * (C.r + 0.2), ICE + H * 0.42, C.z + 0.42) : null)], ['Father', () => (!huddle && !gust && star.mode === 'free' ? above(star) : null)], ['Iceberg', V(1.05, ICE + 0.86, -0.7)], ['Frozen sea', V(-1.2, TOP + 0.06, 1.08)]],
    next: () => (hatch >= 0 && mum < 9 ? null : !gust && !huddle ? 'wind' : gust && !huddle ? 'call' : huddle && age < 6 ? null : !seen ? 'heat' : gust && age > 13 ? 'wind' : null),
    facts: ['Emperor penguins huddle to stay warm. Each one warms its neighbors!', 'The father keeps the egg on his feet, under a fold of warm skin.', 'They take tiny steps, one after another. So the huddle is always moving!', 'Nobody has to stay on the cold side. They take turns in the middle.', 'In the middle it can get as warm as a hot summer day!', 'Penguins can slide on their bellies. They push with their feet and flippers.', 'Emperor penguins live in Antarctica. Polar bears live at the other end of the Earth!'],
    story: [
      { say: 'It is winter in Antarctica, the coldest place on Earth. Emperor penguins stand on the frozen sea.', do() { start(); }, hold: 3, see: null },
      { say: 'This father has an egg on his feet. That way, it never touches the ice.', do() { star.show = 6; }, hold: 4, see: CLOSE },
      { say: 'He folds his warm skin over it, like a blanket. Now the egg is cozy.', do() { star.show = 0; }, hold: 3 },
      { say: 'The mothers are far away at sea, catching fish. The fathers wait, and they do not eat.', hold: 2, see: null },
      { say: 'Then the wind begins to blow. Brrr! One penguin alone gets very cold.', do() { setWind(true, 1); }, hold: 3, see: { at: [-1.2, 0.9, 0.5], w: 1.5, h: 0.9, pitch: 0.24 } },
      { say: 'So the fathers squeeze close together. This is called a huddle!', do() { call(); star.mode = 'free'; }, hold: 4, see: null },
      { say: 'Here is a heat camera. Blue is cold, and orange is warm. Look, the middle glows!', do() { heat = seen = true; }, hold: 4 },
      { say: 'The cold ones shuffle around to the other side. Little by little, everybody gets a turn.', hold: 5 },
      { say: 'After about two months, an egg goes crack. Hello, little chick!', do() { heat = false; setWind(false); part(); broke = true; crackEgg(); }, hold: 6.5, see: CLOSE },
      { say: 'And who comes sliding home on her belly? It is Mother, with food for the chick!', do() { mum = 0; }, hold: 8, see: { at: [-0.35, 0.92, 0.3], w: 2.3, h: 1.1, pitch: 0.36 } },
    ],
    actions: [
      { id: 'wind', label: 'Wind', icon: '<path d="M4 15h20a5 5 0 1 0-5-5M4 22h27a5 5 0 1 1-5 5M4 29h13a4 4 0 1 1-4 4" stroke="#3f8be0" stroke-width="3.500"/>', run() { near2(); setWind(!gust); } },
      { id: 'call', label: 'Huddle!', icon: '<g fill="#2b333e" stroke-width="2"><path d="M14 35c-6-3-6-17 0-22 6 5 6 19 0 22z"/><path d="M26 35c-6-3-6-17 0-22 6 5 6 19 0 22z"/><path d="M20 37c-7-3-7-20 0-26 7 6 7 23 0 26z"/></g><path d="M20 35c-4-3-4-11 0-15 4 4 4 12 0 15z" fill="#fff" stroke="none"/><path d="M17 17h6" stroke="#f5b81f" stroke-width="3"/>', run: call },
      { id: 'heat', label: 'See the heat', icon: '<circle cx="20" cy="20" r="15" fill="#2643b8"/><circle cx="20" cy="20" r="10.500" fill="#e0442f" stroke="none"/><circle cx="20" cy="20" r="6" fill="#ffb41f" stroke="none"/>', run() { heat = !heat; seen = true; sound.pop(heat ? 1.3 : 0.9); talk.hurry(); if (heat) say('A heat camera! Blue is cold. Orange is warm.'); } },
      { id: 'again', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { start(); sound.whoosh(0.6); } },
    ],
    get state() { return { wind, huddle, age, hot, broke, hatch, mum, turns, r: C.r, T: birds.map((b) => +b.T.toFixed(0)), modes: birds.map((b) => b.mode + (b.set ? '*' : '')), warm: birds.filter((b) => b.warm > 2).length }; },
    tap(ray) {
      let best = null, far = 0.15; for (const b of birds) { if (!b.on) continue; for (const y of [0.12, 0.3, 0.48]) { over.set(b.x, ICE + y, b.z).add(root.position); const d = ray.ray.distanceToPoint(over) + 0.02 * ray.ray.origin.distanceTo(over); if (!best || d < best[1]) best = [b, d, ray.ray.distanceToPoint(over)]; } }
      if (!best || best[2] > far) { sound.brush(); return; } const b = best[0]; sound.pop(1.1); talk.hurry();
      if (b.i === LONE && huddle && b.mode === 'free') { b.mode = 'in'; b.set = false; b.wait = 0; say('Come in! Now he has friends to keep him warm.'); sound.patter(); return; }
      if (b.i === MUM) { say('Mother has come back from the sea, with food for her chick.'); sound.chime(); return; }
      b.show = 3.2; if (b.chick > 0.3) say('Peek! A fluffy gray chick keeps warm on its father’s feet.'); else say('He lifts his warm fold of skin. Look, an egg on his feet!'); if (b.i === STAR && !huddle && hatch < 0) { near = 4.5; seeing(CLOSE); }
    },
    leave: start,
    update(dt, t, active) {
      talk.tick(dt); dt = Math.min(dt, 0.1); since += dt; see.value += ((heat ? 1 : 0) - see.value) * (1 - Math.exp(-5 * dt)); if (dt > 0) { move(dt, t); mother(dt); for (const b of birds) if (b.on) feel(b, dt); } draw(dt, t); weather(dt, t);
      const story = telling(), core = birds.filter((b) => b.set).sort((a, b) => b.T - a.T).slice(0, 5), mid = core.length ? core.reduce((s, b) => s + b.T, 0) / core.length : 0;
      if (near > 0 && (near -= dt) <= 0 && hatch < 0) seeing(WIDE);
      if (hatch >= 0) { const h0 = hatch; hatch += dt; star.crack = Math.min(1, hatch / 3); if (Math.floor(h0 / 0.8) !== Math.floor(hatch / 0.8) && hatch < 3.4) sound.clink(1.6 + 0.2 * hatch);
        if (hatch > 3.4) { if (h0 <= 3.4) { shells.forEach((m, i) => { m.visible = true; m.userData.t = 0; }); sound.chime(); } star.chick = Math.min(1, (hatch - 3.4) / 1.2); }
        if (!story) { if (hatch > 8.5 && h0 <= 8.5) seeing(WIDE); if (hatch > 9.5 && mum < 0) mum = 0; if (hatch > 13 + hats * 5 && hats < 4) { const b = birds[[6, 9, 14, 18][hats]]; b.chick = 1; hats++; if (!huddle) b.show = 3; } } }
      shells.forEach((m, i) => { if (!m.visible) return; const k = (m.userData.t = Math.min(1, m.userData.t + dt * 1.8)), x = star.hx + (i ? 0.075 : -0.068), z = star.hz + (i ? 0.12 : 0.105); m.position.set(L(star.hx, x, k), L(ICE + 0.06, ground(x, z) + 0.012, k * k), L(star.hz + 0.06, z, k)); m.rotation.set(i ? 2.5 : 2.9, 0, (i ? -1 : 1) * 0.5 * k); });
      if (story) return;
      if (huddle && !gust && mid > 26) { hot += dt; if (hot > 2.5) { part(); steam = 2.4; broke = true; sound.hush(); } } else hot = Math.max(0, hot - dt);
      if (broke && hatch < 0 && !huddle && since > 4.5 && Math.hypot(star.x - star.hx, star.z - star.hz) < 0.03) { crackEgg(); near = 0; seeing(CLOSE); talk.hurry(); }
      if (!active) return;
      if (hatch >= 0 && hatch < 9) { if (hatch < 3) talk.remark('crack', 'Look at this egg. What is happening?'); else if (hatch > 4) talk.remark('chick', 'A chick! It stays on its father’s feet, warm and dry.'); return; }
      if (mum > 1) talk.remark('mum', 'Here comes Mother, sliding on her belly! She was away at sea.');
      if (!huddle && gust && since > 3.5) talk.remark('cold' + calls, 'Brrr! The wind takes their heat away. What can they do?');
      if (huddle && age > 5) talk.remark('in' + calls, 'Now they stand close and warm each other.');
      if (huddle && heat && age > 8 && birds[LONE].mode === 'free') talk.remark('lone', 'One father stands all alone. Is he warm or cold? Tap him!');
      if (huddle && turns > 2 && gust && age > 11) talk.remark('turn', 'See? A cold one walks around to the other side. Now it is his turn to warm up!');
      if (huddle && gust && age > 24) talk.remark('stop', 'What will they do when the wind stops? Press Wind!');
      if (huddle && !gust && mid > 24) talk.remark('warmer', 'No more wind. It is getting very warm in the middle!');
      if (broke && !huddle && since > 0.6 && since < 4) talk.remark('hot', 'Phew, too warm! They spread out to cool off.');
    },
  };
  start(); draw(0, 0); return api;
}
