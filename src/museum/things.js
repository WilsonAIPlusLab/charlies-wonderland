import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Everyday things and furniture, all sizes in metres (a little bigger than life, for small fingers).
/*
 * Surfaces. Every material gets a fine grain worked out from the shape itself, so nothing needs a picture file:
 * paint (the default), wood, stone, soil, cloth, leaf, skin (fruit and animals), fur. `surface(material, 'wood')` works on any standard material.
 */
const KINDS = ['paint', 'wood', 'stone', 'soil', 'cloth', 'leaf', 'skin', 'fur'];
const NOISE = `
  varying vec3 vGrain;
  float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  #if GRAIN == 1
    float woodRing(vec3 p) { float w = noise3(p * vec3(1.6, 9.0, 9.0)) * 1.5; return fract((p.z * 1.0 + p.y * 0.35) * 13.0 + w * 1.6); }
    float grain(vec3 p) { return noise3(p * vec3(14.0, 190.0, 190.0)) * 0.6 + smoothstep(0.75, 1.0, woodRing(p)) * 0.4; }
  #elif GRAIN == 2
    float grain(vec3 p) { return noise3(p * 22.0) * 0.8 + noise3(p * 70.0) * 0.5 + noise3(p * 190.0) * 0.25; }
  #elif GRAIN == 3
    float grain(vec3 p) { return noise3(p * 45.0) * 0.9 + noise3(p * 120.0) * 0.7; }
  #elif GRAIN == 4
    float grain(vec3 p) { return (sin(p.x * 420.0) * sin(p.y * 420.0 + p.z * 420.0)) * 0.25 + 0.5; }
  #elif GRAIN == 5
    float grain(vec3 p) { return noise3(p * vec3(60.0, 60.0, 60.0)) * 0.7 + noise3(p * 200.0) * 0.3; }
  #elif GRAIN == 6
    float grain(vec3 p) { return noise3(p * 110.0) * 0.6 + noise3(p * 18.0) * 0.6; }
  #elif GRAIN == 7
    float grain(vec3 p) { return noise3(p * vec3(60.0, 160.0, 160.0)) * 0.7 + noise3(p * vec3(140.0, 300.0, 300.0)) * 0.5; }
  #else
    float grain(vec3 p) { return noise3(p * 90.0) * 0.5 + noise3(p * 14.0) * 0.5; }
  #endif`;
