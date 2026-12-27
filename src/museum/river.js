import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bakeAll, box, cutout, glass, matte, mesh, metal, narrator, rock, table, touchBox, wood } from './things.js';

// A stream table. The water is a thin sheet on a grid that runs downhill and is slowed by the bottom; it picks up sand where it is
// fast and drops it where it is slow. In a bend the water near the bottom slides toward the inside, so the outside gets deep and its
// bank falls in. Nobody draws the river: the bends, islands, delta and waterfall come out of that, a little different every time.

const NX = 133, NZ = 57, D = 0.025, X0 = -1.65, Z0 = -0.7, SEA = 0.13, N = NX * NZ, DT = 1 / 100, GR = 9.81;
const NEAR = [[0, 4], [1, 2], [-1, 2], [NZ, 2], [-NZ, 2], [NZ + 1, 1], [NZ - 1, 1], [1 - NZ, 1], [-1 - NZ, 1]];
const hash = (i, j, s) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const soft = (x, z, s) => { const i = Math.floor(x), j = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(z - j); return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v - 0.5; };
const step01 = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rise = (d) => 0.075 * d + 0.085 * (1 - Math.exp(-d / 0.28)); // a gentle plain that drops more steeply to the sea
function makeSim(P = {}) {
  const f = () => new Float32Array(N), B = f(), H = f(), QX = f(), QZ = f(), OUT = f(), C = f(), C2 = f(), U = f(), W = f(), TU = f(), TW = f(), FLOOR = f(), START = f(), OB = f(), GRASS = f(), WET = f(), SP = f(), S2 = f();
  const K = { cap: 0.1, uc: 0.12, T: 0.35, sec: 7, slope: 0.6, n2: 0.0016, roll: 0.004, bank: 1.1, speed: 1, ...P };
  const s = { B, H, U, W, C, FLOOR, START, OB, GRASS, WET, SP, K, q: 0, t: 0, src: 0, rock: [0, 0], n: 0 };
  s.reset = (seed, thin = 0) => {
    const rx = -1.12 + 0.3 * hash(1, 2, seed), rl = 0.24, deep = thin || 0.02 + 0.012 * hash(3, 1, seed), cz = 0.25 * (hash(5, 5, seed) - 0.5); s.rock = [rx, rx + rl]; s.src = 0.1 * (hash(7, 1, seed) - 0.5);
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      const k = i * NZ + j, x = X0 + i * D, z = Z0 + j * D, shore = 0.8 + 0.12 * soft(z * 3 + 9, 1, seed), u = x - shore;
      let y = u < 0 ? SEA + 0.004 + rise(-u) : Math.max(0.045, SEA + 0.004 - u * 0.5); y += (0.028 * soft(x * 3.2, z * 3.2, seed) + 0.018 * soft(x * 8, z * 8, seed + 1) + 0.006 * soft(x * 23, z * 23, seed + 2)) * step01(-u, -0.1, 0.25) + 0.07 * (z - cz * Math.sin(x * 2 + seed)) ** 2 * step01(-u, 0, 0.4);
      y -= 0.035 * Math.exp(-(((x + 1.5) / 0.09) ** 2) - ((z - s.src) / 0.09) ** 2); // the dent under the faucet
      B[k] = START[k] = y; FLOOR[k] = 0.012;
      const top = y - deep - 0.012 * soft(x * 9, z * 9, seed + 4); if (x > rx + 0.05 * soft(z * 7, 3, seed) && x < rx + rl + 0.07 * soft(z * 7, 5, seed)) FLOOR[k] = Math.max(0.012, SEA + rise(0.8 - rx - rl * 0.5) - deep + 0.02 * soft(x * 9, z * 9, seed + 4) - (x - rx) * 0.05), FLOOR[k] = Math.min(FLOOR[k], y - 0.02);
      H[k] = Math.max(0, SEA - y); WET[k] = H[k] > 0 ? 1 : 0;
    }
    for (const a of [QX, QZ, C, U, W, OB, GRASS, SP, TU, TW]) a.fill(0); s.q = 0; s.t = 0; s.n = 0;
  };
  s.step = () => {
    s.t += DT; s.n++; const si = Math.round((-1.5 - X0) / D), sj = Math.round((s.src - Z0) / D);
    if (s.q > 0) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) H[(si + a) * NZ + sj + b] += (s.q * DT) / (25 * D * D);
    for (let k = 0; k < N; k++) {
      const b0 = B[k] + OB[k], z0 = b0 + H[k], h0 = H[k];
      if (k < N - NZ) { const n = k + NZ, h1 = H[n]; if (h0 > 2e-4 || h1 > 2e-4) { const b1 = B[n] + OB[n], z1 = b1 + h1, hf = Math.max(z0, z1) - Math.max(b0, b1); if (hf > 2e-4) { const m = K.n2 * (1 + 5 * Math.max(GRASS[k], GRASS[n])); let v = (QX[k] - (GR * hf * DT * (z1 - z0)) / D) / (1 + (GR * DT * m * Math.abs(QX[k])) / (hf * hf * Math.cbrt(hf))); const c = hf * 0.7; QX[k] = v > c ? c : v < -c ? -c : v; } else QX[k] = 0; } else QX[k] = 0; }
      if ((k + 1) % NZ) { const n = k + 1, h1 = H[n]; if (h0 > 2e-4 || h1 > 2e-4) { const b1 = B[n] + OB[n], z1 = b1 + h1, hf = Math.max(z0, z1) - Math.max(b0, b1); if (hf > 2e-4) { const m = K.n2 * (1 + 5 * Math.max(GRASS[k], GRASS[n])); let v = (QZ[k] - (GR * hf * DT * (z1 - z0)) / D) / (1 + (GR * DT * m * Math.abs(QZ[k])) / (hf * hf * Math.cbrt(hf))); const c = hf * 0.7; QZ[k] = v > c ? c : v < -c ? -c : v; } else QZ[k] = 0; } else QZ[k] = 0; }
    }
    const r = DT / D;
    for (let k = 0; k < N; k++) { // no cell gives more than it has
      const l = k >= NZ ? QX[k - NZ] : 0, d = k % NZ ? QZ[k - 1] : 0, o = (Math.max(0, QX[k]) + Math.max(0, QZ[k]) + Math.max(0, -l) + Math.max(0, -d)) * r; OUT[k] = o > H[k] ? H[k] / o : 1;
    }
    for (let k = 0; k < N; k++) { if (QX[k]) QX[k] *= QX[k] > 0 ? OUT[k] : OUT[k + NZ]; if (QZ[k]) QZ[k] *= QZ[k] > 0 ? OUT[k] : OUT[k + 1]; }
    for (let k = 0; k < N; k++) H[k] = Math.max(0, H[k] + r * ((k >= NZ ? QX[k - NZ] : 0) - QX[k] + (k % NZ ? QZ[k - 1] : 0) - QZ[k]));
    for (let k = N - NZ; k < N; k++) H[k] = Math.max(0, SEA - B[k]); // the sea keeps its level
    if (s.n % 2 === 0) { s.carry(DT * 2 * K.speed); s.smooth(DT * 2 * K.speed); } if (s.n % 4 === 0) s.slump();
  };
  s.carry = (dt) => {
    for (let k = 0; k < N; k++) { const h = H[k]; if (h < 6e-4) { U[k] = W[k] = SP[k] = 0; continue; } const d = 0.5 / Math.max(h, 0.004); U[k] = ((k >= NZ ? QX[k - NZ] : 0) + QX[k]) * d; W[k] = ((k % NZ ? QZ[k - 1] : 0) + QZ[k]) * d; SP[k] = Math.hypot(U[k], W[k]); }
    for (let i = 1; i < NX - 1; i++) for (let j = 1; j < NZ - 1; j++) { const k = i * NZ + j; if (H[k] < 6e-4) continue; let a = 0, n = 0; for (const [o, m] of NEAR) if (H[k + o] > 6e-4) { a += m * SP[k + o]; n += m; } S2[k] = a / n; }
    for (let i = 1; i < NX - 1; i++) for (let j = 1; j < NZ - 1; j++) {
      const k = i * NZ + j, h = H[k]; let c = C[k]; if (h < 6e-4) { if (c) { B[k] += c; C[k] = 0; } TU[k] = TW[k] = 0; continue; }
      const u = U[k], w = W[k], sp = S2[k], hold = 1 + 9 * GRASS[k], cap = K.cap * Math.max(0, sp * sp - K.uc * K.uc * hold) * Math.min(1, h / 0.006);
      let e = (cap - c) * Math.min(1, dt / K.T); if (e > 0) e = Math.min((e / hold) * (OB[k] ? 0 : 1), Math.max(0, B[k] - FLOOR[k])); else e = -Math.min(-e, h * 0.5);
      B[k] -= e; c += e; C[k] = c;
      let tu = u, tw = w; if (sp > 0.03) { // where the stream bends, the water near the bottom slides toward the inside and takes sand with it
        const ux = U[k + NZ] - U[k - NZ], uz = U[k + 1] - U[k - 1], wx = W[k + NZ] - W[k - NZ], wz = W[k + 1] - W[k - 1], ax = u * ux + w * uz, az = u * wx + w * wz, kap = Math.max(-7, Math.min(7, (u * az - w * ax) / (2 * D * (sp * sp * sp + 1e-4)))), g = Math.max(-0.7, Math.min(0.7, K.sec * h * kap)); tu -= g * w; tw += g * u;
        tu -= K.slope * sp * Math.max(-1, Math.min(1, (B[k + NZ] - B[k - NZ]) / (2 * D))); tw -= K.slope * sp * Math.max(-1, Math.min(1, (B[k + 1] - B[k - 1]) / (2 * D)));
      }
      TU[k] = tu; TW[k] = tw;
    }
    C2.set(C); const r = dt / D, lim = 0.24;
    for (let i = 1; i < NX - 1; i++) for (let j = 1; j < NZ - 1; j++) {
      const k = i * NZ + j; let n = k + NZ; if (H[k] > 6e-4 && H[n] > 6e-4 && i < NX - 2) { const v = Math.max(-lim, Math.min(lim, (TU[k] + TU[n]) * 0.5 * r)), m = v > 0 ? v * C[k] : v * C[n]; C2[k] -= m; C2[n] += m; }
      n = k + 1; if (H[k] > 6e-4 && H[n] > 6e-4 && j < NZ - 2) { const v = Math.max(-lim, Math.min(lim, (TW[k] + TW[n]) * 0.5 * r)), m = v > 0 ? v * C[k] : v * C[n]; C2[k] -= m; C2[n] += m; }
    }
    C.set(C2);
  };
  s.smooth = (dt) => { // sand rolling along the bottom also rolls sideways into the hollows
    const g = (K.roll * dt) / (D * D); for (let i = 1; i < NX - 2; i++) for (let j = 1; j < NZ - 2; j++) { const k = i * NZ + j; if (H[k] < 6e-4) continue; for (const n of [k + 1, k + NZ]) if (H[n] > 6e-4 && !OB[k] && !OB[n]) { const d = B[k] - B[n]; let m = d * Math.min(0.2, g * Math.min(SP[k], SP[n], 0.6)) / (1 + 5 * GRASS[k]); m = m > 0 ? Math.min(m, Math.max(0, B[k] - FLOOR[k])) : -Math.min(-m, Math.max(0, B[n] - FLOOR[n])); B[k] -= m; B[n] += m; } }
  };
  s.slump = () => { // banks that are too steep fall in; roots hold them up
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const k = i * NZ + j; if (i < NX - 1) fall(k, k + NZ); if (j < NZ - 1) fall(k, k + 1); }
  };
  const fall = (a, b) => { let d = B[a] - B[b]; if (d < 0) { const t = a; a = b; b = t; d = -d; } if (d < 0.6 * D || OB[a] || OB[b]) return; const wet = H[b] > 8e-4, lim = (wet ? K.bank : 1.3) * D * (1 + 1.6 * GRASS[a]); if (d > lim) { const m = Math.min(0.22 * (d - lim), Math.max(0, B[a] - FLOOR[a])); B[a] -= m; B[b] += m; } };
  s.dig = (x, z, r = 0.075, deep = 0.035) => { // sand is not lost: it goes to the rim
    let got = 0, rim = 0; const R = Math.ceil((r * 2) / D), ci = Math.round((x - X0) / D), cj = Math.round((z - Z0) / D), cells = [];
    for (let i = Math.max(1, ci - R); i <= Math.min(NX - 2, ci + R); i++) for (let j = Math.max(1, cj - R); j <= Math.min(NZ - 2, cj + R); j++) { const k = i * NZ + j, d = Math.hypot(X0 + i * D - x, Z0 + j * D - z) / r; if (OB[k]) continue; if (d < 1) { const m = Math.min(deep * (1 - d * d) ** 1.5, Math.max(0, B[k] - FLOOR[k])); B[k] -= m; got += m; } else if (d < 1.8) { const w = Math.sin(((d - 1) / 0.8) * Math.PI); cells.push(k, w); rim += w; } }
    if (rim) for (let i = 0; i < cells.length; i += 2) B[cells[i]] += (got * cells[i + 1]) / rim; return got;
  };
  return s;
}

