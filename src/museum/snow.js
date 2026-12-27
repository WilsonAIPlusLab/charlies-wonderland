import * as THREE from 'three';
import { bakeAll, box, glass, matte, mesh, metal, narrator, print, table, touchBox, wood } from './things.js';

// The snowflake is really grown. On a six-sided lattice, water in the air drifts about, freezes a little onto the rim of the ice, and a cell turns to
// ice when it has gathered enough, sooner in a corner than on a flat side (the rule of Gravner and Griffeath, 2008). Nothing says what the flake should
// look like. All six arms are in the same air and follow the same rule, so one twelfth is worked out and is right for all. The air changes a little
// on the way down, never the same way twice, so no two flakes are alike. Near -5 C ice grows along its axis: a column or a needle.
const TOP = 0.6, TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), LY = 1.66, LR = 0.72, ICE = 0.64;
const PLATE = { rho: 0.95, beta: 2.9, alpha: 0.006, theta: 0.005, kappa: 0.05, mu: 0.015, gamma: 5e-5, wob: 0, end: 0.62 }, FANS = { ...PLATE, rho: 0.82, beta: 2.6, wob: 0.12, end: 1 }, WIDE = { ...PLATE, rho: 0.9, beta: 2.2, kappa: 0.02, wob: 0.05, end: 0.9 };
const FERN = { rho: 0.62, beta: 1.6, alpha: 0.15, theta: 0.025, kappa: 0.01, mu: 0.03, gamma: 5e-5, wob: 0.1, end: 1 }, FERN2 = { ...FERN, beta: 1.4, alpha: 0.005, kappa: 0.001, mu: 0.04 }, FERN3 = { ...FERN, rho: 0.65, beta: 1.75, alpha: 0.2, theta: 0.026, kappa: 0.015, mu: 0.015 };
const SAYS = { plate: 'A small flat plate of ice, with six sides!', fans: 'Six wide arms, like six little fans!', column: 'A tiny ice pencil, with six sides!', needle: 'An ice needle! Long and very thin.', wide: 'A star with six wide arms!', fern: 'A feathery star! All six arms look alike.', capped: 'Two plates on a stick! The air changed while it was growing.', mixed: 'This one began one way and ended another way!' };

function lattice(R) {
  const key = (q, r) => { let a = Math.abs(q), b = Math.abs(r), c = Math.abs(q + r), t; if (a < b) { t = a; a = b; b = t; } if (a < c) { t = a; a = c; c = t; } if (b < c) b = c; return a * (R + 3) + b; };
  const id = new Map(), far = []; for (let m = 0; m <= R + 1; m++) for (let k = Math.ceil(m / 2); k <= m; k++) { id.set(m * (R + 3) + k, far.length); far.push([m, -k]); }
  const n = far.length, near = new Int32Array(n * 6), D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]]; far.forEach(([q, r], i) => { if (q <= R) D.forEach(([a, b], j) => { near[i * 6 + j] = id.get(key(q + a, r + b)); }); });
  const N = 2 * R + 3, where = [], from = []; for (let r = -R; r <= R; r++) for (let q = -R; q <= R; q++) if (Math.abs(q + r) <= R) { where.push((r + R + 1) * N + q + R + 1); from.push(id.get(key(q, r))); }
  const reach = Float64Array.from(far, (f) => f[0]), d = new Float64Array(n), e = new Float64Array(n), b = new Float64Array(n), c = new Float64Array(n), ice = new Uint8Array(n), fresh = [];
  const me = { N, R, rad: 0, clear(rho) { d.fill(rho); b.fill(0); c.fill(0); ice.fill(0); ice[0] = 1; c[0] = 1; d[0] = 0; me.rad = 0; },
    step(p, rho) {
      for (let i = 0; i < n; i++) { if (reach[i] > R) { e[i] = rho; continue; } if (ice[i]) { e[i] = 0; continue; } const o = i * 6; let x = d[i]; for (let j = 0; j < 6; j++) { const k = near[o + j]; x += ice[k] ? d[i] : d[k]; } e[i] = x / 7; }
      d.set(e); fresh.length = 0;
      for (let i = 0; i < n; i++) { if (ice[i] || reach[i] > R) continue; const o = i * 6; let m = 0, sum = e[i]; for (let j = 0; j < 6; j++) { const k = near[o + j]; m += ice[k]; sum += e[k]; } if (!m) continue;
        b[i] += (1 - p.kappa) * d[i]; c[i] += p.kappa * d[i]; if (m >= 4 || (m <= 2 && b[i] >= p.beta) || (m === 3 && (b[i] >= 1 || (sum < p.theta && b[i] >= p.alpha)))) { fresh.push(i); continue; }
        d[i] = p.mu * b[i] + p.gamma * c[i]; b[i] *= 1 - p.mu; c[i] *= 1 - p.gamma; }
      for (const i of fresh) { ice[i] = 1; c[i] += b[i]; b[i] = 0; d[i] = 0; if (reach[i] > me.rad) me.rad = reach[i]; }
    },
    paint(data) { for (let k = 0; k < where.length; k++) { const i = from[k], w = where[k] * 4; data[w] = ice[i] ? 255 : 0; data[w + 1] = ice[i] ? Math.min(255, c[i] * 62) : 0; } } };
  return me;
}

