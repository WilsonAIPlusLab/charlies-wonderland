import * as THREE from 'three';
import { bakeAll, box, bumps, glass, matte, mesh, metal, narrator, rock, table, touchBox, wood } from './things.js';

// A rainbow is not a thing in a place: it is a circle around the point exactly opposite the sun, about 42 degrees wide, as seen by one
// pair of eyes. So the sky behind the garden is painted, dot by dot, from the angle between that point and where the child looks.
// High sun: the whole circle is under the ground. No rain, or the sun in front: no bow. The second, fainter bow (51 degrees, colors reversed) comes for free.
const TOP = 0.6, TAU = Math.PI * 2, S = THREE.MathUtils.smoothstep, RAD = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z);
const TURN = -0.5, EYE = V(0, 0.66, 0), FAR = 1.12, PW = 2.75, PH = 1.8, HOOP = 1.5, HIGH = [62, 31, 11];
const HUES = ['#ff2a1f', '#ff8a12', '#ffe21c', '#35c840', '#2a7bff', '#8a3df0'];

// light through round water and through a glass prism, in a flat cut: Snell's law, with the spread between the colors drawn wider than it is
const bend = (d, n, k) => { const c = -n.dot(d), r2 = 1 - k * k * (1 - c * c); return d.clone().multiplyScalar(k).addScaledVector(n, k * c - Math.sqrt(Math.max(0, r2))).normalize(); };
const P2 = (x, y) => new THREE.Vector2(x, y);
function dropPath(n, R) {
  const b = 0.86, p1 = P2(-Math.sqrt(1 - b * b) * R, b * R), d1 = bend(P2(1, 0), p1.clone().normalize(), 1 / n);
  const across = (p, d) => p.clone().addScaledVector(d, -2 * p.dot(d)), p2 = across(p1, d1), n2 = p2.clone().normalize(), d2 = d1.clone().addScaledVector(n2, -2 * d1.dot(n2)), p3 = across(p2, d2);
  return [p1, p2, p3, p3.clone().addScaledVector(bend(d2, p3.clone().normalize().negate(), n), 0.66)];
}
const TRI = [P2(0, 0.52), P2(-0.55, -0.42), P2(0.55, -0.42)];
function prismPath(n) {
  const face = (a, b) => { const e = b.clone().sub(a).normalize(); return P2(-e.y, e.x); }, left = face(TRI[0], TRI[1]).negate(), right = face(TRI[2], TRI[0]).negate();
  const out = (v) => (v.dot(P2(0, 0.1).sub(TRI[0])) > 0 ? v.negate() : v), nl = out(left), nr = out(right), p1 = TRI[0].clone().lerp(TRI[1], 0.52), d0 = P2(1, 0.42).normalize(), d1 = bend(d0, nl, 1 / n);
  const p2 = p1.clone().addScaledVector(d1, TRI[0].clone().sub(p1).dot(nr) / d1.dot(nr)), d2 = bend(d1, nr.clone().negate(), n);
  return [p1.clone().addScaledVector(d0, -0.75), p1, p2, p2.clone().addScaledVector(d2, 0.72)];
}