const S = THREE.MathUtils.smoothstep, TOP = 0.42, Y0 = TOP + 0.03, TALL = 1.4, up = (h) => Y0 + h * TALL, V = (x, y, z) => new THREE.Vector3(x, y, z), telling = () => document.body.classList.contains('telling');
const ZE = Z0 + (NZ - 1) * D, XE = X0 + (NX - 1) * D, FLOWS = [0, 0.0005, 0.0009], WETLY = 0.0012;

export function createRiver({ sound, say, spray, setActions }) {
  const root = new THREE.Group(), talk = narrator(say), sim = makeSim(), { B, H, U, W, SP, FLOOR, START, OB, GRASS, WET } = sim; root.add(table(3.72, 1.78, TOP, 0));
  const c = new THREE.Color(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), a = V(0, 0, 0), sv = V(0, 0, 0), tag = V(0, 0, 0);
  const inst = (geo, mat, n) => { const o = new THREE.InstancedMesh(geo, mat, n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; for (let i = 0; i < n; i++) o.setMatrixAt(i, m4.makeScale(0, 0, 0)); root.add(o); return o; };
  /* the tray: wooden boards, and a clear front so that the layers can be seen */
  { const w = wood('#b98352'), t = new THREE.Group(), side = [[X0 - 0.04, 0], [XE + 0.04, 0], [XE + 0.04, 0.265], [X0 - 0.04, 0.68]];
    const back = cutout(side, 0.035, w, false); back.position.set(0, TOP + 0.008, Z0 - 0.03); t.add(back, box(0.04, 0.7, 1.5, w, X0 - 0.03, TOP + 0.35, 0, 0.012), box(0.04, 0.28, 1.5, w, XE + 0.03, TOP + 0.14, 0, 0.012), box(3.4, 0.05, 0.045, w, 0, TOP + 0.025, ZE + 0.032, 0.012), box(3.36, 0.02, 1.42, w, 0, TOP + 0.01, 0, 0.004)); root.add(bakeAll(t));
    const front = cutout(side.map(([x, y]) => [x * 0.985, y * 0.93 + (y ? 0 : 0.05)]), 0.004, glass('#eefaff', 0.1), false); front.position.set(0, TOP, ZE + 0.022); front.castShadow = false; front.renderOrder = 6; root.add(front); }

  /* sand */
  const ROWS = 6, GN = N + NX * ROWS, sp = new Float32Array(GN * 3), sn = new Float32Array(GN * 3), sc = new Float32Array(GN * 3), si = [];
  for (let i = 0; i < NX - 1; i++) { for (let j = 0; j < NZ - 1; j++) { const k = i * NZ + j; si.push(k, k + 1, k + NZ, k + 1, k + NZ + 1, k + NZ); } for (let r = 0; r < ROWS - 1; r += 2) { const u = N + i * ROWS + r; si.push(u, u + ROWS, u + 1, u + 1, u + ROWS, u + ROWS + 1); } }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('normal', new THREE.BufferAttribute(sn, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3)); sg.setIndex(si);
  const sandM = matte('#ffffff', 0.95, 'soil'); sandM.vertexColors = true; const sand = mesh(sg, sandM); sand.frustumCulled = false; root.add(sand);
  const COL = Object.fromEntries(Object.entries({ dry: '#e3c591', wet: '#a47b4e', rock: '#717885', rockWet: '#5a626d', turf: '#7c9a4a', deep: '#c9a673', low: '#b08a5b', sea: '#cdb283' }).map(([k, v]) => [k, new THREE.Color(v)]));
  /* water */
  const WN = N + NX * 2, wp = new Float32Array(WN * 3), wn = new Float32Array(WN * 3), wc = new Float32Array(WN * 4), wf = new Float32Array(WN * 2), wi = [], surf = new Float32Array(N), deepAt = new Float32Array(N);
  for (let i = 0; i < NX - 1; i++) { for (let j = 0; j < NZ - 1; j++) { const k = i * NZ + j; wi.push(k, k + 1, k + NZ, k + 1, k + NZ + 1, k + NZ); } const u = N + i * 2; wi.push(u, u + 2, u + 1, u + 1, u + 2, u + 3); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('normal', new THREE.BufferAttribute(wn, 3)); wg.setAttribute('color', new THREE.BufferAttribute(wc, 4)); wg.setAttribute('aFlow', new THREE.BufferAttribute(wf, 2)); wg.setIndex(wi);
  const clock = { value: 0 }, wm = new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, roughness: 0.34, envMapIntensity: 0.4, depthWrite: false });
  wm.onBeforeCompile = (s) => { // ripples and foam ride along with the real current
    s.uniforms.uT = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFlow; varying vec2 vFlow; varying vec2 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = aFlow; vAt = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uT; varying vec2 vFlow; varying vec2 vAt;
      float h2(vec2 p) { p = fract(p * vec2(0.3183, 0.3679) + 0.1); p *= 19.0; return fract(p.x * p.y * (p.x + p.y)); }
      float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float rip(vec2 p) { return n2(p * 38.0) * 0.65 + n2(p * 85.0) * 0.35; }
      float drift(vec2 p) { float a = fract(uT * 0.9), b = fract(uT * 0.9 + 0.5); vec2 v = vFlow * 0.5 + vec2(0.016, 0.011); return mix(rip(p - v * a), rip(p + 3.7 - v * b), abs(a * 2.0 - 1.0)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float wSp = length(vFlow), wD = drift(vAt); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.97, 1.0), smoothstep(0.5, 1.5, wSp) * smoothstep(0.56, 0.8, wD) * 0.6);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float e = 0.004, k = 0.0034 * smoothstep(0.04, 0.8, wSp), still = 1.0 - smoothstep(0.03, 0.2, wSp); vec2 g = vec2(drift(vAt + vec2(e, 0.0)) - wD, drift(vAt + vec2(0.0, e)) - wD) / e * k; // still water has only small, even waves
        g += still * 0.03 * (vec2(0.94, 0.34) * cos(dot(vAt, vec2(94.0, 34.0)) - uT * 2.1) + vec2(0.8, -0.6) * cos(dot(vAt, vec2(104.0, -78.0)) - uT * 2.6) + 0.7 * vec2(0.3, 0.95) * cos(dot(vAt, vec2(51.0, 162.0)) + uT * 3.0)); normal = normalize(normal + mat3(viewMatrix) * vec3(-g.x, 0.0, -g.y)); }`);
  };
  const water = new THREE.Mesh(wg, wm); water.receiveShadow = true; water.frustumCulled = false; water.renderOrder = 2; root.add(water);
  const BLUE = new THREE.Color('#3fbfd2'), SEAB = new THREE.Color('#0a5a9c'), MUD = new THREE.Color('#c9a566');

  /* pebbles lie buried at every depth: the river uncovers them */
  const PEB = 300, pebs = Array.from({ length: PEB }, (_, i) => { const r = 0.006 + 0.011 * hash(i, 3, 1) ** 2; return { i: 2 + Math.floor(hash(i, 1, 2) * (NX - 5)), j: 2 + Math.floor(hash(i, 2, 3) * (NZ - 5)), r, down: hash(i, 4, 5) * 0.075 - 0.004, y: 0, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(hash(i, 5, 1) * 6, hash(i, 6, 1) * 6, 0)) }; });
  const pebG = new THREE.IcosahedronGeometry(1, 1).scale(1.2, 0.75, 1), pebM = inst(pebG, matte('#ffffff', 0.8, 'stone'), PEB); pebs.forEach((p, i) => pebM.setColorAt(i, c.set(['#a59c90', '#8b7f74', '#c2b6a3', '#7c8288', '#a8785c'][i % 5])));
  /* foam that shows how the water runs */
  const FO = 150, foam = Array.from({ length: FO }, () => ({ x: 0, z: 0, t: 0, y: 0 })), foamM = inst(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 }), FO); foamM.castShadow = false; foamM.renderOrder = 3;

  /* the tap */
  const brass = metal('#d9ab4e', 0.22), TX = -1.5, spoutY = TOP + 0.86, neck = new THREE.CatmullRomCurve3([V(X0 - 0.075, TOP + 0.02, 0), V(X0 - 0.075, TOP + 0.6, 0), V(X0 - 0.07, TOP + 0.89, 0), V(X0 - 0.01, TOP + 0.98, 0), V(TX - 0.03, TOP + 0.975, 0), V(TX, TOP + 0.92, 0), V(TX, spoutY, 0)]), tapG = new THREE.Group();
  tapG.add(mesh(new THREE.TubeGeometry(neck, 60, 0.024, 16), brass), mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.045, 24), brass, TX, spoutY + 0.018, 0), mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.03, 28), brass, X0 - 0.075, TOP + 0.015, 0), mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.075, 24), brass, X0 + 0.01, TOP + 0.99, 0), mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.09, 14), brass, X0 + 0.01, TOP + 1.06, 0)); root.add(bakeAll(tapG));
  const wheel = new THREE.Group(), blue = matte('#2d7fd0', 0.3); wheel.position.set(X0 + 0.01, TOP + 1.095, 0); const wh = new THREE.Group(); wh.add(mesh(new THREE.TorusGeometry(0.07, 0.013, 14, 40).rotateX(Math.PI / 2), blue), mesh(new THREE.SphereGeometry(0.02, 18, 12), blue)); for (let i = 0; i < 4; i++) { const s = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 10).rotateZ(Math.PI / 2).translate(0.035, 0, 0), blue); s.rotation.y = i * 1.5708; wh.add(s); } wheel.add(bakeAll(wh)); root.add(wheel);
  const pourM = new THREE.MeshPhysicalMaterial({ color: '#7cc4ee', roughness: 0.05, transparent: true, opacity: 0.72, clearcoat: 1 }), jet = mesh(new THREE.CylinderGeometry(0.85, 1, 1, 18, 8).translate(0, -0.5, 0), pourM, TX, spoutY, 0); jet.castShadow = false; jet.visible = false; root.add(jet);

  /* stones and grass */
  const MAX = 9, shapes = [1, 4, 8].map((s) => rock(0.068, '#8f949b', s)), stones = Array.from({ length: MAX }, (_, i) => { const m = new THREE.Mesh(shapes[i % 3].geometry, shapes[i % 3].material); m.castShadow = m.receiveShadow = true; m.rotation.y = i * 1.7; m.visible = false; m.userData = { on: false, y: 0, v: 0, down: false }; root.add(m); return m; });
  const tuft = mergeGeometries([[-0.42, 0, 1], [-0.12, 1.5, 1.25], [0.2, 2.7, 0.9], [0.5, 4, 1.05], [0.1, 5.2, 1.3]].map(([r, y, h]) => { const g = new THREE.ConeGeometry(0.0055, 0.075 * h, 4, 3), p = g.attributes.position; g.translate(0, 0.0375 * h, 0); for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) ** 2 * 3.5); return g.rotateZ(r).rotateY(y); })); tuft.computeVertexNormals();
  const PER = 46, blades = Array.from({ length: MAX * PER }, () => ({ on: false, x: 0, z: 0, k: 0, s: 1, r: 0, grow: 0, y: 0 })), grassM = inst(tuft, matte('#ffffff', 0.85, 'leaf'), MAX * PER); blades.forEach((b, i) => grassM.setColorAt(i, c.setHSL(0.27 + 0.05 * hash(i, 1, 9), 0.5, 0.3 + 0.12 * hash(i, 2, 9))));
  let flow = 0, tool = null, nStone = 0, nGrass = 0, rest = 9, acc = 0, look = 0, ran = 0, dug = 0, last = null, hover = V(0, 0, 0), found = {}, turned = 0, tellQ = false, since = 0, ghost = 0, drew = false, held = false, trace = -1;
  const at = (x, z) => { const u = Math.min(NX - 1.001, Math.max(0, (x - X0) / D)), v = Math.min(NZ - 1.001, Math.max(0, (z - Z0) / D)), i = Math.floor(u), j = Math.floor(v), k = i * NZ + j, f = u - i, g = v - j; return (B[k] * (1 - f) + B[k + NZ] * f) * (1 - g) + (B[k + 1] * (1 - f) + B[k + NZ + 1] * f) * g; };
  const cell = (x, z) => Math.min(NX - 1, Math.max(0, Math.round((x - X0) / D))) * NZ + Math.min(NZ - 1, Math.max(0, Math.round((z - Z0) / D)));

  function draw() {
    for (let k = 0; k < N; k++) if (H[k] > WETLY) { surf[k] = B[k] + OB[k] + H[k]; deepAt[k] = H[k]; } else deepAt[k] = -1;
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      const k = i * NZ + j, p = k * 3, x = X0 + i * D, z = Z0 + j * D, l = i ? k - NZ : k, r = i < NX - 1 ? k + NZ : k, u = j ? k - 1 : k, d = j < NZ - 1 ? k + 1 : k, y = B[k];
      const nx = (TALL * (B[l] - B[r])) / (((r - l) / NZ) * D), nz = (TALL * (B[u] - B[d])) / ((d - u) * D), n = 1 / Math.hypot(nx, 1, nz);
      sp[p] = x; sp[p + 1] = up(y); sp[p + 2] = z; sn[p] = nx * n; sn[p + 1] = n; sn[p + 2] = nz * n;
      const damp = WET[k]; c.lerpColors(COL.dry, COL.wet, damp * 0.85); if (y < SEA - 0.01) c.lerp(COL.sea, 0.4);
      const bare = FLOOR[k] > 0.02 ? 1 - Math.min(1, Math.max(0, (y - FLOOR[k] - 0.0015) / 0.004)) : 0; if (bare) c.lerp(damp > 0.5 ? COL.rockWet : COL.rock, bare); if (GRASS[k]) c.lerp(COL.turf, GRASS[k] * 0.65);
      let hollow = 0; if (i > 3 && i < NX - 4 && j > 3 && j < NZ - 4) hollow = (B[k - 4 * NZ] + B[k + 4 * NZ] + B[k - 4] + B[k + 4]) / 4 - y; // light does not reach into hollows
      const v = (0.93 + 0.14 * hash(i, j, 2)) * (1 - Math.max(-0.12, Math.min(0.42, hollow * 13))); sc[p] = c.r * v; sc[p + 1] = c.g * v; sc[p + 2] = c.b * v;
      /* water: a dry corner next to water takes its neighbors' level, so the edge is where the sand really meets it */
      let s = surf[k], h = deepAt[k], uu = U[k], ww = W[k]; if (h < 0) { let m = 0, q = 0; uu = ww = 0; for (const o of [l, r, u, d]) if (deepAt[o] >= 0) { s = m ? s + surf[o] : surf[o]; uu += U[o]; ww += W[o]; m++; q += deepAt[o]; } if (m) { s = Math.min(s / m, y + OB[k] - 0.0006); h = q / m; uu /= m; ww /= m; } else { s = y - 0.012; h = 0; } }
      wp[p] = x; wp[p + 1] = up(s); wp[p + 2] = z; wf[k * 2] = uu; wf[k * 2 + 1] = ww; const mud = y < SEA - 0.02 ? 0 : Math.min(0.3, (sim.C[k] / Math.max(0.006, h)) * 1.1), t = S(h, 0.004, 0.085); c.lerpColors(BLUE, SEAB, t).lerp(MUD, mud); const o = k * 4; wc[o] = c.r; wc[o + 1] = c.g; wc[o + 2] = c.b; wc[o + 3] = h <= 0 ? 0 : Math.min(0.88, 0.2 + h * 17);
    }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const k = i * NZ + j, p = k * 3, l = i ? p - NZ * 3 : p, r = i < NX - 1 ? p + NZ * 3 : p, u = j ? p - 3 : p, d = j < NZ - 1 ? p + 3 : p; let nx = 0, nz = 0; if (deepAt[k] >= 0) { nx = Math.max(-1.5, Math.min(1.5, (wp[l + 1] - wp[r + 1]) / (2 * D))) * 0.8; nz = Math.max(-1.5, Math.min(1.5, (wp[u + 1] - wp[d + 1]) / (2 * D))) * 0.8; } const fallen = Math.max(0, Math.min(1, (Math.hypot(nx, nz) - 0.42) * 2.6)); if (fallen) { const o = k * 4; wc[o] += (0.9 - wc[o]) * fallen; wc[o + 1] += (0.96 - wc[o + 1]) * fallen; wc[o + 2] += (1 - wc[o + 2]) * fallen; wc[o + 3] = Math.max(wc[o + 3], 0.92 * fallen); } const n = 1 / Math.hypot(nx, 1, nz); wn[p] = nx * n; wn[p + 1] = n; wn[p + 2] = nz * n; }
    let mid = 0, many = 0; for (let i = 0; i < NX; i++) { const f = FLOOR[i * NZ + NZ - 1]; if (f > 0.02) { mid += f; many++; } } mid = many ? mid / many - 0.045 : 0.1;
    for (let i = 0; i < NX; i++) { // the cut front: sand, the hard layer, sand
      const k = i * NZ + NZ - 1, y = B[k], f = Math.min(y, FLOOR[k]), hard = f > 0.02, x = X0 + i * D, m = Math.min(mid, y), lo = hard ? f - 0.085 : m, hi = hard ? f : m, ys = [0, lo, lo, hi, hi, y], cols = [COL.low, COL.deep, COL.rock, COL.rock, COL.deep, COL.wet];
      for (let r = 0; r < ROWS; r++) { const p = (N + i * ROWS + r) * 3, v = 0.94 + 0.12 * hash(i, r, 7); sp[p] = x; sp[p + 1] = up(ys[r]); sp[p + 2] = ZE; sn[p] = sn[p + 1] = 0; sn[p + 2] = 1; sc[p] = cols[r].r * v; sc[p + 1] = cols[r].g * v; sc[p + 2] = cols[r].b * v; }
      const wet = H[k] > WETLY; for (let r = 0; r < 2; r++) { const n = N + i * 2 + r, p = n * 3, o = n * 4; wp[p] = x; wp[p + 1] = up(y + (r && wet ? H[k] : 0)); wp[p + 2] = ZE; wn[p] = wn[p + 1] = 0; wn[p + 2] = 1; wc[o] = SEAB.r; wc[o + 1] = SEAB.g; wc[o + 2] = SEAB.b; wc[o + 3] = wet ? 0.78 : 0; }
    }
    for (const g of [sg, wg]) for (const n of ['position', 'normal', 'color']) g.attributes[n].needsUpdate = true; wg.attributes.aFlow.needsUpdate = true;
    pebs.forEach((p, i) => { const y = B[p.i * NZ + p.j]; p.y = Math.min(p.y, y); pebM.setMatrixAt(i, m4.compose(a.set(X0 + p.i * D, up(p.y) + p.r * 0.2, Z0 + p.j * D), p.q, sv.setScalar(p.r))); }); pebM.instanceMatrix.needsUpdate = true;
  }
  function plant(dt) {
    let any = false; blades.forEach((b, i) => { if (b.on) { const y = at(b.x, b.z), k = cell(b.x, b.z); b.grow = Math.min(1, b.grow + dt * 1.8); if (b.y - y > 0.045) { b.on = false; GRASS[k] = 0; } const bend = Math.min(1.1, SP[k] * 1.6 * (H[k] > 0.004 ? 1 : 0)); grassM.setMatrixAt(i, m4.compose(a.set(b.x, up(y) - 0.003, b.z), q4.setFromEuler(e3.set(0, b.r, -bend, 'ZYX')), sv.setScalar(b.on ? b.s * b.grow : 0))); any = true; } else grassM.setMatrixAt(i, m4.makeScale(0, 0, 0)); });
    grassM.visible = any; grassM.instanceMatrix.needsUpdate = true;
  }
  /* what a child can do */
  const wake = () => (rest = 0);
  function setFlow(n, quiet) { flow = n; sim.q = FLOWS[n]; wake(); if (!quiet) { setActions(null); n ? sound.pour() : sound.drain(); } }
  const press = () => { talk.hurry(); since = 0; };
  function turn() { press(); turned++; setFlow((flow + 1) % 3); talk.speak(flow === 1 ? 'Here comes the water! Which way will it go?' : flow === 2 ? 'More water! Now it can carry more sand.' : 'The water stops. Look what it left behind!'); }
  function best(kind) { // where a stone or grass would do the most
    let score = -1, x = -0.3, z = 0; for (let n = 0; n < 500; n++) { const i = 26 + Math.floor(Math.random() * 62), j = 7 + Math.floor(Math.random() * (NZ - 14)), k = i * NZ + j; if (B[k] < SEA + 0.01) continue; let near = 0; for (const s of stones) if (s.userData.on && Math.hypot(s.position.x - X0 - i * D, s.position.z - Z0 - j * D) < 0.24) near = 1; if (near || GRASS[k] > 0.1) continue; const v = kind === 'stone' ? SP[k] : H[k] > WETLY ? 0 : Math.max(SP[k + 3], SP[k - 3], SP[k + 3 * NZ], SP[k - 3 * NZ]); if (v + Math.random() * 0.05 > score) { score = v; x = X0 + i * D; z = Z0 + j * D; } } return [x, z];
  }
  function stone(x, z, quiet) { const m = stones[nStone % MAX]; if (nStone >= MAX) return false; nStone++; m.visible = true; Object.assign(m.userData, { on: true, down: false, v: 0 }); m.position.set(Math.max(X0 + 0.1, Math.min(XE - 0.1, x)), Y0 + 0.95, Math.max(Z0 + 0.1, Math.min(ZE - 0.1, z))); wake(); if (!quiet) sound.pop(0.7); return true; }
  function land(m) { const { x, z } = m.position; m.userData.down = true; let low = 9; for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const d = Math.hypot(X0 + i * D - x, Z0 + j * D - z) / 0.072; if (d < 0.7) low = Math.min(low, B[i * NZ + j]); } m.position.y = up(low) + 0.032; for (let i = 1; i < NX - 1; i++) for (let j = 1; j < NZ - 1; j++) { const k = i * NZ + j, d = Math.hypot(X0 + i * D - x, Z0 + j * D - z) / 0.076; if (d < 1) { OB[k] = Math.max(0.004, low + 0.012 + 0.042 * Math.sqrt(1 - d * d) - B[k]); H[k] = Math.max(0, H[k] - OB[k]); } } wake(); }
  function grass(x, z, quiet) { if (nGrass >= MAX) return false; const o = nGrass++ * PER; x = Math.max(X0 + 0.12, Math.min(XE - 0.12, x)); z = Math.max(Z0 + 0.12, Math.min(ZE - 0.12, z)); for (let i = 0; i < PER; i++) { const g = i * 2.39996, r = 0.125 * Math.sqrt((i + 0.5) / PER), b = blades[o + i]; Object.assign(b, { on: true, x: x + r * Math.cos(g), z: z + r * Math.sin(g), s: 0.75 + 0.6 * Math.random(), r: Math.random() * 6.28, grow: -0.4 * Math.random() }); b.y = at(b.x, b.z); }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const d = Math.hypot(X0 + i * D - x, Z0 + j * D - z); if (d < 0.16) GRASS[i * NZ + j] = Math.max(GRASS[i * NZ + j], Math.min(1, (0.16 - d) / 0.04)); } wake(); if (!quiet) sound.brush(); return true; }
  function put(x, z) { const k = tool; tool = null; press(); if (k === 'stone') { stone(x, z); talk.speak('A hard stone! Watch the water go around it.'); } else { grass(x, z); talk.speak('Grass! Its roots hold the sand tight.'); } }
  function arm(kind) {
    press(); if (tool === kind) return put(hover.x, hover.z); if ((kind === 'stone' ? nStone : nGrass) >= MAX) { sound.pop(0.6); talk.speak(kind === 'stone' ? 'All the stones are in the river!' : 'All the grass is planted!'); return; }
    tool = kind; const [x, z] = best(kind); hover.set(x, 0, z); ghost = 0; sound.pop(1.2); talk.speak(kind === 'stone' ? 'Where do you want the stone? Tap the sand!' : 'Where do you want the grass? Tap the sand!');
  }
  function reset(quiet) {
    sim.reset(Math.floor(Math.random() * 900) + 1); begin(); if (!quiet) { press(); setActions(null); sound.brush(); talk.speak('Smooth sand again! Will the river go the same way?'); }
  }
  function begin() { flow = 0; sim.q = 0; sim.K.speed = 1.6; tool = null; nStone = nGrass = 0; stones.forEach((m) => { m.visible = false; m.userData.on = m.userData.down = false; }); blades.forEach((b) => (b.on = false)); foam.forEach((f, i) => { f.t = 0; foamM.setMatrixAt(i, m4.makeScale(0, 0, 0)); }); foamM.instanceMatrix.needsUpdate = true; pebs.forEach((p) => (p.y = B[p.i * NZ + p.j] - p.down)); trace = -1; found = {}; ran = dug = turned = since = acc = 0; rest = 9; last = null; feed(); talk.reset(); jet.visible = false; draw(); plant(0); drew = true; }

  /* where the finger meets the sand */
  const p0 = V(0, 0, 0), dir = V(0, 0, 0); function touch(ray) { p0.copy(ray.ray.origin).sub(root.position); dir.copy(ray.ray.direction); if (dir.y > -0.02) return null; let t = (Y0 + 0.68 - p0.y) / dir.y; for (let i = 0; i < 340; i++, t += 0.008) { const x = p0.x + dir.x * t, y = p0.y + dir.y * t, z = p0.z + dir.z * t; if (y < TOP) return null; if (x > X0 && x < XE && z > Z0 && z < ZE && y <= up(at(x, z))) return [x, z]; } return null; }
  function digAt(x, z, deep) { sim.dig(x, z, 0.068, deep); dug++; wake(); if (dug % 4 === 1) sound.brush(); if (!telling()) talk.remark('dig', flow ? 'You dug a new way! Will the water take it?' : 'You dug a path! Water runs to the lowest place.'); }

  /* does the tray hold a delta, a waterfall, an island? Looked at now and then, in the real sand and water */
  const fed = new Uint8Array(N), mark = new Uint8Array(N), stack = new Int32Array(N);
  function feed() { // which water hangs together with the tap or the sea? Any other puddle sinks into the sand
    let top = 0; fed.fill(0); const add = (k) => { if (!fed[k] && H[k] > 8e-4) { fed[k] = 1; stack[top++] = k; } }; for (let k = N - 2 * NZ; k < N; k++) add(k); if (flow) for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) add(cell(-1.5, sim.src) + i * NZ + j);
    while (top) { const k = stack[--top], i = Math.floor(k / NZ), j = k % NZ; for (let u = Math.max(0, i - 1); u <= Math.min(NX - 1, i + 1); u++) for (let v = Math.max(0, j - 1); v <= Math.min(NZ - 1, j + 1); v++) add(u * NZ + v); }
    for (let k = 0; k < N; k++) if (!fed[k] && H[k] > 0) fed[k] = 2;
  }
  function inspect() {
    feed();
    let n = 0, x = 0, z = 0; for (let k = 0; k < N; k++) if (START[k] < SEA - 0.006 && B[k] > SEA - 0.012) { n++; x += Math.floor(k / NZ); z += k % NZ; }
    found.delta = n > 150 ? [X0 + (x / n) * D, SEA, Z0 + (z / n) * D] : null;
    let drop = 0.026, spot = null, bare = 0; for (let i = 20; i < 60; i++) for (let j = 2; j < NZ - 2; j++) { const k = i * NZ + j; if (FLOOR[k] < 0.02 || B[k] - FLOOR[k] > 0.003 || H[k] < WETLY) continue; bare++; const d = B[k] - B[k + 3 * NZ]; if (H[k + 3 * NZ] > WETLY && d > drop) { drop = d; spot = [X0 + (i + 1.5) * D, B[k], Z0 + j * D]; } } found.fall = spot; found.rock = bare > 14;
    const was = found.isle; found.isle = null; mark.fill(0); for (let s = NZ; s < N - NZ; s++) { if (mark[s] || H[s] > WETLY || B[s] < SEA) continue; let top = 0, size = 0, open = false, sx = 0, sz = 0, st = 0; stack[top++] = s; mark[s] = 1; while (top) { const k = stack[--top], i = Math.floor(k / NZ), j = k % NZ; size++; sx += i; sz += j; if (OB[k]) st++; if (!i || !j || i === NX - 1 || j === NZ - 1) { open = true; continue; } for (const o of [k - NZ, k + NZ, k - 1, k + 1]) if (!mark[o] && H[o] <= WETLY) { mark[o] = 1; stack[top++] = o; } } if (!open && size > 30 && st < size * 0.3 && size > (found.isle?.[3] ?? 0)) found.isle = [X0 + (sx / size) * D, B[s], Z0 + (sz / size) * D, size]; }
    found.island = was && ran > 12 ? found.isle : null; let lo = 9, hi = -9; if (flow) for (let i = 14; i < 96; i++) { let m = 0, w = 0; for (let j = 0; j < NZ; j++) { const k = i * NZ + j, f = H[k] * SP[k]; m += f * j; w += f; } if (w > 0) { const v = Z0 + (m / w) * D; lo = Math.min(lo, v); hi = Math.max(hi, v); } } found.bend = hi - lo > 0.2;
  }
  const pinAt = (o, lift = 0.09, back = 0) => (o ? tag.set(o[0], up(o[1]) + lift, o[2] + back) : null);
  const ACT = {
    water: [['Water on', '#49b4ee'], ['More water', '#1f7fd0'], ['Water off', '#c7d3dc']].map(([label, k]) => ({ id: 'water', label, icon: `<path d="M20 4c7 9 11 14 11 20a11 11 0 0 1-22 0C9 18 13 13 20 4z" fill="${k}"/><path d="M14 24c0 4 2 6 5 6"/>`, run: turn })),
    rest: [
      { id: 'stone', label: 'Stone', icon: '<path d="M5 28c-1-8 5-16 13-17 9-1 17 6 17 14 0 5-4 7-15 7S6 33 5 28z" fill="#9aa1a8"/><path d="M12 22c1-3 4-5 7-5" stroke="#fff" stroke-width="3"/>', run: () => arm('stone') },
      { id: 'grass', label: 'Grass', icon: '<path d="M6 34C8 24 6 16 3 11c6 3 9 9 10 15 0-9 2-16 7-22 1 8 1 15 1 21 2-7 6-12 13-14-5 6-6 14-5 23z" fill="#5da53c"/>', run: () => arm('grass') },
      { id: 'again', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 11" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run: () => reset(false) },
    ],
  };
  const hitTap = touchBox(0.4, 0.62, 0.4, -1.58, TOP + 0.95, 0); root.add(hitTap); reset(true);
  const wide = null, near = (x, z, w = 1.5) => ({ at: [x, TOP + 0.2, z], w, h: w * 0.6, pitch: 0.75 });

  return {
    root, name: 'Make a river', color: '#cfe3dc', hello: 'Can you make a river? Press Water on, or dig a path in the sand!',
    facts: ['Water runs downhill. It always takes the lowest way it can find.', 'Fast water can carry sand. Slow water has to drop it.', 'In a bend, the water on the outside is fast. It wears the bank away.', 'On the inside of a bend, the water is slow. It leaves sand there.', 'Where a river meets the sea, it slows down and drops its sand. That new land is a delta.', 'Roots hold the soil together, so a bank with plants is harder to wash away.', 'Soft ground washes away faster than hard rock. That can make a waterfall.', 'Real rivers work slowly. They need many, many years to do this.'],
    ask: ['Which way will the water go? Why there?', 'Where does all that sand go?', 'What happens at the outside of the bend?'],
    home: 'Make a hill of wet sand in the sandbox or at the beach. Pour water slowly at the top, always in the same place. Then put stones or grass in the way and pour again.',
    science: 'This is a computer model of a stream table, the tray of sand that geologists use to study rivers. The water flows under gravity and friction, lifts sand (erosion) where it is fast and lets it settle (deposition) where it is slow. In a bend, water near the bed drifts toward the inside, so the outer bank is undercut and the inner bank grows into a sandbar: the bend, called a meander, gets bigger, and sometimes the river cuts it off. At the sea the river slows and builds a delta. In laboratory streams, sown plants made banks firmer and gathered many small channels into one deep one. The hard gray layer under the sand wears away far more slowly than sand; here it does not wear at all. Everything is small and very fast: real rivers take from years to many thousands of years, and most of the work is done in floods.',
    view: { at: [0, TOP + 0.3, 0.02], w: 3.75, h: 1.95, pitch: 0.82 },
    show: () => (tool ? [V(hover.x, up(at(hover.x, hover.z)), hover.z)] : [V(-1.3, up(at(-1.3, 0)), 0), V(-0.5, up(at(-0.5, 0.25)), 0.25)]),
    names: [['Sea', () => tag.set(1.4, up(SEA), 0.5)], ['Delta', () => pinAt(found.delta)], ['Waterfall', () => pinAt(found.fall, 0.1, -0.24)], ['Island', () => pinAt(found.island, 0.06)], ['Sand', () => (flow || turned ? null : tag.set(-0.2, up(0.24), 0.1))], ['Hard rock', () => telling() ? null : tag.set(sim.rock[0] + 0.13, up(FLOOR[cell(sim.rock[0] + 0.13, ZE)]) - 0.22, ZE + 0.03)]],
    next: () => (tool ? tool : !turned ? 'water' : flow && ran < 14 ? null : flow === 1 && !nStone ? 'stone' : nStone && !nGrass && ran > 24 ? 'grass' : flow === 1 && ran > 34 ? 'water' : ran > 75 ? 'again' : !flow ? 'water' : null),
    get found() { return { ...found, flow, ran }; }, sim,
    story: [
      { say: 'Here is a hill of sand, and a little sea. There is no river yet.', do() { sim.reset(8, 0.017); begin(); tellQ = true; sim.K.speed = 2; }, hold: 0.6, see: null },
      { say: 'Let us draw a winding path. Now turn on the water, high on the hill!', do() { trace = 0; }, hold: 3 },
      { say: 'Down, down, down! Water always looks for the lowest way.', hold: 2 },
      { say: 'It picks up sand and carries it along. It cuts a path. Now it is a river!', hold: 2, see: near(-0.7, 0, 1.9) },
      { say: 'Look at the bend. On the outside the water is fast, and it wears the bank away.', hold: 2 },
      { say: 'On the inside the water is slow, and drops its sand. So the bend grows and grows.', hold: 2 },
      { say: 'Rock was hiding under the sand! The water cannot cut it, so it tumbles down. A waterfall!', hold: 2, see: near(-0.8, 0, 1.3) },
      { say: 'At the sea the river slows down, and lets go of its sand. New land! It is called a delta.', hold: 2, see: near(0.85, 0, 1.6) },
      { say: 'A stone makes the water go around. Grass holds the bank with its roots.', do() { const s = best('stone'); stone(s[0], s[1], true); const g = best('grass'); grass(g[0], g[1]); }, hold: 2.4, see: wide },
      { say: 'Real rivers do the same work. But they need many, many years.', hold: 1 },
    ],
    get actions() { return [ACT.water[flow], ...ACT.rest]; },
    leave() { tellQ = false; reset(true); },
    down(ray) { last = null; held = false; if (ray.intersectObject(hitTap)[0]) return; const p = touch(ray); if (!p) return; if (tool) { put(...p); return; } held = true; last = p; digAt(p[0], p[1], 0.03); },
    move(ray) { if (!held) return; const p = touch(ray); if (!p) return; const d = Math.hypot(p[0] - last[0], p[1] - last[1]), n = Math.min(12, Math.floor(d / 0.035)); if (!n) return; for (let i = 1; i <= n; i++) digAt(last[0] + ((p[0] - last[0]) * i) / n, last[1] + ((p[1] - last[1]) * i) / n, 0.012); last = p; },
    up() { held = false; },
    tap(ray) { if (ray.intersectObject(hitTap)[0]) turn(); },
    update(dt, t, active) {
      if (!active && drew) return; talk.tick(dt); since += dt; if (tellQ && !telling()) { tellQ = false; reset(true); setActions(null); }
      clock.value = t; rest += dt; if (flow) { rest = 0; ran += dt; }
      stones.forEach((m, i) => { const s = m.userData; if (s.on && !s.down) { s.v += 5 * dt; m.position.y -= s.v * dt; const x = m.position.x, z = m.position.z; if (m.position.y <= up(at(x, z)) + 0.03) { const wet = H[cell(x, z)] > 0.004; land(m); sound.thud(); if (wet) { sound.plop(0.8); spray(a.copy(m.position).add(root.position), { n: 12, color: '#8fd0f5', up: 1.1, out: 0.5 }); } } } if (!s.on && i === nStone && tool === 'stone') { m.visible = true; m.position.set(hover.x, up(at(hover.x, hover.z)) + 0.2 + 0.015 * Math.sin(t * 3), hover.z); } else if (!s.on) m.visible = false; });
      if (trace >= 0) { if (!telling()) trace = -1; else { const n = Math.min(60, trace + dt * 24); for (let i = Math.ceil(trace); i < n; i++) { const x = -1.42 + i * 0.036; sim.dig(x, sim.src + 0.2 * Math.sin((x + 1.42) * 4.2), 0.068, 0.018); } wake(); trace = n; if (n >= 60) { trace = -1; setFlow(2, true); sound.pour(); } } }
      if (rest < 14) {
        acc = Math.min(acc + dt, DT * 6); while (acc >= DT) { acc -= DT; sim.step(); }
        for (let k = 0; k < N; k++) WET[k] = H[k] > WETLY ? Math.min(1, WET[k] + dt * 5) : Math.max(START[k] < SEA ? 0.6 : 0.25, WET[k] - dt * 0.02) * (WET[k] > 0.01 ? 1 : 0);
        for (let k = 0; k < N; k++) if (fed[k] === 2) H[k] = Math.max(0, H[k] - dt * 0.007);
        draw(); plant(dt); if ((look -= dt) < 0) { look = 0.6; inspect(); }
      } else if (nGrass) plant(dt);
      wheel.rotation.y += (flow * 2.4 - wheel.rotation.y) * (1 - Math.exp(-4 * dt)); jet.visible = flow > 0; if (flow) { const y = up(at(TX, 0)) + H[cell(TX, 0)] * TALL; jet.scale.set(0.011 + 0.005 * flow, spoutY - y + 0.004, 0.011 + 0.005 * flow); jet.position.x = TX + 0.0008 * Math.sin(t * 40); }
      foam.forEach((f, i) => { // foam rides on the current
        f.t -= dt; if (f.t <= 0 && flow) { for (let n = 0; n < 6; n++) { const k = NZ + Math.floor(Math.random() * (N - 2 * NZ)); if (SP[k] > 0.15 && H[k] > 0.003) { f.x = X0 + Math.floor(k / NZ) * D; f.z = Z0 + (k % NZ) * D; f.t = f.life = 0.8 + Math.random(); break; } } }
        if (f.t > 0) { const k = cell(f.x, f.z); f.x += U[k] * dt * 0.8; f.z += W[k] * dt * 0.8; if (H[k] < 0.002 || f.x > XE - 0.05) f.t = 0; const s = 0.0036 * Math.min(1, f.t * 4, (f.life - f.t) * 4 + 0.05); a.set(f.x, up(B[k] + OB[k] + H[k]) + 0.001, f.z); foamM.setMatrixAt(i, m4.compose(a, q4.setFromEuler(e3.set(0, -Math.atan2(W[k], U[k]), 0)), sv.set(s * 1.9, s * 0.35, s))); } else foamM.setMatrixAt(i, m4.makeScale(0, 0, 0));
      }); foamM.instanceMatrix.needsUpdate = true;
      drew = true; if (!active || telling() || tool) return;
      if (found.delta && flow) talk.remark('delta', 'Look at the sea! Sand piles up and makes new land. It is called a delta.');
      if (found.fall && flow) talk.remark('fall', 'A waterfall! The water cut the soft sand, but not the hard rock.');
      if (found.island && flow && ran > 9) talk.remark('island', 'You made an island! There is water all around it.');
      if (found.bend && flow && ran > 18) talk.remark('bend', 'The river bends! The outside is worn away. The inside fills with sand.');
      if (ran > 70) talk.remark('again', 'Press Start over, and make a new river. Will it look the same?');
    },
  };
}