export function createSnow({ sound, say, small }) {
  const root = new THREE.Group(), talk = narrator(say), grid = lattice(small ? 84 : 108), FULL = grid.R - 11; root.add(table(3.7, 2.3, TOP, 0.1));
  const oak = wood('#9a6236', 0.5), brass = metal('#d9b25a', 0.26), still = new THREE.Group();

  /* the round window into the cloud: a big magnifier on a stand */
  const glassy = new THREE.Group(); glassy.position.set(0, LY, 0); root.add(glassy);
  const back = new THREE.Mesh(new THREE.CircleGeometry(LR, 72), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, cold: { value: 0 } }, vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 p; uniform float t, cold; float h(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); } float n(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 q = p * 2.6 + vec2(t * 0.05, t * 0.09); float c = n(q) * 0.55 + n(q * 2.2 + 5.0) * 0.3 + n(q * 4.5) * 0.15; vec3 a = mix(vec3(0.020, 0.060, 0.155), vec3(0.012, 0.030, 0.120), cold), b = mix(vec3(0.085, 0.190, 0.340), vec3(0.050, 0.120, 0.300), cold);
        gl_FragColor = vec4(mix(a, b, smoothstep(0.25, 0.8, c)) * (1.15 - 0.6 * dot(p, p)), 1.0);
        #include <colorspace_fragment>
      }` })); back.position.z = -0.4; glassy.add(back);
  const tube = mesh(new THREE.CylinderGeometry(LR + 0.012, LR + 0.012, 0.42, 72, 1, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#33415f', roughness: 0.6, side: THREE.DoubleSide }), 0, 0, -0.2), ring = mesh(new THREE.TorusGeometry(LR + 0.03, 0.045, 18, 90), brass); glassy.add(tube, ring);
  const pane = mesh(new THREE.CircleGeometry(LR, 60), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.07, roughness: 0.03, envMapIntensity: 1.5, depthWrite: false }), 0, 0, 0.02); pane.castShadow = false; pane.renderOrder = 9; glassy.add(pane);
  still.add(mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.3, 20), brass, 0, 0.82, -0.05), mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.07, 48), oak, 0, TOP + 0.035, -0.05), mesh(new THREE.TorusGeometry(0.3, 0.012, 10, 50).rotateX(Math.PI / 2), brass, 0, TOP + 0.07, -0.05));

  /* a dark velvet tray for the finished ones */
  const LEAN = -0.7, HOLD = V(0, TOP + 0.24, 0.8), SLOT = (i) => V((i - 2) * 0.48, 0.02, 0.05).applyAxisAngle(V(1, 0, 0), LEAN).add(HOLD), velvet = matte('#14152b', 1, 'cloth'); { const rack = new THREE.Group(); rack.position.copy(HOLD); rack.rotation.x = LEAN; rack.add(box(2.56, 0.58, 0.04, oak, 0, 0, -0.02, 0.018), box(2.44, 0.47, 0.02, velvet, 0, 0.015, 0.002, 0.008), box(2.56, 0.05, 0.08, oak, 0, -0.27, 0.02, 0.015)); still.add(rack); for (const s of [1, -1]) still.add(box(0.05, 0.34, 0.05, oak, s * 1.1, TOP + 0.17, 0.62, 0.01)); }

  /* the thermometer */
  const T = V(-1.5, TOP, 0.16); still.add(box(0.36, 0.06, 0.26, oak, T.x, TOP + 0.03, T.z, 0.02), box(0.3, 1.16, 0.05, matte('#f6f1e4', 0.6), T.x, TOP + 0.62, T.z - 0.02, 0.03), mesh(new THREE.SphereGeometry(0.052, 24, 16), matte('#d8262f', 0.2), T.x - 0.06, TOP + 0.16, T.z + 0.03));
  const LEVEL = [0.8, 0.56, 0.32], tick = matte('#28324f', 0.8); LEVEL.forEach((y, i) => { still.add(box(0.07, 0.01, 0.006, tick, T.x + 0.005, TOP + 0.16 + y, T.z + 0.008, 0)); const p = print(0.13, 0.075, '#f6f1e4', [[['28°F', '23°F', '5°F'][i], 0.5, 0.6, '#28324f']]); p.position.set(T.x + 0.092, TOP + 0.16 + y, T.z + 0.0075); root.add(p); });
  const red = mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 14).translate(0, 0.5, 0), matte('#d8262f', 0.25), T.x - 0.06, TOP + 0.17, T.z + 0.03), pipe = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.98, 18), glass('#e8f4ff', 0.12), T.x - 0.06, TOP + 0.65, T.z + 0.03); root.add(red, pipe);

  /* an old camera with bellows, joined to a microscope, as Wilson Bentley used */
  const cam = new THREE.Group(), leather = matte('#2b2422', 0.75, 'cloth'); cam.position.set(1.42, TOP, 0.02); cam.rotation.y = -0.5; root.add(cam);
  const base = new THREE.Group(); base.add(box(0.98, 0.05, 0.3, oak, 0, 0.14, 0, 0.015)); for (const [x, z] of [[-0.42, 0.1], [0.42, 0.1], [-0.42, -0.1], [0.42, -0.1]]) base.add(mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.13, 12), oak, x, 0.065, z)); for (const z of [0.12, -0.12]) base.add(box(0.9, 0.014, 0.02, brass, 0, 0.17, z, 0.004));
  base.add(box(0.05, 0.4, 0.4, oak, -0.12, 0.37, 0, 0.012), mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 24).rotateZ(Math.PI / 2), brass, -0.24, 0.38, 0), mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.08, 20).rotateZ(Math.PI / 2), brass, -0.37, 0.38, 0), box(0.02, 0.2, 0.18, brass, -0.43, 0.36, 0, 0.006), box(0.04, 0.2, 0.05, brass, -0.3, 0.26, 0, 0.01), mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 20).rotateX(Math.PI / 2), brass, -0.3, 0.28, 0.05)); cam.add(bakeAll(base));
  const rear = new THREE.Group(), folds = Array.from({ length: 9 }, (_, i) => { const m = box(0.022, 0.32 + (i % 2) * 0.035, 0.32 + (i % 2) * 0.035, leather, 0, 0.37, 0, 0.004); cam.add(m); return m; }), clicker = touchBox(1.1, 0.7, 0.5, 0, 0.35, 0); { const g = new THREE.Group(); g.add(box(0.07, 0.44, 0.44, oak, 0, 0.37, 0, 0.012), box(0.02, 0.36, 0.36, matte('#3a2c22', 0.6), 0.04, 0.37, 0, 0.006), mesh(new THREE.SphereGeometry(0.022, 14, 10), brass, 0, 0.6, 0)); rear.add(bakeAll(g)); } cam.add(rear, clicker);
  root.add(bakeAll(still));

  /* the flakes: five in the tray, one in the window */
  const iceMat = new THREE.MeshPhysicalMaterial({ color: '#cfe8ff', roughness: 0.12, transparent: true, opacity: 0.5, envMapIntensity: 1.6, side: THREE.DoubleSide, flatShading: true, depthWrite: false }), line = new THREE.LineBasicMaterial({ color: '#f4fbff', transparent: true, opacity: 0.85 });
  const stick = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateY(Math.PI / 6).rotateX(Math.PI / 2), rims = new THREE.EdgesGeometry(new THREE.CylinderGeometry(1, 1, 1, 6).rotateY(Math.PI / 6).rotateX(Math.PI / 2)), pit = new THREE.ConeGeometry(0.86, 1, 6, 1, true).rotateY(Math.PI / 6).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const shade = { vertexShader: 'varying vec2 p; varying vec3 ax, ay, az; void main() { p = position.xy; ax = normalMatrix * vec3(1, 0, 0); ay = normalMatrix * vec3(0, 1, 0); az = normalMatrix * vec3(0, 0, 1); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 p; varying vec3 ax, ay, az; uniform sampler2D tex; uniform float R, fade;
      vec2 cell(vec2 q) { ivec2 i = ivec2(q); return texelFetch(tex, clamp(i, ivec2(0), ivec2(int(R) * 2 + 2)), 0).rg; }
      vec2 look(vec2 x) { float r = x.y / 0.8660254, q = x.x - r * 0.5; vec2 u = vec2(q, r) + R + 1.0, i = floor(u), f = u - i;
        return f.x + f.y < 1.0 ? cell(i) * (1.0 - f.x - f.y) + cell(i + vec2(1, 0)) * f.x + cell(i + vec2(0, 1)) * f.y : cell(i + 1.0) * (f.x + f.y - 1.0) + cell(i + vec2(1, 0)) * (1.0 - f.y) + cell(i + vec2(0, 1)) * (1.0 - f.x); }
      void main() { vec2 x = p * R; float e = max(1.1, fwidth(x.x) * 0.8); vec2 c = look(x), s = c * 2.0, gx = vec2(0.0), gy = vec2(0.0);
        for (int i = 0; i < 6; i++) { float a = float(i) * 1.0471976; vec2 d = vec2(cos(a), sin(a)), v = look(x + d * e); s += v; gx += d.x * v; gy += d.y * v; } s /= 8.0;
        float al = smoothstep(0.3, 0.62, s.x); if (al < 0.02) discard; vec2 g = vec2(gx.x + gx.y * 2.2, gy.x + gy.y * 2.2); float rim = clamp(length(g) * 0.55, 0.0, 1.0);
        vec3 n = normalize(ax * -g.x + ay * -g.y + az * 1.5); if (n.z < 0.0) n = -n; float l = dot(n, normalize(vec3(-0.5, 0.75, 0.55))), sp = pow(max(0.0, dot(n, normalize(vec3(-0.3, 0.45, 0.9)))), 24.0);
        vec3 k = mix(vec3(0.17, 0.36, 0.66), vec3(0.62, 0.82, 0.98), 0.35 + 0.65 * max(0.0, l)) * (0.58 + s.y * 0.75) + rim * vec3(0.55, 0.62, 0.68) * (0.35 + 0.65 * max(0.0, l)) + sp * 0.22;
        gl_FragColor = vec4(k, al * fade * (0.86 + 0.14 * rim));
        #include <colorspace_fragment>
      }` };
  const makeFlake = () => {
    const g = new THREE.Group(), data = new Uint8Array(grid.N * grid.N * 4), tex = new THREE.DataTexture(data, grid.N, grid.N); tex.magFilter = tex.minFilter = THREE.NearestFilter;
    const mat = new THREE.ShaderMaterial({ ...shade, uniforms: { tex: { value: tex }, R: { value: grid.R }, fade: { value: 1 } }, transparent: true, side: THREE.DoubleSide }), plane = new THREE.PlaneGeometry(2.1, 2.1), faces = [0, 1].map(() => { const m = new THREE.Mesh(plane, mat); g.add(m); return m; });
    const rod = new THREE.Group(), pits = [0, 1].map(() => { const m = new THREE.Mesh(pit, iceMat); rod.add(m); return m; }), body = new THREE.Mesh(stick, iceMat), edge = new THREE.LineSegments(rims, line); rod.add(body, edge); g.add(rod); root.add(g); g.visible = false;
    return { g, data, tex, faces, rod, body, edge, pits, len: 0, wide: 0, slot: -1, fly: 1, turn: 0, tilt: 0, from: V(0, 0, 0) };
  };
  const pool = Array.from({ length: 6 }, makeFlake);
  const shape = (f) => { const long = f.len > 0.02; f.faces[1].visible = long; f.faces[0].position.z = long ? f.len / 2 + 0.003 : 0; f.faces[1].position.z = -f.len / 2 - 0.003; f.rod.visible = long; if (!long) return; const w = f.wide; f.body.scale.set(w, w, f.len); f.edge.scale.set(w, w, f.len); f.pits.forEach((m, i) => { const h = f.len * 0.3; m.scale.set(w, w, h * (i ? 1 : -1)); m.position.z = (i ? -1 : 1) * f.len / 2; }); };

  /* water in the air */
  const MIST = 90, mist = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0085, 8, 6), new THREE.MeshBasicMaterial({ color: '#a9d8ff', transparent: true, opacity: 0.8 }), MIST), dots = Array.from({ length: MIST }, () => ({ a: Math.random() * TAU, r: LR * Math.sqrt(Math.random()) * 0.95, z: (Math.random() - 0.5) * 0.3 - 0.1, v: 0.05 + Math.random() * 0.07 })), m4 = new THREE.Matrix4(); mist.frustumCulled = false; glassy.add(mist);
  const speck = mesh(new THREE.IcosahedronGeometry(0.02, 1), matte('#b98a55', 0.9, 'soil'), 0, 0, 0.02); glassy.add(speck);
  const flashMat = new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: 0, depthWrite: false }), flash = new THREE.Mesh(new THREE.CircleGeometry(LR, 48), flashMat); flash.position.z = 0.04; glassy.add(flash);

  /* */
  let temp = 0, damp = false, now = null, growing = false, goal = 0, age = 0, rule = PLATE, seedA = 0, seedB = 0, pick = FERN, thick = 0, kinds = [], rate = 1, made = 0, last = '', fresh = false, wait = 0, steps = 0, dirty = 0, level = LEVEL[0], cold = 0, clickT = 9, chime = 0, mistK = 0.35, hint = 0, melting = null, meltT = 0;
  const ruleNow = () => (temp === 0 ? (damp ? FANS : PLATE) : damp ? pick : WIDE), row = () => pool.filter((f) => f.slot >= 0);
  const kindNow = () => (temp === 0 ? (damp ? 'fans' : 'plate') : temp === 1 ? (damp ? 'needle' : 'column') : damp ? 'fern' : 'wide');
  const stow = (f) => { const held = row(); if (held.length >= 5) { const old = held.find((o) => o.slot === 0); old.slot = -1; old.g.visible = false; for (const o of held) if (o !== old) { o.slot--; o.from.copy(o.g.position); o.fly = 0; } } f.slot = row().length; f.from.copy(f.g.position); f.fly = -2.4; };
  const finish = () => { if (!now) return; const long = now.len > 0.15, flat = grid.rad > 14; last = long && flat ? 'capped' : new Set(kinds).size > 1 && !long ? 'mixed' : long ? (damp ? 'needle' : 'column') : kinds[0] || kindNow(); growing = false; paint(); now.kind = last; stow(now); now = null; made++; fresh = true; wait = 0; sound.chime(); talk.reset(); };
  const paint = () => { grid.paint(now.data); now.tex.needsUpdate = true; dirty = 0; };
  const start = () => { if (now) finish(); pool.forEach((f) => { if (f.fly < 0) f.fly = 0; }); fresh = false; if (melting) { melting.g.visible = false; melting = null; } now = pool.find((f) => f.slot < 0); now.len = 0; now.wide = 0.05; now.turn = 0; now.tilt = 0; now.g.visible = true; growing = true; age = 0; goal = 0; thick = 0; kinds = []; steps = 0; seedA = Math.random() * 9; seedB = Math.random() * 9; const base2 = [FERN, FERN2, FERN3][Math.floor(Math.random() * 3)]; pick = { ...base2, beta: base2.beta * (0.96 + Math.random() * 0.1), alpha: base2.alpha * (0.7 + Math.random() * 0.8) }; grid.clear(ruleNow().rho); now.data.fill(0); paint(); shape(now); sound.plop(1.6); talk.hurry(); talk.reset(); };
  const colder = (to = (temp + 1) % 3) => { temp = to; fresh = false; hint = 1; sound.whoosh(0.5); talk.hurry(); talk.reset(); }, wetter = (to = !damp) => { damp = to; fresh = false; hint = 2; sound.hush(); talk.hurry(); talk.reset(); };
  const melt = () => { if (!now) return; growing = false; melting = now; now = null; meltT = 0; sound.plop(1.8); };
  const snap = () => { clickT = 0; sound.click(); };
  const reset = () => { pool.forEach((f) => { f.slot = -1; f.g.visible = false; f.fly = 1; }); now = null; growing = false; melting = null; temp = 0; damp = false; made = 0; fresh = false; rate = 1; hint = 0; last = ''; clickT = 9; talk.reset(); };
  const windowHit = touchBox(LR * 2, LR * 2, 0.3, 0, LY, 0), warmHit = touchBox(0.5, 1.3, 0.4, T.x, TOP + 0.6, T.z); root.add(windowHit, warmHit);
  const rowTag = V(0, TOP - 0.06, 1.16), mercury = V(T.x, TOP + 1.33, T.z);
  return {
    root, name: 'Snowflakes', color: '#7fa8dc', hello: 'How does a snowflake grow? Press New snowflake!',
    ask: ['How many arms does it have?', 'Are all the arms alike?', 'What changes when the cloud is colder?', 'Can you find two that are just the same?'],
    home: 'When it snows, put a dark glove or black paper outside until it is cold. Catch some flakes on it and look quickly with a magnifying glass. Many are broken or lumpy, so keep looking for a star.',
    science: 'A snow crystal starts when water freezes around a tiny speck, often dust. Water vapor then freezes straight onto the ice. Water molecules in ice line up in a six-sided pattern, so the crystal has six sides or six arms. The arms look alike because they grow in the same air at the same time. The shape depends mostly on temperature: flat plates near 28 F (-2 C), columns and needles near 23 F (-5 C), and big plates and stars near 5 F (-15 C). Damper air makes larger, more branched crystals. Perfect stars are rarer than broken or lumpy flakes. Here each flat flake really grows by a published lattice rule (Gravner and Griffeath, 2008), with settings chosen to match the shapes seen at each temperature. The columns are drawn from a simpler rule. Wilson Bentley of Jericho, Vermont, photographed his first snow crystal on January 15, 1885, and took more than 5,000 pictures.',
    show: () => [V(0, LY, 0.1)],
    names: [['A little cold', () => (temp === 0 ? mercury : null)], ['Cold', () => (temp === 1 ? mercury : null)], ['Very cold', () => (temp === 2 ? mercury : null)], ['Dust speck', () => ((!now && !melting && !pool.some((f) => f.fly < 0)) || (now && grid.rad < 5 && now.len < 0.1) ? V(0, LY - 0.12, 0.05) : null)], ['Water in the air', V(0, LY + 0.56, 0.05)], ['Your snowflakes', () => (pool.some((f) => f.slot >= 0 && f.fly > 0.5) ? rowTag : null)], ['Snow camera', V(1.44, TOP + 0.76, 0.02)]],
    next: () => (growing || !made && now ? null : !made ? 'grow' : hint ? 'grow' : !fresh || wait < 2.5 ? null : temp < 2 && made % 2 ? 'cold' : !damp ? 'damp' : temp < 2 ? 'cold' : 'grow'),
    view: { at: [0, 1.36, 0.15], w: 3.75, h: 2.3, pitch: 0.22 },
    facts: ['A snowflake starts with a tiny speck of dust, high up in a cloud.', 'Water in the air freezes onto the ice. That is how a snowflake grows!', 'A snow crystal has six sides or six arms. Count them!', 'All the arms grow in the same air. That is why they look alike.', 'The cold changes the shape. Some are stars, some are plates, and some are needles!', 'Every snowflake falls its own way through the cloud. So each one looks different.'],
    story: [
      { say: 'High up in a cold cloud floats a tiny speck of dust. Can you see it?', do() { reset(); temp = 2; damp = true; }, hold: 2.5, see: { at: [0, 1.6, 0.3], w: 2, h: 1.75, pitch: 0.12 } },
      { say: 'Water in the air freezes onto the speck, bit by bit. A snowflake begins!', do() { start(); }, hold: 3 },
      { say: 'Look, six arms! They all grow in the same air, so they all look alike.', hold: 3 },
      { say: 'Long ago, a boy named Wilson Bentley lived on a farm in Vermont. He loved the snow!', do() { rate = 1.3; }, hold: 3, see: null },
      { say: 'When he was fifteen, his mother gave him a microscope. Now he could see snowflakes up close!', do() { start(); rate = 0.65; }, hold: 3 },
      { say: 'But snowflakes melt so fast! So he joined a camera to his microscope, out in the cold.', do() { melt(); }, hold: 3.5 },
      { say: 'In 1885, he took his first photograph of a snowflake. Click!', do() { rate = 1.3; start(); snap(); }, hold: 3 },
      { say: 'He took more than five thousand pictures. And he never found two alike!', do() { start(); }, hold: 4 },
      { say: 'When the cloud is not so cold, the ice grows long and thin, like a tiny needle.', do() { colder(1); start(); }, hold: 4 },
      { say: 'So when it snows, catch a flake on your dark sleeve. Look quickly! Is it a star?', do() { colder(2); start(); }, hold: 5 },
    ],
    actions: [
      { id: 'grow', label: 'New snowflake', icon: '<path d="M20 4v32M6 12l28 16M34 12L6 28M15 6l5 5 5-5M15 34l5-5 5 5M6 18l7-2-2-7M34 22l-7 2 2 7M34 18l-7-2 2-7M6 22l7 2-2 7" stroke="#3f8be0" stroke-width="2.800"/>', run: start },
      { id: 'cold', label: 'Change the cold', icon: '<path d="M16 23V8a4 4 0 0 1 8 0v15a8 8 0 1 1-8 0z" fill="#ffffff"/><circle cx="20" cy="29" r="4.500" fill="#e23b36" stroke="none"/><path d="M20 28V17" stroke="#e23b36" stroke-width="3.500"/><path d="M29 9h5M29 15h4M29 21h5" stroke-width="2.500"/>', run: () => colder() },
      { id: 'damp', get label() { return damp ? 'Dry air' : 'Damp air'; }, icon: '<path d="M15 6c6 8 9 12 9 17a9 9 0 0 1-18 0c0-5 3-9 9-17z" fill="#7cc4f4"/><path d="M30 6c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9z" fill="#cfeaff" stroke-width="2.500"/>', run: () => wetter() },
      { id: 'again', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { reset(); sound.whoosh(0.6); } },
    ],
    get state() { return { temp, damp, growing, rad: grid.rad, len: now?.len, made, last, steps }; },
    tap(ray) { if (ray.intersectObject(warmHit)[0]) colder(); else if (ray.intersectObject(clicker)[0]) snap(); else if (ray.intersectObject(windowHit)[0]) { if (growing) wetter(); else start(); } },
    leave: reset,
    update(dt, t, active) {
      talk.tick(dt); const ease = (k) => 1 - Math.exp(-k * dt);
      level += (LEVEL[temp] - level) * ease(3); red.scale.y = level - 0.01; cold += (temp / 2 - cold) * ease(2); back.material.uniforms.t.value = t; back.material.uniforms.cold.value = cold; mistK += ((damp ? 1 : 0.3) - mistK) * ease(2);
      if (growing) {
        const k = kindNow(); age += dt; if (!kinds.includes(k) && age > 1) kinds.push(k);
        const slim = grid.rad < 13;
        if (temp === 1 && (slim || now.len > 0.15)) { now.len += dt * (damp ? 0.17 : 0.105) * rate; now.wide += dt * (damp ? 0.001 : 0.008) * rate; if (now.len > (damp ? 1.5 : 0.95)) finish(); }
        else if (temp === 1) { thick += dt * 0.25; if (thick > 1) finish(); }
        else {
          const p = ruleNow(), end = (now.len > 0.15 ? 0.5 : p.end) * FULL; goal = Math.min(end, Math.max(goal, grid.rad) + dt * 12.5 * rate * (grid.R / 108)); const most = Math.min(16, Math.ceil(dt * 780 * rate));
          if (now.len > 0.15 && grid.rad === 0) grid.clear(p.rho);
          for (let i = 0; i < most && grid.rad < goal; i++) { steps++; grid.step(p, p.rho + p.wob * (0.6 * Math.sin(grid.rad * 0.13 + seedA) + 0.4 * Math.sin(grid.rad * 0.31 + seedB))); }
          if ((dirty += dt) > 0.05) paint(); if (grid.rad >= Math.floor(end) || age > 24) finish();
        }
        if (now && (chime += dt) > 0.9) { chime = 0; sound.clink(1.5 + 0.8 * Math.min(1, grid.rad / FULL + now.len)); }
      }
      if (melting) { meltT += dt / 3; if (meltT >= 1) { melting.g.visible = false; melting = null; } }
      for (const f of pool) {
        if (!f.g.visible) continue; shape(f); f.faces[0].material.uniforms.fade.value = f === melting ? 1 - meltT : 1;
        if (f.slot < 0 || f.fly < 0) { if (f.slot >= 0) { f.fly = Math.min(0, f.fly + dt); f.from.copy(f.g.position); } f.turn += dt * 0.12; f.tilt += ((f.len > 0.02 ? 1.12 : 0.16 * Math.sin(t * 0.7)) - f.tilt) * ease(2.5); f.g.position.set(0, LY, -0.12); f.g.rotation.set(0, f.tilt, f.len > 0.02 ? 0.35 : f.turn, 'ZYX'); if (f.len > 0.02) f.g.rotation.z = 0.35 + 0.06 * Math.sin(t * 0.8); f.g.scale.setScalar(f.len > 0.02 ? ICE * 1.25 : ICE); if (f === melting) { f.g.scale.multiplyScalar(1 - 0.6 * meltT); f.g.position.y -= 0.25 * meltT * meltT; } }
        else { f.fly = Math.min(1, f.fly + dt * 1.1); const u = f.fly * f.fly * (3 - 2 * f.fly), s = SLOT(f.slot), cap = f.kind === 'capped'; if (cap) s.y += 0.09, s.z += 0.11; f.g.position.lerpVectors(f.from, s, u); f.g.position.z += Math.sin(u * Math.PI) * 0.35; const long = f.len > 0.02, want = long ? 0.23 : 0.222; f.g.scale.setScalar(THREE.MathUtils.lerp(f.g.scale.x, want, ease(5))); f.tilt += ((cap ? 0.95 : long ? 1.3 : 0) - f.tilt) * ease(5); f.g.rotation.set(LEAN * u, long ? f.tilt : 0, long ? 0.3 : f.turn, 'XZY'); }
      }
      const resting = !!melting || pool.some((f) => f.fly < 0.6 && f.slot >= 0); speck.visible = (!now && !resting) || (now && grid.rad < 7 && now.len < 0.1); speck.position.set(0.012 * Math.sin(t * 0.9), 0.015 * Math.sin(t * 0.7), now ? -0.11 : -0.05); speck.rotation.y = t * 0.6; speck.scale.setScalar(now ? 0.7 : 1.4);
      const hold = now ? 0.04 + (now.len > 0.1 ? 0.12 : (grid.rad / grid.R) * ICE * 0.8) : 0.05; dots.forEach((d, i) => { const on = i / MIST < mistK; d.r -= dt * d.v * (growing ? 1.6 : 0.15); d.a += dt * 0.05 * Math.sin(i); if (d.r < hold) { d.r = growing ? LR * (0.9 + 0.07 * Math.random()) : hold; d.a = Math.random() * TAU; } const s = on ? 1 : 0; mist.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(Math.cos(d.a) * d.r, Math.sin(d.a) * d.r + 0.008 * Math.sin(t + i), d.z)); }); mist.instanceMatrix.needsUpdate = true;
      clickT += dt; const pull = 0.33 - 0.07 * Math.max(0, 1 - Math.abs(clickT - 0.4) * 2.5) * (clickT < 1 ? 1 : 0); rear.position.x = pull; folds.forEach((m, i) => { m.position.x = -0.08 + ((pull + 0.03) * (i + 0.5)) / 9; }); flashMat.opacity = clickT < 0.5 ? 0.75 * (1 - clickT * 2) : 0; flash.visible = flashMat.opacity > 0;
      if (!active) return;
      if (fresh) { wait += dt; if (wait > 0.5) { hint = 0; talk.remark(last, SAYS[last]); } return; }
      if (growing) { if (temp === 1 && now.len <= 0.15 && grid.rad >= 13) talk.remark('thick', 'Not so cold now. The flake gets thicker, not wider.'); else if (age > 1 && age < 5) talk.remark('go', 'Look, it is growing! Water freezes onto the ice.'); return; }
      if (made && hint === 1) talk.remark('t' + temp, ['The cloud is just a little cold. Grow one!', 'Now it is colder. What will grow here?', 'Brrr! Now it is very cold. Grow one!'][temp]); else if (made && hint === 2) talk.remark('w' + damp, damp ? 'More water in the air! Will the next one look different?' : 'Dry air, with only a little water. Grow one!');
    },
  };
}