const DEEP = [0.0011, 0.0011, 0.0055, 0.0075, 0.0012, 0.0016, 0.0011, 0.0034], TINT = [0.035, 0.0, 0.26, 0.34, 0.08, 0.16, 0.1, 0.2];
function weave(shader) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGrain;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = position;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>' + NOISE)
    .replace('#include <color_fragment>', `#include <color_fragment>
      float gH = grain(vGrain), gFar = 1.0 - smoothstep(0.004, 0.016, length(fwidth(vGrain)));
      #if GRAIN == 1
        float gR = woodRing(vGrain); diffuseColor.rgb *= 1.0 - 0.17 * smoothstep(0.35, 1.0, gR) * (1.0 - 0.4 * smoothstep(0.96, 1.0, gR)) - 0.12 * (gH - 0.4) * gFar;
      #else
        diffuseColor.rgb *= 1.0 + GRAIN_TINT * (gH - 0.55) * mix(0.35, 1.0, gFar);
      #endif`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (gH - 0.5) * 0.14, 0.03, 1.0);')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 gX = dFdx(vViewPosition), gY = dFdy(vViewPosition), g1 = cross(gY, normal), g2 = cross(normal, gX); float gD = dot(gX, g1), gA = GRAIN_DEEP * gFar;
        normal = normalize(abs(gD) * normal + sign(gD) * (dFdx(gH) * g1 + dFdy(gH) * g2) * gA); }`);
}
export function surface(m, kind = 'paint') {
  const i = Math.max(0, KINDS.indexOf(kind)); m.defines = { ...m.defines, GRAIN: i, GRAIN_DEEP: DEEP[i].toFixed(5), GRAIN_TINT: TINT[i].toFixed(3) };
  m.onBeforeCompile = weave; m.customProgramCacheKey = () => 'grain' + i; return m;
}
// smooth paint and plastic get a clear shiny coat; everything else stays soft
export function matte(color, roughness = 0.75, kind = 'paint') {
  const shiny = roughness <= 0.5; return surface(shiny ? new THREE.MeshPhysicalMaterial({ color, roughness: roughness + 0.1, clearcoat: 0.75, clearcoatRoughness: 0.12 + roughness * 0.3 }) : new THREE.MeshStandardMaterial({ color, roughness }), kind);
}
export const wood = (color = '#d9a566', roughness = 0.6) => matte(color, roughness, 'wood');
export const metal = (color = '#c9d0d8', roughness = 0.24) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 1, envMapIntensity: 1.5 });
export const glass = (color = '#e6f6ff', opacity = 0.16) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, envMapIntensity: 1.6, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
export const water = (color = '#5cc0ee', opacity = 0.5) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5, transparent: true, opacity });

export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  return m;
}
const group = (...parts) => { const g = new THREE.Group(); if (parts.length) g.add(...parts); return g; };
export const box = (w, h, d, color, x, y, z, r = 0.04) => mesh(new RoundedBoxGeometry(w, h, d, 5, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), typeof color === 'string' ? matte(color) : color, x, y, z);
export const touchBox = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, z); return m; };

/* a sturdy museum table; its top is at `top` */
const oak = wood('#e9cda0', 0.62), satin = matte('#f7f4ee', 0.7);
export function table(w, d, top, z = 0) {
  const g = group(box(w - 0.07, top - 0.07, d - 0.07, satin, 0, (top - 0.07) / 2, z, 0.05), box(w, 0.09, d, oak, 0, top - 0.045, z, 0.035)); return g;
}

/* what an exhibit says by itself: one thing at a time, each remark once, never over the top of the last one */
export function narrator(say) {
  let clock = 0, until = 0, told = {};
  const speak = (text) => { until = clock + 1.2 + text.length * 0.07; say(text); };
  return { speak, tick: (dt) => (clock += dt), hurry: () => (until = 0), reset: () => (told = {}), remark(key, text) { if (told[key] || clock < until) return false; told[key] = 1; speak(text); return true; } };
}

/* a picture drawn on a flat card */
export function card(w, h, draw, px = 256) {
  const c = document.createElement('canvas'); c.width = px * (w / h); c.height = px;
  draw(c.getContext('2d'), c.width, c.height);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.9, transparent: true }));
  m.receiveShadow = true;
  return m;
}

const shape = (pts) => new THREE.Shape(new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(pts.length * 8));
export const cutout = (pts, depth, mat, smooth = true) => {
  const s = smooth ? shape([...pts, pts[0]]) : new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3 }).translate(0, 0, -depth / 2), mat);
};

const ball = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = mesh(r < 0.03 ? new THREE.SphereGeometry(r, 16, 12) : r < 0.08 ? new THREE.SphereGeometry(r, 28, 20) : new THREE.SphereGeometry(r, 40, 28), mat, x, y, z); m.scale.set(sx, sy, sz); return m; };
const rod = (r, len, mat, x = 0, y = 0, z = 0) => mesh(new THREE.CylinderGeometry(r, r, len, 20).rotateZ(Math.PI / 2), mat, x, y, z);

const LETTERS = { // strokes: width, height, x, y, turn
  A: [[0.017, 0.092, -0.0185, 0, -0.36], [0.017, 0.092, 0.0185, 0, 0.36], [0.044, 0.014, 0, -0.014, 0]],
  B: [[0.017, 0.09, -0.024, 0, 0], [0.042, 0.015, 0.001, 0.0375, 0], [0.042, 0.015, 0.001, 0, 0], [0.042, 0.015, 0.001, -0.0375, 0], [0.016, 0.03, 0.024, 0.019, 0], [0.016, 0.03, 0.024, -0.019, 0]],
  C: [[0.017, 0.06, -0.026, 0, 0], [0.044, 0.016, 0.004, 0.037, 0], [0.044, 0.016, 0.004, -0.037, 0], [0.016, 0.022, -0.02, 0.031, 0.75], [0.016, 0.022, -0.02, -0.031, -0.75]],
};
// a leaf blade along X with a fold down the middle and curved veins; `len` with the stalk
export function blade(len, width, color) {
  const N = 40, M = 12, pos = [], cols = [], idx = [], c = new THREE.Color(), base = new THREE.Color(color), vein = base.clone().lerp(new THREE.Color('#e8f2b8'), 0.55);
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const u = i / N, v = (j / M) * 2 - 1, half = width / 2 * Math.sin(Math.PI * u ** 0.8) ** 0.8 * (1 + 0.035 * Math.sin(u * 95)), side = Math.abs(v), s = Math.abs((((u * 7 - side * 1.1) % 1) + 1) % 1 - 0.5) * 2, line = side < 0.08 ? 1 : Math.max(0, 1 - s * 6) * 0.8;
    pos.push(-len * 0.3 + u * len * 0.8, side * half * 0.32 + 0.05 * len * Math.sin(u * 3) - line * 0.003, v * half); c.copy(base).multiplyScalar(0.92 + 0.16 * (1 - side)).lerp(vein, line * 0.75); cols.push(c.r, c.g, c.b);
    if (i < N && j < M) { const a = i * (M + 1) + j; idx.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setIndex(idx); g.computeVertexNormals();
  return group(mesh(g, surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), 'leaf')), mesh(new THREE.CylinderGeometry(len * 0.012, len * 0.017, len * 0.22, 8).rotateZ(Math.PI / 2), matte('#6f9a3e', 0.7), -len * 0.4, 0, 0));
}
// many small parts that never move against each other become one mesh per material, which draws faster
export function bakeAll(g) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), by = new Map();
  g.traverse((o) => { if (o.isMesh) { const k = o.material; if (!by.has(k)) by.set(k, []); const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); by.get(k).push(q); } });
  return group(...[...by].map(([m, list]) => { const keep = Object.keys(list[0].attributes).filter((n) => list.every((q) => q.attributes[n])); list.forEach((q) => Object.keys(q.attributes).forEach((n) => keep.includes(n) || q.deleteAttribute(n))); return mesh(mergeGeometries(list), m); }));
}

/* each is centred on its own middle; long ones lie along X */
export const things = {
  duck() {
    const y = matte('#ffc61a', 0.38), o = matte('#f2701d', 0.4), k = matte('#15100f', 0.1), w = matte('#ffffff', 0.2);
    // one smooth body: flat underneath, full at the breast, the tail turned up
    const g = new THREE.SphereGeometry(0.15, 56, 40), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / 0.15, h = p.getY(i) / 0.15, z = p.getZ(i) / 0.15, back = Math.max(0, -x), tail = back ** 4 * Math.max(0, 1 - Math.abs(z)) ** 0.5;
      p.setXYZ(i, 0.15 * (x * 1.2 - tail * 0.22), Math.max(-0.118, 0.15 * (h * 0.82 * (1 - back * 0.22) + tail * 0.75) + (x > 0 ? 0.02 * x * x : 0)), 0.15 * z * (0.98 - 0.34 * back * back));
    }
    g.computeVertexNormals();
    const wing = (s) => { const m = ball(0.075, y, -0.035, 0, s * 0.125, 1.35, 0.72, 0.36); m.rotation.set(s * -0.18, s * 0.12, 0.2); return m; }, tip = (s) => { const m = ball(0.03, y, -0.125, 0.03, s * 0.112, 1.5, 0.55, 0.5); m.rotation.z = 0.5; return m; };
    const bill = (yy, sy, len) => ball(0.042, o, 0.2, yy, 0, len, sy, 1.05), eye = (s) => [ball(0.021, w, 0.172, 0.148, s * 0.052, 0.7, 1.1, 0.7), ball(0.0135, k, 0.182, 0.15, s * 0.058, 0.8, 1.1, 0.7), ball(0.004, w, 0.19, 0.157, s * 0.0625)];
    return group(mesh(g, y, 0, -0.035, 0), ball(0.07, y, 0.085, 0.055, 0, 1, 0.9, 1), ball(0.097, y, 0.108, 0.125, 0, 1.02, 0.98, 0.98), bill(0.112, 0.3, 1.35), bill(0.094, 0.24, 1.1), wing(1), wing(-1), tip(1), tip(-1), ...eye(1), ...eye(-1));
  },
  stone() {
    const g = new THREE.SphereGeometry(0.15, 36, 26), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * 7, y = p.getY(i) * 7, z = p.getZ(i) * 7;
      const k = 1 + 0.09 * Math.sin(x * 2 + 1) * Math.cos(z * 2.2) + 0.05 * Math.sin(y * 4 + x * 3);
      p.setXYZ(i, p.getX(i) * k * 1.15, p.getY(i) * k * 0.8, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    return group(mesh(g, matte('#8d929b', 0.9, 'stone')));
  },
  apple() {
    const pts = [[0, -0.1], [0.035, -0.128], [0.075, -0.13], [0.115, -0.085], [0.143, 0], [0.146, 0.062], [0.112, 0.116], [0.062, 0.124], [0.025, 0.1], [0, 0.07]].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(56).map((v) => v.setX(Math.max(0, v.x))), 72), p = g.attributes.position, cols = [], red = new THREE.Color('#c8141f'), gold = new THREE.Color('#f0b43c'), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { // five soft lobes, and golden streaks running down from the stem
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.03 * Math.cos(a * 5) * Math.abs(y / 0.13); p.setXYZ(i, x * k, y, z * k);
      const streak = Math.max(0, bumps(Math.cos(a) * 9, y * 5, Math.sin(a) * 9, 2)), top = THREE.MathUtils.smoothstep(y, 0.045, 0.125) * (Math.hypot(x, z) < 0.13 ? 1 : 0.5); c.lerpColors(red, gold, Math.min(1, streak * 0.4 + top * (0.35 + streak * 0.6))); cols.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals();
    const skin = surface(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.2 }), 'skin');
    const stem = mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.06, 0), new THREE.Vector3(0, 0.14, 0), new THREE.Vector3(0.025, 0.185, 0)), 12, 0.0075, 8), matte('#5b3a22', 0.9, 'soil')), leaf = blade(0.13, 0.055, '#4f9a35'); leaf.position.set(0.012, 0.15, 0); leaf.rotation.set(0.25, 0.5, 0.45);
    return group(mesh(g, skin), stem, leaf);
  },
  spoon() {
    const m = metal(); m.side = THREE.DoubleSide;
    const bowl = mesh(new THREE.SphereGeometry(0.075, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m, 0.14, 0.01, 0); bowl.scale.set(1.3, 0.45, 0.9);
    const handle = ball(0.03, m, -0.19, 0.012, 0, 1.6, 0.28, 0.85);
    return group(bowl, handle, rod(0.012, 0.25, m, -0.07, 0.01, 0));
  },
  log() {
    const cut = wood('#e6bd83', 0.85), ring = matte('#bf8a4d', 0.9), g = group(mesh(new THREE.CylinderGeometry(0.11, 0.115, 0.4, 28).rotateZ(Math.PI / 2), matte('#7d5232', 1, 'soil')));
    for (const s of [-1, 1]) {
      g.add(mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.01, 28).rotateZ(Math.PI / 2), cut, s * 0.2, 0, 0));
      for (const r of [0.035, 0.068]) g.add(mesh(new THREE.TorusGeometry(r, 0.004, 6, 28).rotateY(Math.PI / 2), ring, s * 0.206, 0, 0));
    }
    return g;
  },
  key() {
    const m = metal('#e8b83a');
    return group(mesh(new THREE.TorusGeometry(0.07, 0.022, 14, 32).rotateX(Math.PI / 2), m, -0.12, 0, 0), rod(0.018, 0.24, m, 0.06, 0, 0),
      box(0.03, 0.026, 0.07, m, 0.155, 0, 0.04, 0.006), box(0.03, 0.026, 0.05, m, 0.1, 0, 0.03, 0.006));
  },
  clip(color = '#8894a6') {
    const q = [];
    const arc = (cx, cz, r, a, b) => { for (let i = 0; i <= 8; i++) { const t = a + ((b - a) * i) / 8; q.push(new THREE.Vector3(cx + Math.cos(t) * r, 0, cz + Math.sin(t) * r)); } };
    const P = Math.PI / 2;
    q.push(new THREE.Vector3(-0.06, 0, 0.055));
    arc(0.1, 0, 0.055, P, -P); arc(-0.09, 0.01, 0.065, -P, -3 * P); arc(0.06, 0.035, 0.04, P, -P);
    q.push(new THREE.Vector3(-0.05, 0, -0.005));
    return group(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q, false, 'centripetal'), 120, 0.0095, 10), metal(color)));
  },
  nut() {
    const s = new THREE.Shape(Array.from({ length: 6 }, (_, i) => new THREE.Vector2(Math.cos((i * Math.PI) / 3) * 0.1, Math.sin((i * Math.PI) / 3) * 0.1)));
    s.holes.push(new THREE.Path().absarc(0, 0, 0.05, 0, Math.PI * 2, true));
    return group(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelSize: 0.006, bevelThickness: 0.006, curveSegments: 24 }).translate(0, 0, -0.025).rotateX(Math.PI / 2), metal('#aeb6c0')));
  },
  bolt() {
    const m = metal('#aeb6c0'), g = group(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 6).rotateZ(Math.PI / 2), m, -0.13, 0, 0), rod(0.033, 0.25, m, 0.01, 0, 0));
    for (let i = 0; i < 9; i++) g.add(mesh(new THREE.TorusGeometry(0.034, 0.006, 6, 20).rotateY(Math.PI / 2), m, -0.02 + i * 0.018, 0, 0));
    return g;
  },
  crayon() {
    const wax = matte('#2478c8', 0.5), wrap = matte('#3c93e6', 0.85), line = matte('#17304e', 0.8), tip = mesh(new THREE.LatheGeometry([[0, 0.075], [0.007, 0.074], [0.012, 0.066], [0.026, 0], [0.034, -0.002], [0.034, -0.02]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 32).rotateZ(-Math.PI / 2), wax, 0.155, 0, 0);
    return group(rod(0.034, 0.3, wax), tip, rod(0.0362, 0.235, wrap, -0.012), ...[-0.105, -0.095, 0.072, 0.082].map((x) => rod(0.0367, 0.0045, line, x)), rod(0.0367, 0.075, line, -0.012));
  },
  block() { // a wooden letter block: painted frame, raised letters
    const pine = wood('#ecc88f', 0.6), red = matte('#d8362f', 0.45), g = group(box(0.17, 0.17, 0.17, pine, 0, 0, 0, 0.014));
    const face = (letter, turn) => { const f = group(); for (const [w, h, x, y] of [[0.15, 0.016, 0, 0.066], [0.15, 0.016, 0, -0.066], [0.016, 0.15, 0.066, 0], [0.016, 0.15, -0.066, 0]]) f.add(mesh(new THREE.BoxGeometry(w, h, 0.006), red, x, y, 0.086)); const l = LETTERS[letter]; for (const [w, h, x, y, r] of l) { const b = mesh(new THREE.BoxGeometry(w, h, 0.007), red, x, y, 0.086); b.rotation.z = r; f.add(b); } f.rotation.set(...turn); g.add(f); };
    face('A', [0, 0, 0]); face('B', [0, Math.PI / 2, 0]); face('C', [-Math.PI / 2, 0, 0]); face('B', [0, Math.PI, 0]); face('A', [0, -Math.PI / 2, 0]); return bakeAll(g);
  },
  leaf() { return group(blade(0.36, 0.15, '#5aa53a')); },
  foil() {
    const g = new THREE.IcosahedronGeometry(0.1, 5), q = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); const k = 1 + 0.13 * Math.sin(v.x * 71 + v.y * 40) * Math.sin(v.z * 63 - v.y * 55) + 0.06 * Math.sin(v.x * 150 + v.z * 120); q.setXYZ(i, v.x * k, v.y * k, v.z * k); }
    g.computeVertexNormals();
    const m = metal('#eef1f4'); m.flatShading = true; m.roughness = 0.2; return group(mesh(g, m));
  },
  feather() { // a blue jay's: blue with dark bars and a white tip, the two sides of the vane a little uneven
    const N = 60, M = 12, pos = [], cols = [], idx = [], c = new THREE.Color(), blue = new THREE.Color('#3d86d6'), dark = new THREE.Color('#16243e'), pale = new THREE.Color('#f6f8fb');
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
      const u = i / N, v = (j / M) * 2 - 1, half = (v > 0 ? 0.052 : 0.075) * Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.98)) ** 0.55 * (1 - 0.1 * (Math.sin(u * 46 + v) > 0.93 ? 1 : 0)), x = -0.17 + u * 0.42 - Math.abs(v) * 0.045;
      pos.push(x, 0.02 * Math.sin(u * 3) - 0.018 * v * v + 0.0022 * Math.sin(u * 150 + Math.abs(v) * 9), v * half);
      c.copy(blue); if (u > 0.87) c.copy(pale); else if (Math.sin((u + Math.abs(v) * 0.07) * 58) > 0.45) c.lerp(dark, v < 0 ? 0.9 : 0.75); if (u < 0.12) c.lerp(pale, 0.7); cols.push(c.r, c.g, c.b);
      if (i < N && j < M) { const a = i * (M + 1) + j; idx.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setIndex(idx); g.computeVertexNormals();
    const shaft = new THREE.CatmullRomCurve3([[-0.29, -0.004, 0], [-0.17, 0.004, 0], [0.02, 0.024, 0], [0.2, 0.008, 0]].map((a) => new THREE.Vector3(...a)));
    return group(mesh(g, surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), 'fur')), mesh(new THREE.TubeGeometry(shaft, 24, 0.0045, 8), matte('#f3efe4', 0.4)));
  },
  clay() { return group(ball(0.13, matte('#b98cf0', 0.9), 0, 0, 0, 1.05, 1, 1)); },
  beachBall() {
    const g = new THREE.Group(), cap = matte('#ffffff', 0.25);
    ['#ef3f45', '#fbfbf8', '#ffc41c', '#fbfbf8', '#2583da', '#fbfbf8'].forEach((c, i) => { // each panel swells a little between its seams
      const s = new THREE.SphereGeometry(0.21, 14, 36, (i * Math.PI) / 3, Math.PI / 3), p = s.attributes.position; for (let k = 0; k < p.count; k++) { const u = (k % 15) / 14, q = 1 + 0.016 * Math.sin(Math.PI * u) ** 0.5 * Math.sin((Math.floor(k / 15) / 36) * Math.PI); p.setXYZ(k, p.getX(k) * q, p.getY(k) * q, p.getZ(k) * q); } s.computeVertexNormals(); g.add(mesh(s, matte(c, 0.3)));
    });
    for (const s of [1, -1]) { const m = mesh(new THREE.SphereGeometry(0.2115, 28, 5, 0, Math.PI * 2, 0, 0.24), cap); if (s < 0) m.rotation.x = Math.PI; g.add(m); }
    g.add(mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.01, 16), cap, 0, 0.213, 0)); g.rotation.set(0.5, 0, 0.4); return group(g);
  },
  rubberBall() { const b = mesh(new THREE.TorusGeometry(0.0865, 0.012, 10, 40).rotateX(Math.PI / 2), matte('#fff4dc', 0.5)); return group(ball(0.09, matte('#8a5fd0', 0.5), 0, 0, 0), b); },
};

/* smooth random hills and dents, for shaping rocks and ground: about -1 to 1 */
const rnd3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function bumps(x, y, z, octaves = 3) {
  let sum = 0, amp = 0.6;
  for (let o = 0; o < octaves; o++) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), L = (a, b, t) => a + (b - a) * t;
    sum += amp * (2 * L(L(L(rnd3(i, j, k), rnd3(i + 1, j, k), u), L(rnd3(i, j + 1, k), rnd3(i + 1, j + 1, k), u), v), L(L(rnd3(i, j, k + 1), rnd3(i + 1, j, k + 1), u), L(rnd3(i, j + 1, k + 1), rnd3(i + 1, j + 1, k + 1), u), v), w) - 1);
    x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; z = z * 2.03 + 7.1; amp *= 0.5;
  }
  return sum;
}
/* a rock with flat and rough places; `seed` gives a different one each time */
export function rock(r, color = '#8d8478', seed = 1) {
  const g = new THREE.IcosahedronGeometry(r, 5), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).divideScalar(r); const k = r * (0.9 + 0.34 * bumps(v.x * 1.3 + seed * 9, v.y * 1.3, v.z * 1.3, 4)); p.setXYZ(i, v.x * k * 1.15, Math.max(-0.55 * r, v.y * k * 0.85), v.z * k); }
  g.computeVertexNormals(); return mesh(g, matte(color, 0.92, 'stone'));
}
/* words and pictures printed on a flat card, for the labels on boxes and bottles */
export const print = (w, h, back, lines) => card(w, h, (c, W, H) => {
  c.fillStyle = back; c.fillRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const [text, y, size, color = '#1d2142'] of lines) { c.fillStyle = color; c.font = `700 ${size * H}px "Fredoka Variable", sans-serif`; c.fillText(text, W / 2, y * H, W * 0.92); }
}, 320);