export function createRainbow({ sound, say, small }) {
  const root = new THREE.Group(), talk = narrator(say), G = new THREE.Group(); root.add(table(3.9, 3.2, TOP, 0)); G.position.set(-0.3, TOP, -0.05); G.rotation.y = TURN; root.add(G);

  /* the painted sky, in a frame */
  const uni = { eye: { value: V(EYE.x, EYE.y, FAR) }, anti: { value: V(0, 0, -1) }, bow: { value: 0 }, second: { value: 0 }, wet: { value: 0 }, low: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH).translate(0, PH / 2, 0), new THREE.ShaderMaterial({ uniforms: uni,
    vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 p; uniform vec3 eye, anti; uniform float bow, second, wet, low;
      float h1(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
      float n2(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 q) { return n2(q) * 0.55 + n2(q * 2.1 + 3.0) * 0.28 + n2(q * 4.3 + 7.0) * 0.17; }
      vec3 hue(float k) { // 0 violet, inside; 1 red, outside
        vec3 c = vec3(0.30, 0.05, 0.75);
        c = mix(c, vec3(0.05, 0.22, 0.95), smoothstep(0.08, 0.28, k)); c = mix(c, vec3(0.03, 0.72, 0.16), smoothstep(0.30, 0.46, k));
        c = mix(c, vec3(1.0, 0.86, 0.04), smoothstep(0.50, 0.62, k)); c = mix(c, vec3(1.0, 0.36, 0.01), smoothstep(0.66, 0.78, k)); c = mix(c, vec3(0.95, 0.03, 0.02), smoothstep(0.80, 0.92, k)); return c; }
      float band(float k) { return smoothstep(0.0, 0.16, k) * (1.0 - smoothstep(0.88, 1.0, k)); }
      void main() {
        vec3 d = normalize(p - eye); float up = d.y, deg = degrees(acos(clamp(dot(d, anti), -1.0, 1.0)));
        float cl = fbm(p.xy * vec2(2.2, 4.0) + 4.0), y = clamp(up * 1.5, 0.0, 1.0);
        vec3 dry = mix(mix(vec3(0.62, 0.83, 0.96), vec3(0.98, 0.80, 0.58), low * 0.55), vec3(0.12, 0.40, 0.86), sqrt(y)); dry = mix(dry, vec3(1.0), smoothstep(0.52, 0.75, cl) * 0.85);
        vec3 gray = mix(vec3(0.42, 0.50, 0.58), vec3(0.16, 0.21, 0.30), sqrt(y)) * (0.8 + 0.45 * cl);
        vec3 c = mix(dry, gray, wet * 0.92);
        float hill = 0.015 + 0.045 * sin(p.x * 2.3 + 1.0) + 0.02 * sin(p.x * 5.1), hill2 = -0.06 + 0.05 * sin(p.x * 3.1 + 4.0), g = p.y - eye.y, land = 0.0;
        vec3 far = mix(vec3(0.20, 0.42, 0.34), vec3(0.16, 0.36, 0.14), n2(p.xy * 26.0)), near = mix(vec3(0.17, 0.42, 0.08), vec3(0.30, 0.55, 0.12), fbm(p.xy * vec2(9.0, 22.0)));
        if (g < hill) { c = far; land = 1.0; } if (g < hill2) { c = near * (0.85 + 0.5 * smoothstep(-0.6, 0.0, g)); land = 1.0; } if (land > 0.5) c *= 1.0 - 0.28 * wet;
        float show = bow * mix(1.0, 0.3, land);
        c *= 1.0 + show * (0.22 * (1.0 - smoothstep(34.0, 38.0, deg)) - 0.16 * smoothstep(42.5, 43.5, deg) * (1.0 - smoothstep(49.0, 51.0, deg)));
        float k1 = (deg - 36.6) / 5.8, k2 = (55.6 - deg) / 6.0;
        float a1 = band(k1) * show * 0.88, a2 = band(k2) * show * second * 0.42;
        c = mix(c, hue(k1) * 0.92 + 0.06, a1); c = mix(c, hue(k2) * 0.92 + 0.06, a2);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); sky.position.set(0, 0.03, -FAR); G.add(sky);
  const oak = wood('#c08a52', 0.55); for (const [w, h, x, y] of [[PW + 0.16, 0.08, 0, PH + 0.05], [PW + 0.16, 0.08, 0, 0.0], [0.08, PH, -PW / 2 - 0.04, PH / 2 + 0.03], [0.08, PH, PW / 2 + 0.04, PH / 2 + 0.03]]) G.add(box(w, h, 0.1, oak, x, y + 0.01, -FAR, 0.02));
  G.add(box(PW + 0.1, PH + 0.06, 0.03, matte('#8a6540', 0.8), 0, PH / 2 + 0.03, -FAR - 0.04, 0.01));

  /* the garden: a round lawn with a path, flowers, a fence and puddles */
  const disc = new THREE.CylinderGeometry(1.22, 1.22, 0.1, 80, 1).translate(0, 0.05, 0); G.add(mesh(disc, matte('#6b4a30', 1, 'soil')));
  const lawn = new THREE.CircleGeometry(1.215, 80, 0, TAU).rotateX(-Math.PI / 2); G.add(mesh(lawn, matte('#5f9e35', 0.95, 'leaf'), 0, 0.102, 0));
  const GRASS = small ? 700 : 1300, blades = new THREE.InstancedMesh(new THREE.ConeGeometry(0.0075, 0.075, 3).translate(0, 0.035, 0), matte('#ffffff', 0.8, 'leaf'), GRASS), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), eu = new THREE.Euler(), sc = V(1, 1, 1), at = V(0, 0, 0), col = new THREE.Color(); let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < GRASS; i++) { let x, z; do { const r = 1.19 * Math.sqrt(rnd()), a = rnd() * TAU; x = r * Math.cos(a); z = r * Math.sin(a); } while (Math.abs(x + 0.1 * Math.sin(z * 4)) < 0.17 && z > -0.1); const s = 0.6 + rnd() * 0.8; blades.setMatrixAt(i, m4.compose(at.set(x, 0.1, z), q4.setFromEuler(eu.set((rnd() - 0.5) * 0.7, rnd() * 6, (rnd() - 0.5) * 0.7)), sc.set(1, s, 1))); blades.setColorAt(i, col.setHSL(0.255 + rnd() * 0.05, 0.55, 0.27 + rnd() * 0.16)); }
  blades.castShadow = blades.receiveShadow = true; G.add(blades);
  const still = new THREE.Group(), slate = matte('#a9a39a', 0.9, 'stone'); for (let i = 0; i < 6; i++) { const z = 0.02 + i * 0.215, m = mesh(new THREE.CylinderGeometry(0.1, 0.105, 0.03, 11), slate, -0.1 * Math.sin(z * 4), 0.112, z); m.scale.set(1.25 + 0.2 * Math.sin(i * 3), 1, 0.85); m.rotation.y = i * 1.3; still.add(m); }
  const white = matte('#fbfaf5', 0.55); for (let i = 0; i < 13; i++) { const x = -0.96 + i * 0.16; if (Math.abs(x) > 1.05) continue; const p = box(0.05, 0.3, 0.018, white, x, 0.25, -0.74, 0.008); still.add(p, mesh(new THREE.ConeGeometry(0.035, 0.05, 4).rotateY(Math.PI / 4), white, x, 0.42, -0.74)); } still.add(box(1.98, 0.035, 0.016, white, 0, 0.2, -0.725, 0.006), box(1.98, 0.035, 0.016, white, 0, 0.33, -0.725, 0.006));
  const stem = matte('#4c8b32', 0.8, 'leaf'), core = matte('#f5b91e', 0.8, 'soil'), petal = ['#ff5f8a', '#ffd23c', '#ffffff', '#a56be8', '#ff7b3a'].map((c) => matte(c, 0.7, 'leaf'));
  [[-0.86, -0.42], [-0.62, -0.58], [-0.98, 0.05], [0.5, -0.6], [0.74, -0.46], [0.95, -0.16], [0.9, 0.32], [0.62, 0.7], [-0.78, 0.52], [-0.5, 0.86], [0.36, 0.95], [1.04, 0.1]].forEach(([x, z], i) => {
    const h = 0.17 + 0.09 * ((i * 7) % 5) / 5, f = new THREE.Group(); f.add(mesh(new THREE.CylinderGeometry(0.006, 0.008, h, 6), stem, 0, h / 2, 0)); const head = new THREE.Group(); head.position.y = h; head.rotation.x = 0.6; head.rotation.y = 0.5;
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, l = mesh(new THREE.SphereGeometry(0.026, 10, 6), petal[i % 5], Math.cos(a) * 0.036, 0, Math.sin(a) * 0.036); l.scale.set(1.1, 0.25, 0.6); l.rotation.y = -a; head.add(l); } head.add(mesh(new THREE.SphereGeometry(0.02, 12, 8), core, 0, 0.006, 0)); f.add(head);
    for (const s of [1, -1]) { const l = mesh(new THREE.SphereGeometry(0.035, 10, 6), stem, s * 0.03, h * 0.35, 0); l.scale.set(1, 0.18, 0.4); l.rotation.z = s * 0.6; f.add(l); } f.position.set(x, 0.1, z); f.rotation.y = i; still.add(f);
  });
  G.add(bakeAll(still));
  const leafy = matte('#3f7d2c', 0.9, 'leaf'), puff = (x, y, z, r) => { const g = new THREE.SphereGeometry(r, 36, 24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.2 * bumps(p.getX(i) * 16 + x * 9, p.getY(i) * 16, p.getZ(i) * 16, 2); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return mesh(g, leafy, x, y, z); };
  const bush = new THREE.Group(); bush.add(puff(-1.0, 0.24, -0.4, 0.15), puff(-0.88, 0.2, -0.24, 0.11), puff(1.0, 0.24, -0.38, 0.14)); G.add(bakeAll(bush)); const r1 = rock(0.07, '#8f8a83', 4); r1.position.set(0.72, 0.13, 0.1); G.add(r1);
  const wetMat = new THREE.MeshPhysicalMaterial({ color: '#8fb4cc', roughness: 0.03, clearcoat: 1, envMapIntensity: 1.8, transparent: true, opacity: 0 }), pools = [[0.45, 0.35, 0.2], [-0.45, 0.2, 0.15], [0.3, -0.35, 0.13]].map(([x, z, r]) => { const m = mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), wetMat, x, 0.118, z); m.scale.set(1.3, 1, 0.8); m.castShadow = false; G.add(m); return m; });

  /* the child, in a yellow raincoat */
  const kid = new THREE.Group(), coat = matte('#ffc91f', 0.42), boot = matte('#e23b36', 0.35), skin = matte('#c98d63', 0.7, 'skin'), hair = matte('#3a2318', 0.9, 'fur'), dark = matte('#1d1512', 0.2), body = new THREE.Group(), lathe = (pts, mat) => mesh(new THREE.LatheGeometry(pts.map(([a, b]) => P2(a, b)), 32), mat), arms = [];
  const ball = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = mesh(new THREE.SphereGeometry(r, 24, 16), mat, x, y, z); m.scale.set(sx, sy, sz); return m; };
  body.add(lathe([[0.13, 0.13], [0.135, 0.15], [0.115, 0.25], [0.09, 0.38], [0.07, 0.43], [0.03, 0.46], [0.001, 0.46]], coat)); for (const s of [1, -1]) body.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.14, 16), matte('#3f5f97', 0.9, 'cloth'), s * 0.052, 0.13, 0), mesh(new THREE.CylinderGeometry(0.046, 0.043, 0.1, 18), boot, s * 0.052, 0.06, 0), ball(0.045, boot, s * 0.052, 0.025, 0.025, 1, 0.65, 1.45));
  body.add(ball(0.105, skin, 0, 0.56, 0, 0.95, 1.02, 0.95), ball(0.112, hair, 0, 0.585, -0.022, 1.0, 1.0, 0.95), ball(0.045, hair, 0.12, 0.55, -0.045, 1, 1.5, 1), ball(0.045, hair, -0.12, 0.55, -0.045, 1, 1.5, 1), ball(0.016, boot, 0.112, 0.605, -0.04), ball(0.016, boot, -0.112, 0.605, -0.04), ball(0.06, coat, 0, 0.45, -0.075, 1.5, 0.6, 0.9)); // the hood lies on the back
  for (const s of [1, -1]) body.add(ball(0.0135, dark, s * 0.036, 0.565, 0.096, 1, 1.25, 0.6), ball(0.017, matte('#e78d76', 0.8), s * 0.062, 0.53, 0.078, 1, 0.7, 0.5)); body.add(ball(0.012, skin, 0, 0.545, 0.103), mesh(new THREE.TorusGeometry(0.026, 0.0045, 6, 16, Math.PI).rotateZ(Math.PI), matte('#a4443a', 0.6), 0, 0.53, 0.094));
  const solid = bakeAll(body); kid.add(solid); for (const s of [1, -1]) { const a = new THREE.Group(); a.add(mesh(new THREE.CapsuleGeometry(0.032, 0.13, 6, 14), coat, 0, -0.08, 0), ball(0.03, skin, 0, -0.175, 0)); a.position.set(s * 0.09, 0.4, 0); kid.add(a); arms.push(a); }
  kid.position.set(0, 0.1, 0.02); kid.rotation.y = Math.PI; G.add(kid);

  /* the sun on its hoop: its place on the table is its real direction from the child's eyes */
  const brass = metal('#d9b25a', 0.28), hoop = mesh(new THREE.TorusGeometry(HOOP, 0.012, 10, 70, 78 * RAD), brass); hoop.rotation.y = -Math.PI / 2; hoop.position.copy(EYE); G.add(hoop); G.add(mesh(new THREE.CylinderGeometry(0.016, 0.02, EYE.y, 14), brass, 0, EYE.y / 2, HOOP), mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.035, 28), brass, 0, 0.018, HOOP));
  const sun = new THREE.Group(), fire = new THREE.MeshStandardMaterial({ color: '#ffc21a', emissive: '#ff9d00', emissiveIntensity: 0.75, roughness: 0.6 }); const rays = new THREE.Group(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, m = mesh(new THREE.ConeGeometry(0.028, 0.085, 12), fire, Math.sin(a) * 0.205, Math.cos(a) * 0.205, 0); m.rotation.z = -a; rays.add(m); } const spikes = bakeAll(rays); sun.add(mesh(new THREE.SphereGeometry(0.14, 36, 24), fire), spikes); G.add(sun);

  /* the cloud and its rain */
  const fluff = new THREE.MeshStandardMaterial({ color: '#f4f7fb', roughness: 1, emissive: '#8fa3b8', emissiveIntensity: 0.12 }), lump = new THREE.Group(); { let k = 77; const r01 = () => (k = (k * 16807) % 2147483647) / 2147483647; const main = [[-0.74, -0.02, 0, 0.14], [-0.52, 0.05, 0.02, 0.2], [-0.24, 0.12, -0.03, 0.25], [0.1, 0.15, 0, 0.27], [0.4, 0.09, 0, 0.23], [0.67, 0.0, 0.02, 0.16]];
    for (const [x, y, z, r] of main) { lump.add(ball(r, fluff, x, y, z, 1.05, 0.9, 1)); for (let i = 0; i < 9; i++) { const a = r01() * TAU, u = r01() * 1.3 - 0.35, c = Math.sqrt(Math.max(0, 1 - u * u)), q = r * (0.34 + r01() * 0.22); lump.add(ball(q, fluff, x + Math.cos(a) * c * r * 0.86, Math.max(-0.1, y + u * r * 0.74), z + Math.sin(a) * c * r * 0.8)); } } }
  const cloud = bakeAll(lump); cloud.position.set(0, 2.0, -0.62); G.add(cloud);
  const DROPS = 190, rain = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.0045, 0.05, 3, 6), new THREE.MeshPhysicalMaterial({ color: '#cfe9fb', roughness: 0.05, transparent: true, opacity: 0.75, envMapIntensity: 2 }), DROPS), wetDrops = Array.from({ length: DROPS }, () => ({ x: (rnd() - 0.5) * 2, z: -0.95 + rnd() * 0.75, y: rnd() * 1.8 + 0.1, v: 2.2 + rnd() * 0.7 })); rain.frustumCulled = false; G.add(rain);

  /* one drop, cut open: the board that comes to the front */
  const board = new THREE.Group(), night = matte('#17234f', 0.85); board.position.set(0.05, 1.62, 1.35); board.rotation.x = -0.1; board.visible = false; root.add(board);
  board.add(box(2.7, 1.86, 0.06, wood('#c08a52', 0.55), 0, 0, -0.03, 0.03), box(2.56, 1.72, 0.06, night, 0, 0, -0.012, 0.02));
  const R = 0.52, drop = new THREE.Group(), lens = mesh(new THREE.SphereGeometry(R, 64, 40), glass('#8fd0ff', 0.3)), edge = mesh(new THREE.TorusGeometry(R, 0.009, 10, 90), new THREE.MeshBasicMaterial({ color: '#bfe6ff' })); lens.scale.z = 0.09; lens.castShadow = edge.castShadow = false; const shineMark = mesh(new THREE.TorusGeometry(R * 0.8, 0.02, 8, 24, 0.7), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5 }), 0, 0, 0.05); shineMark.rotation.z = 0.35; shineMark.castShadow = false; drop.add(lens, edge, shineMark); drop.position.set(0.3, 0.2, 0.09); board.add(drop);
  const prism = new THREE.Group(), tri = new THREE.Shape(TRI), wedge = mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.05, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008 }), glass('#dff1ff', 0.3), 0, 0, -0.02), rimLine = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...TRI, TRI[0]].flatMap((p, i, a) => (i < 3 ? [0, 0.02, 0.5, 0.98].map((k) => { const t = p.clone().lerp(a[i + 1], k); return V(t.x, t.y, 0.03); }) : [])), true, 'catmullrom', 0), 120, 0.008, 8, true), new THREE.MeshBasicMaterial({ color: '#d8efff' })); wedge.castShadow = rimLine.castShadow = false; prism.add(wedge, rimLine); prism.position.set(0.05, 0.06, 0.06); board.add(prism);
  const lamp = mesh(new THREE.SphereGeometry(0.13, 28, 20), fire, -1.02, 0.12 + 0.86 * R, 0.05); lamp.scale.z = 0.4; board.add(lamp);
  const beams = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), 19); beams.frustumCulled = false; board.add(beams);
  const NS = [1.31, 1.322, 1.334, 1.346, 1.358, 1.37], NG = [1.5, 1.518, 1.536, 1.554, 1.572, 1.59];
  const segs = (paths, from) => { const list = [[from, paths[0][0], 0, '#ffffff', 0.026]]; for (let s = 1; s < paths[0].length; s++) paths.forEach((p, i) => list.push([p[s - 1], p[s], s, HUES[i], s === paths[0].length - 1 ? 0.02 : 0.013])); return list; };
  const dropSegs = segs(NS.map((n) => dropPath(n, R)), P2(-1.22, 0.86 * R)), glassSegs = segs(NG.map((n) => prismPath(n).slice(1)), prismPath(1.5)[0]);

  /* */
  let stage = 0, high = HIGH[0], raining = false, wet = 0, away = false, facing = 1, looking = false, zoom = 0, glassy = false, light = 0, reach = 9, bow = 0, second = 0, seen = 0, looked = false, lookT = 0, patter = 0, told = 0, quiet = false;
  const moveSun = () => { quiet = false; stage = (stage + 1) % 3; sound.whoosh(0.6); talk.hurry(); talk.reset(); }, rainy = () => { quiet = false; raining = !raining; sound.plop(0.8); talk.hurry(); talk.reset(); }, turn = () => { quiet = false; away = !away; sound.pop(1.1); talk.hurry(); talk.reset(); };
  const look = (on = !looking) => { looking = on; if (on) { light = 0; reach = 9; glassy = false; lookT = 0; looked = true; } sound.pop(on ? 1.4 : 0.9); talk.hurry(); talk.reset(); };
  const settled = () => Math.abs(high - HIGH[stage]) < 1.5, G2 = (x, y, z) => V(x, y, z).applyAxisAngle(V(0, 1, 0), TURN).add(G.position), tag = V(0, 0, 0);
  const hits = [[touchBox(0.5, 0.5, 0.5, 0, 0, 0), moveSun], [touchBox(1.9, 0.55, 0.5, 0, 2.05, -0.62), rainy], [touchBox(0.42, 0.75, 0.42, 0, 0.45, 0.02), turn]]; hits.forEach(([m]) => G.add(m)); const boardHit = touchBox(2.6, 1.8, 0.2, 0, 0, 0); board.add(boardHit);
  const reset = () => { stage = 0; raining = away = looking = quiet = false; seen = 0; looked = false; talk.reset(); };
  return {
    root, name: 'Rainbow', color: '#a9c4e6', hello: 'Can you make a rainbow? First, press Rain!',
    ask: ['Where is the sun when you see a rainbow?', 'Which color is on the outside?', 'Why does the rainbow go away when the rain stops?', 'What do you think happens if the sun goes higher?'],
    home: 'On a sunny morning or late afternoon, stand with your back to the sun and spray a fine mist from a garden hose. Look for the rainbow around the shadow of your own head.',
    science: 'Sunlight is a mix of all colors. When it enters a raindrop it bends, bounces off the back, and bends again on the way out. Each color bends by a slightly different amount, so red leaves the drop at about 42 degrees from the direction opposite the sun and violet at about 40 degrees. That is why a rainbow is part of a circle around the point opposite the sun, and why each person sees their own. If the sun is higher than about 42 degrees, the whole circle is below the horizon on flat ground. The sky here is worked out from those angles, with the bands drawn wider than real ones. Light that bounces twice makes a fainter second bow at about 51 degrees, with its colors reversed. Isaac Newton showed with glass prisms, beginning in the 1660s, that the colors are already in white light.',
    show: () => [G2(0, 2.05, -0.4)],
    names: [['Sun', () => (looking || zoom > 0.1 ? null : tag.copy(sun.position).applyAxisAngle(V(0, 1, 0), TURN).add(G.position).add(V(0, -0.34, 0.1)))], ['Rain cloud', () => (looking || zoom > 0.1 ? null : G2(0.62, 2.28, -0.5))], ['White light', () => (zoom > 0.9 && !glassy ? V(-0.6, 2.42, 1.42) : null)], ['One raindrop', () => (zoom > 0.9 && !glassy ? V(0.98, 1.2, 1.42) : null)], ['Colors', () => (zoom > 0.9 && !glassy && light > 3.4 ? V(-0.42, 1.14, 1.42) : null)], ['Glass prism', () => (zoom > 0.9 && glassy ? V(0.1, 1.0, 1.42) : null)]],
    next: () => (looking ? (lookT > 9 ? 'look' : null) : !settled() || Math.abs(wet - raining) > 0.4 ? null : !raining ? 'rain' : away ? 'turn' : stage < 2 ? 'sun' : seen < 5 ? null : !looked ? 'look' : 'turn'),
    view: { at: [0.02, 1.62, 0], w: 3.7, h: 2.35, pitch: 0.2 },
    facts: ['A rainbow needs two things: rain and sunshine!', 'Put the sun behind you, and look at the rain. That is where the rainbow is!', 'Sunlight looks white, but all the colors are hiding inside it. Raindrops let them out.', 'When the sun is high, there is no rainbow. The sun has to be low.', 'You can never touch a rainbow. When you move, it moves too!', 'Sometimes there is a second rainbow. Its colors go the other way around!'],
    story: [
      { say: 'Splish, splash! It is raining in the garden. But look, the sun is shining too!', do() { reset(); quiet = true; raining = true; look(false); stage = 1; }, hold: 3, see: null },
      { say: 'Now the sun sinks low, behind the child. Watch the sky!', do() { stage = 2; }, hold: 3 },
      { say: 'A rainbow! Red is on the outside, and violet is on the inside.', do() { sound.chime(); }, hold: 3, see: { at: [0.35, 1.6, 0], w: 2.9, h: 1.9, pitch: 0.16 } },
      { say: 'Where do the colors come from? Let us look inside one drop of rain.', do() { look(true); reach = 0; }, hold: 2.5, see: { at: [0.05, 1.66, 1.35], w: 2.8, h: 2.1, pitch: 0.12 } },
      { say: 'Sunlight looks white. It goes into the drop, and there it bends.', do() { reach = 2; }, hold: 3.5 },
      { say: 'It bounces off the back of the drop. Then it bends again, on its way out.', do() { reach = 9; }, hold: 4 },
      { say: 'Each color bends a little differently. So the white light opens up, like a fan of colors!', hold: 3 },
      { say: 'Long ago, a man named Isaac Newton tried it with glass. He showed that the colors were in the light all along!', do() { glassy = true; light = 0; sound.pop(1.5); }, hold: 5 },
      { say: 'Now turn around! The sun is in front, and the rainbow is gone. It is always across from the sun.', do() { look(false); away = true; }, hold: 4, see: null },
      { say: 'So when there is rain and sun, put the sun behind you. Then look up!', do() { away = quiet = false; }, hold: 6 },
    ],
    actions: [
      { id: 'rain', label: 'Rain', icon: '<path d="M10 22a7 7 0 0 1 1-14 9 9 0 0 1 17-1 7.500 7.500 0 0 1 2 15z" fill="#dfe8f2"/><path d="M13 27l-2 6M21 27l-2 6M29 27l-2 6" stroke="#2f8be0" stroke-width="3.500"/>', run() { if (looking) look(false); rainy(); } },
      { id: 'sun', label: 'Move the sun', icon: '<circle cx="15" cy="19" r="7" fill="#ffc21a"/><path d="M15 5v3M5 9l2 2M1 19h3M5 29l2-2M15 30v3" stroke-width="2.500"/><path d="M31 6v27M25 27l6 6 6-6" stroke-width="3.500"/>', run() { if (looking) look(false); moveSun(); } },
      { id: 'turn', label: 'Turn around', icon: '<circle cx="20" cy="10" r="5" fill="#3a2318"/><path d="M14 27c0-13 12-13 12 0z" fill="#ffc91f"/><path d="M8 26c-7 6 4 10 14 9l-4-4M22 35l-4 4" stroke-width="3"/>', run() { if (looking) look(false); turn(); } },
      { id: 'look', label: 'Look close', icon: '<circle cx="17" cy="17" r="12" fill="#cfeaff"/><path d="M26 26l10 10" stroke-width="5"/><path d="M17 9c4 5 6 7 6 11a6 6 0 0 1-12 0c0-4 2-6 6-11z" fill="#49b4ee" stroke-width="2"/>', run: () => look() },
    ],
    get state() { return { stage, high, raining, away, bow, second, looking }; },
    tap(ray) { if (looking) { if (ray.intersectObject(boardHit)[0]) look(false); return; } const h = ray.intersectObjects(hits.map((o) => o[0]))[0]; if (h) hits.find((o) => o[0] === h.object)[1](); },
    leave: reset,
    update(dt, t, active) {
      talk.tick(dt); const ease = (k) => 1 - Math.exp(-k * dt);
      high += Math.sign(HIGH[stage] - high) * Math.min(Math.abs(HIGH[stage] - high), 26 * dt); wet += ((raining ? 1 : 0) - wet) * ease(1.8); facing += ((away ? -1 : 1) - facing) * ease(5);
      const a = high * RAD; sun.position.set(0, EYE.y + Math.sin(a) * HOOP, Math.cos(a) * HOOP); spikes.rotation.z = t * 0.15; sun.rotation.y = -TURN; hits[0][0].position.copy(sun.position);
      uni.anti.value.set(0, -Math.sin(a), -Math.cos(a)); uni.wet.value = wet; uni.low.value = 1 - S(high, 10, 45);
      const see = S(wet, 0.45, 0.95) * S(facing, 0.3, 0.95); bow += (see - bow) * ease(2.2); uni.bow.value = bow; const shown = bow > 0.6 && high < 38; seen = shown && stage === 2 && settled() ? seen + dt : shown ? seen : 0;
      second += ((seen > 3.5 && !quiet ? 1 : 0) - second) * ease(0.9); uni.second.value = second;
      kid.rotation.y = Math.PI * (0.5 + 0.5 * facing); const cheer = shown ? 1 : 0; arms.forEach((g, i) => { const s = i ? -1 : 1, up = cheer * (i ? 1 : 0.0); g.rotation.z += (s * (0.22 + up * 2.35 + (up ? 0.08 * Math.sin(t * 5) : 0)) - g.rotation.z) * ease(5); }); kid.position.y = 0.1 + (cheer && seen < 3 ? Math.abs(Math.sin(t * 6)) * 0.035 : 0);
      fluff.color.set('#f4f7fb').lerp(col.set('#6f7a89'), wet * 0.85); wetMat.opacity += ((raining ? 0.85 : 0) - wetMat.opacity) * ease(raining ? 0.5 : 0.25); pools.forEach((m) => { m.visible = wetMat.opacity > 0.02; });
      rain.visible = wet > 0.04; if (rain.visible) { wetDrops.forEach((d, i) => { d.y -= d.v * dt; if (d.y < 0.12) d.y += 1.75; rain.setMatrixAt(i, m4.makeScale(1, i / DROPS < wet ? 1 : 0, 1).setPosition(d.x * 0.95, d.y, d.z)); }); rain.instanceMatrix.needsUpdate = true; }
      zoom += ((looking ? 1 : 0) - zoom) * ease(6); board.visible = zoom > 0.01; sun.visible = zoom < 0.3;
      if (board.visible) {
        board.scale.setScalar(Math.max(0.001, zoom)); lookT += dt; if (zoom > 0.85) light = Math.min(light + dt * 0.75, reach); drop.visible = !glassy; prism.visible = glassy; lamp.position.y = glassy ? -0.4 : 0.2 + 0.86 * R; lamp.position.x = glassy ? -1.08 : -1.05;
        const list = glassy ? glassSegs : dropSegs, base = glassy ? prism.position : drop.position;
        for (let i = 0; i < 19; i++) { const g = list[i]; if (!g) { beams.setMatrixAt(i, m4.makeScale(0, 0, 0)); continue; } const [p, q, s, c, w] = g, k = Math.min(1, Math.max(0, light - s)), dx = q.x - p.x, dy = q.y - p.y; beams.setMatrixAt(i, m4.compose(at.set(base.x + p.x, base.y + p.y, 0.15 + i * 0.0006), q4.setFromAxisAngle(sc.set(0, 0, 1), Math.atan2(dy, dx)), eyeScale.set(k ? Math.hypot(dx, dy) * k : 0, w, 0.004))); beams.setColorAt(i, col.set(c)); }
        beams.instanceMatrix.needsUpdate = true; beams.instanceColor.needsUpdate = true;
      }
      if (!active) return;
      if (wet > 0.5 && (patter += dt) > 0.17) { patter = 0; sound.patter(); }
      if (looking) { if (light > 3.6) talk.remark('fan', 'White light goes in, and all the colors come out!'); else if (lookT > 0.6) talk.remark('in', 'This is one raindrop, very big. Watch the light!'); return; }
      if (!settled() || Math.abs(wet - raining) > 0.25) return;
      if (away) { talk.remark('away', raining ? 'Now the sun is in front. No rainbow on this side!' : 'Hello, sun! There is no rainbow on this side.'); return; }
      if (!raining) { if (told++ > 0 && stage) talk.remark('dry', 'Sunshine, but no rain. A rainbow needs both!'); return; }
      if (stage === 0) talk.remark('high', 'Rain and sun! But the sun is too high. Move the sun!');
      else if (stage === 1) talk.remark('bit', 'Look, a little bit of rainbow! Make the sun go lower.');
      else if (shown) { if (talk.remark('bow', 'A rainbow! Red on the outside, violet on the inside!')) sound.chime(); else if (second > 0.6) talk.remark('two', 'Look up! A second rainbow! Its colors go the other way around.'); }
    },
  };
}
const eyeScale = V(1, 1, 1);
