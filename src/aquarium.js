import * as THREE from 'three';
import { fuse } from './lib/fuse.js';
import { mix, smoothstep } from './lib/sdf.js';
import { sea, seaCode, seaPaint, wet } from './sea.js';

// The aquarium: one huge round tank that can be looked into from every side, and everything in it that is not one of
// the zoo's own animals: sand, reef, kelp, schools of fish, a ray, bubbles and splashes.

const TAU = Math.PI * 2, RINGS = 12, DROPS = 320, AIR = 260;

export function createAquarium(scene, home, { small }) {
  const { x: X, z: Z, r: R } = home, { level: L, floor: F } = home.tank, group = new THREE.Group();
  group.position.set(X, 0, Z); scene.add(group);
  sea.uTank.value.set(X, Z, R, L);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const put = (geometry, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); group.add(m); return m; };
  const wave = (x, z) => 0.13 * Math.sin(x * 0.55 + 1) * Math.cos(z * 0.45) + 0.05 * Math.sin(x * 1.6 + z * 1.1);
  const bed = (x, z) => F + wave(x - X, z - Z); // height of the sand

  /* ---------- the building: stone foot, far wall, glass, rim ---------- */
  const ringOf = (points, material) => { const m = put(new THREE.LatheGeometry(points.map(([a, b]) => new THREE.Vector2(a, b)), 96), material); m.receiveShadow = true; return m; };
  const stone = new THREE.MeshStandardMaterial({ color: '#d9c6a4', roughness: 0.95 }), white = new THREE.MeshStandardMaterial({ color: '#f7f3e8', roughness: 0.6 });
  ringOf([[R + 0.95, 0], [R + 0.95, 0.28], [R + 0.55, 0.32], [R + 0.55, 0.62], [R + 0.08, 0.66], [R + 0.02, 0.3]], stone);
  ringOf([[R - 0.1, L + 0.32], [R - 0.1, L + 0.62], [R + 0.28, L + 0.66], [R + 0.34, L + 0.5], [R + 0.28, L + 0.32], [R - 0.1, L + 0.32]], white);
  // the wall across the water: deep blue below, bright above, with slow shafts of light
  const wall = put(new THREE.CylinderGeometry(R, R, L + 0.4 - F + 0.4, 96, 1, true).translate(0, (L + F) / 2, 0), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: sea,
    vertexShader: 'varying vec3 vSea; void main(){ vSea = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vSea, 1.); }',
    fragmentShader: `varying vec3 vSea; ${seaCode}
      void main(){
        float a = atan(vSea.z - uTank.y, vSea.x - uTank.x), h = clamp(vSea.y / uTank.w, 0., 1.);
        float shaft = pow(.5 + .5 * sin(a * 23. + h * 2.5 + sin(uSeaTime * .22 + a * 7.) * 1.6), 4.) * .5 + pow(.5 + .5 * sin(a * 41. + h * 4. - uSeaTime * .17), 6.) * .4;
        vec3 c = seaDeep(vSea.y) * (1. + shaft * smoothstep(.15, 1., h) * .55);
        gl_FragColor = vec4(vSea.y > uTank.w ? vec3(.55, .78, .84) * uSeaLight : c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  const glassy = (side, haze) => new THREE.ShaderMaterial({
    side, transparent: true, depthWrite: false, uniforms: { uSeaLight: sea.uSeaLight },
    vertexShader: 'varying vec3 n, e; varying float y; void main(){ vec4 w = modelMatrix * vec4(position, 1.); y = w.y; n = mat3(modelMatrix) * normal; e = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 n, e; varying float y; uniform float uSeaLight;
      void main(){ float k = 1. - abs(dot(normalize(n), normalize(e))), a = atan(n.z, n.x);
        float gleam = smoothstep(.985, 1., sin(a * 9. + y * .16)) * .10 + smoothstep(.99, 1., sin(a * 9. + y * .16 - .35)) * .07;
        gl_FragColor = vec4(vec3(.86, .96, 1.) * (.35 + .65 * uSeaLight), ${haze} + pow(k, 3.) * .42 + gleam);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const glass = put(new THREE.CylinderGeometry(R + 0.06, R + 0.06, L + 0.35 - 0.6, 96, 1, true).translate(0, (L + 0.95) / 2, 0), glassy(THREE.FrontSide, '.025')); glass.renderOrder = 4;

  /* ---------- the surface, seen from above and from below ---------- */
  const rings = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, 99, 0));
  const top = wet(new THREE.MeshStandardMaterial({ color: '#49bcd4', roughness: 0.14, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  {
    const before = top.onBeforeCompile;
    top.onBeforeCompile = (s, r) => {
      before(s, r); s.uniforms.uRing = { value: rings };
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vSea;', `varying vec3 vSea; uniform vec4 uRing[${RINGS}];`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 w = vSea.xz; float t = uSeaTime, crest = 0.;
          vec2 slope = vec2(cos(w.x * 1.9 + t * 1.1 + sin(w.y * 1.4 + t * .7)) + .5 * cos(w.x * 4.3 - t * 1.6 + w.y), cos(w.y * 2.2 - t * .9 + sin(w.x * 1.2 - t * .6)) + .5 * cos(w.y * 4.9 + t * 1.3 + w.x)) * .05;
          for (int i = 0; i < ${RINGS}; i++) {
            vec4 q = uRing[i]; if (q.z > 3.) continue;
            vec2 d = w - q.xy; float r = length(d), k = (r - .3 - q.z * 1.7) / .22, a = exp(-k * k) * q.w * (1. - q.z / 3.);
            slope += d / max(r, .05) * k * a * .4; crest += a;
          }
          float rip = seaRipple(w * .8);
          bool under = cameraPosition.y < uTank.w;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.85, .97, 1.), clamp(crest * .6 + rip * (under ? .55 : .12), 0., .9));
          diffuseColor.a = under ? .5 + rip * .3 : clamp(.3 + crest * .35, 0., .9);`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(-slope.x, 1., -slope.y, 0.)).xyz);')
        .replace(/gl_FragColor\.rgb = seaTint\([^\n]*/, 'gl_FragColor.rgb = mix(gl_FragColor.rgb, seaDeep(uTank.w) * 1.5, under ? 1. - exp(-.03 * length(vSea - cameraPosition)) : 0.);');
    };
    top.customProgramCacheKey = () => 'sea-surface';
  }
  const surface = put(new THREE.CircleGeometry(R - 0.02, 96).rotateX(-Math.PI / 2), top, 0, L, 0); surface.renderOrder = 2;

  /* ---------- the bottom ---------- */
  const sg = new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2);
  const disc = new THREE.PlaneGeometry(2, 2, 90, 90).rotateX(-Math.PI / 2), dp = disc.attributes.position;
  for (let i = 0; i < dp.count; i++) { // a square stretched into a disc
    const a = dp.getX(i), b = dp.getZ(i), x = a * Math.sqrt(1 - (b * b) / 2) * R, z = b * Math.sqrt(1 - (a * a) / 2) * R;
    dp.setXYZ(i, x, F + wave(x, z) + 0.025 * Math.sin(x * 7 + Math.sin(z * 2) * 1.5), z);
  }
  disc.computeVertexNormals(); sg.dispose();
  put(disc, seaPaint({ color: '#ecd9a8' })).receiveShadow = true;

  // the reef: rounded rocks round the edge, with coral growing on them
  const lump = (r, squash, rough) => {
    const g = new THREE.SphereGeometry(r, 26, 18), p = g.attributes.position, k = rnd() * 9;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, s = 1 + rough * (Math.sin(x * 3.1 + k) * Math.sin(y * 3.7 + k) + 0.5 * Math.sin(z * 6.3 + k) * Math.sin(x * 5.9)); p.setXYZ(i, x * s * r, y * s * r * squash, z * s * r); }
    g.computeVertexNormals(); return g;
  };
  const reef = new THREE.Group(), still = seaPaint({ vertexColors: true }), solids = [];
  const grow = (g, color, x, y, z, turn = 0) => { const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color })); m.position.set(x, y, z); m.rotation.y = turn; reef.add(m); return m; };
  const ROCK = ['#8b7f86', '#7c7480', '#978a86'], CORAL = ['#ff7d6b', '#ff9f43', '#e35fa5', '#a06be0', '#ffd05a'];
  const coral = (x, y, z, s) => {
    const color = CORAL[Math.floor(rnd() * 5)], kind = Math.floor(rnd() * 3);
    if (kind === 0) grow(lump(0.34 * s, 0.75, 0.1), color, x, y + 0.08 * s, z); // brain coral
    else if (kind === 1) for (let i = 0; i < 9; i++) { // staghorn
      const a = rnd() * TAU, tilt = rnd() * 0.75, h = (0.45 + rnd() * 0.45) * s, g = new THREE.CapsuleGeometry(0.05 * s, h, 3, 7).translate(0, h / 2, 0).rotateZ(tilt).rotateY(a); grow(g, color, x, y, z);
    } else for (let i = 0; i < 6; i++) { const a = rnd() * TAU, h = (0.25 + rnd() * 0.5) * s; grow(new THREE.CylinderGeometry(0.12 * s, 0.07 * s, h, 10).translate(0, h / 2, 0), color, x + Math.cos(a) * 0.17 * s, y, z + Math.sin(a) * 0.17 * s); } // tube sponges
  };
  for (const [a, out, s, h] of home.tank.reef) {
    const x = Math.cos(a) * (R - out), z = Math.sin(a) * (R - out);
    grow(lump(s, h, 0.13), ROCK[Math.floor(rnd() * 3)], x, F + s * h * 0.35, z);
    grow(lump(s * 0.6, h, 0.13), ROCK[Math.floor(rnd() * 3)], x + Math.cos(a + 1.7) * s * 0.95, F + s * h * 0.15, z + Math.sin(a + 1.7) * s * 0.95);
    solids.push({ x: X + x, y: F + s * h * 0.35, z: Z + z, r: s * 1.02 });
    for (let i = 0; i < 5; i++) { const b = rnd() * TAU, u = rnd() * 0.75, y = Math.sqrt(1 - u * u); coral(x + Math.cos(b) * u * s, F + s * h * (0.35 + y * 0.93), z + Math.sin(b) * u * s, 0.7 + rnd() * 0.5); }
  }
  // starfish and shells on the sand
  for (let i = 0; i < 14; i++) {
    const a = rnd() * TAU, d = R * (0.25 + rnd() * 0.6), x = Math.cos(a) * d, z = Math.sin(a) * d, star = new THREE.Shape();
    for (let k = 0; k < 10; k++) { const q = (k / 10) * TAU, r = k % 2 ? 0.07 : 0.19; star[k ? 'lineTo' : 'moveTo'](Math.cos(q) * r, Math.sin(q) * r); }
    const g = new THREE.ExtrudeGeometry(star, { depth: 0.02, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 2 }).rotateX(-Math.PI / 2);
    grow(g, ['#ff8c5a', '#e8566f', '#ffc04d'][i % 3], x, F + wave(x, z) + 0.05, z, rnd() * 6);
  }
  // mergeable: every part needs an index or none may have one
  reef.children.forEach((m) => { if (m.geometry.index) m.geometry = m.geometry.toNonIndexed(); });
  fuse(reef, null); reef.children[0].material = still; reef.children[0].receiveShadow = reef.children[0].castShadow = true;
  group.add(reef);

  // kelp that leans with the current
  const leaf = [], li = [], ln = [], N = 22;
  for (let i = 0; i <= N; i++) { const t = i / N, w = 0.02 + 0.13 * Math.abs(Math.sin(t * 21)) * (1 - t * 0.5); leaf.push(-w, t, 0.05 * Math.sin(t * 21), w, t, -0.05 * Math.sin(t * 21)); ln.push(0, 0.6, 0.8, 0, 0.6, 0.8); if (i < N) { const k = i * 2; li.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const kg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(leaf, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(ln, 3)); kg.setIndex(li);
  const km = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  km.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSeaTime;').replace('#include <begin_vertex>', `vec3 transformed = position;
      { vec3 o = instanceMatrix[3].xyz; float h = position.y; transformed.x += h * h * sin(uSeaTime * .7 + o.x * 1.3 + h * 3.) * .55; transformed.z += h * h * sin(uSeaTime * .55 + o.z * 1.7 + h * 2.4) * .5; }`);
  };
  km.customProgramCacheKey = () => 'kelp'; wet(km);
  const fronds = home.tank.kelp.flatMap(([a, out]) => Array.from({ length: small ? 6 : 10 }, () => [a + (rnd() - 0.5) * 0.24, out + (rnd() - 0.5) * 1.1])), o = new THREE.Object3D(), c = new THREE.Color();
  const kelp = new THREE.InstancedMesh(kg, km, fronds.length);
  fronds.forEach(([a, out], i) => { const x = Math.cos(a) * (R - out), z = Math.sin(a) * (R - out); o.position.set(x, F + wave(x, z) - 0.05, z); o.rotation.set(0, rnd() * TAU, 0); o.scale.set(1.5, 3.2 + rnd() * 4, 1.5); o.updateMatrix(); kelp.setMatrixAt(i, o.matrix); kelp.setColorAt(i, c.setHSL(0.2 + rnd() * 0.07, 0.55, 0.27 + rnd() * 0.12)); });
  group.add(kelp);
  // kelp right before the visitor's eyes makes way
  const strands = fronds.map((_, i) => { const m = new THREE.Matrix4(); kelp.getMatrixAt(i, m); return { m, x: m.elements[12], z: m.elements[14], k: 1 }; }), thin = new THREE.Matrix4(), lean = new THREE.Matrix4();
  const partKelp = (eye) => strands.forEach((s, i) => { const k = smoothstep(2.4, 4.2, Math.hypot(s.x + X - eye.x, s.z + Z - eye.z)); if (Math.abs(k - s.k) < 0.02 && k !== 0 && k !== 1 || k === s.k) return; s.k = k; kelp.setMatrixAt(i, lean.copy(s.m).multiply(thin.makeScale(k, k, k))); kelp.instanceMatrix.needsUpdate = true; });

  /* ---------- small fish in schools ---------- */
  // one fish, nose towards +x, a metre long; it wriggles by itself
  const fishShape = (deep) => {
    const pos = [], idx = [], rows = [[0.5, 0.02], [0.42, 0.45], [0.25, 0.9], [0.05, 1], [-0.15, 0.78], [-0.3, 0.34], [-0.36, 0.2], [-0.46, 0.55], [-0.56, 0.85]];
    rows.forEach(([x, h], i) => { for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, w = i > 5 ? 0.008 : 0.075 * Math.min(1, h * 1.1); pos.push(x + (i === 8 ? 0.13 * (1 - Math.abs(Math.sin(a))) : 0), Math.sin(a) * h * deep, Math.cos(a) * w); if (i) { const p = (i - 1) * 8 + k, q = (i - 1) * 8 + ((k + 1) % 8); idx.push(p, q, p + 8, q, q + 8, p + 8); } } });
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const fishPaint = (glsl) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.45, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSeaTime; varying vec3 vF;')
        .replace('#include <begin_vertex>', `vec3 transformed = position; vF = position;
          #ifdef USE_INSTANCING
            transformed.z += sin(uSeaTime * 9. + position.x * 5. + instanceMatrix[0].x * 9. + float(gl_InstanceID)) * .07 * (.5 - position.x);
          #endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vF;').replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 p = vF; vec3 col; ${glsl}
        float eye = length(vec2(p.x - .37, p.y - .035)); col = mix(col, vec3(.95), smoothstep(.034, .028, eye)); col = mix(col, vec3(.02), smoothstep(.022, .017, eye)); diffuseColor.rgb = col; }`);
    };
    m.customProgramCacheKey = () => 'fish' + glsl; return wet(m);
  };
  const SILVER = 'col = mix(vec3(.75, .82, .86), vec3(.10, .27, .42), smoothstep(-.01, .06, p.y));';
  const GOLD = 'col = vec3(1., .72, .06); col = mix(col, vec3(.95, .97, 1.), smoothstep(.02, 0., abs(p.x - .22)) + smoothstep(.02, 0., abs(p.x + .02))); col = mix(col, vec3(.05, .16, .5), smoothstep(-.33, -.36, p.x));';
  const herring = fishShape(0.13), angel = fishShape(0.25);
  const schools = [
    { n: small ? 60 : 110, g: herring, m: fishPaint(SILVER), size: 0.42, spread: 1.5, y: 5.6, far: 0.6, speed: 0.17, p: 0 },
    { n: small ? 24 : 42, g: angel, m: fishPaint(GOLD), size: 0.36, spread: 1.0, y: 2.6, far: 0.76, speed: -0.12, p: 2.4 },
  ].map((k) => {
    const mesh = new THREE.InstancedMesh(k.g, k.m, k.n); mesh.frustumCulled = false; group.add(mesh);
    return { ...k, mesh, fright: 0, at: new THREE.Vector3(), fish: Array.from({ length: k.n }, () => { const d = new THREE.Vector3().setFromSphericalCoords(k.spread * Math.cbrt(rnd()), Math.acos(1 - 2 * rnd()), rnd() * TAU); return { d, w: rnd() * TAU, s: 0.75 + rnd() * 0.5, off: new THREE.Vector3() }; }) };
  });
  const lead = (k, t, out) => { const a = t * k.speed + k.p, r = R * (k.far + 0.08 * Math.sin(t * 0.13 + k.p)); return out.set(Math.cos(a) * r, k.y + Math.sin(t * 0.21 + k.p) * 0.9, Math.sin(a) * r); };
  const v = new THREE.Vector3(), w = new THREE.Vector3(), ahead = new THREE.Vector3();
  function moveSchools(t, dt, hunters) {
    if (api.viewer) hunters = [...hunters, { root: { position: api.viewer }, radius: 4.6 }]; // and round the visitor, like a diver
    for (const k of schools) {
      lead(k, t, w); const host = k.p && api.guest; if (host) w.set(host.P.x - X, host.P.y, host.P.z - Z);
      if (!k.set) { k.set = 1; k.at.copy(w); } k.at.lerp(w, 1 - Math.exp(-(host ? 2 : k.calm ?? 9) * dt)); if (host) k.calm = 0.8; else if (k.calm && (k.calm += dt * 1.5) > 9) k.calm = 0;
      lead(k, t + 0.4, ahead).sub(lead(k, t, v)); if (k.calm === 0) k.calm = undefined;
      const turn = Math.atan2(-ahead.z, ahead.x), cs = Math.cos(turn), sn = Math.sin(turn);
      k.fish.forEach((f, i) => {
        const hug = host ? 0.75 : 1, x = f.d.x * 1.7 * hug, y = f.d.y * 0.75 + Math.sin(t * 1.1 + f.w) * 0.08, z = f.d.z;
        v.set(k.at.x + x * cs + z * sn, k.at.y + y, k.at.z - x * sn + z * cs);
        // the school opens up round anyone big, and closes again behind
        w.set(0, 0, 0);
        for (const h of hunters) { if (host && h.root === host.root) continue; const q = h.root.position, dx = v.x + X - q.x, dy = v.y - q.y, dz = v.z + Z - q.z, d = Math.hypot(dx, dy, dz) || 1, near = h.radius * 0.75 + 0.9; if (d < near) w.add(ahead.set(dx, dy, dz).multiplyScalar((near - d) / d)); }
        f.off.lerp(w, 1 - Math.exp(-5 * dt)); v.add(f.off);
        o.position.copy(v); o.rotation.set(0, turn + Math.sin(t * 0.8 + f.w) * 0.14 + Math.atan2(-f.off.z, Math.max(0.6, Math.abs(f.off.x))) * 0.3, 0); o.scale.setScalar(k.size * f.s); o.updateMatrix(); k.mesh.setMatrixAt(i, o.matrix);
      });
      k.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /* ---------- an eagle ray, gliding round ---------- */
  const paintedBy = (g, f) => { const p = g.attributes.position, col = []; for (let i = 0; i < p.count; i++) { c.set(f(p.getX(i), p.getY(i), p.getZ(i))); col.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; };
  const skin = wet(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
  const ray = new THREE.Group(); let wings;
  {
    const g = new THREE.PlaneGeometry(2, 2, 40, 24).rotateX(-Math.PI / 2), p = g.attributes.position, col = [];
    const upper = g.clone();
    const shape = (g, sign) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getX(i), q = p.getZ(i), a = Math.abs(z), ch = 0.36 * (1 - a) ** 0.8 + 0.012, x = -q * ch + 0.12 - a * a * 0.3, thick = 0.13 * Math.exp(-((z / 0.24) ** 2)) * (1 - q * q) + 0.02 * (1 - a) * (1 - q * q); p.setXYZ(i, x, thick * sign, z * 0.95); } if (sign < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; } g.computeVertexNormals(); return g; };
    shape(upper, 1); shape(g, -1); col.length = 0; void p;
    const flip = (g) => { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.computeVertexNormals(); return g; };
    if (upper.attributes.normal.getY(500) < 0) flip(upper); if (g.attributes.normal.getY(500) > 0) flip(g);
    const spots = Array.from({ length: 60 }, () => [rnd() * 0.75 - 0.42, rnd() * 1.7 - 0.85, 0.018 + rnd() * 0.02]);
    paintedBy(upper, (x, y, z) => (spots.some(([a, b, r]) => Math.hypot(x - a, z - b) < r) ? '#e9f1f5' : '#34506b')); paintedBy(g, () => '#eef2f2');
    wings = [upper, g].map((k) => { const m = new THREE.Mesh(k, wet(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }))); m.castShadow = true; ray.add(m); return { m, rest: Float32Array.from(k.attributes.position.array) }; });
    const M = (g, col, x, y, z) => { const m = new THREE.Mesh(paintedBy(g, () => col), skin); m.position.set(x, y, z); ray.add(m); };
    M(new THREE.SphereGeometry(0.11, 18, 14).scale(1.5, 0.7, 1), '#34506b', 0.5, 0.02, 0); M(new THREE.CylinderGeometry(0.003, 0.018, 1.7, 7).rotateZ(Math.PI / 2 + 0.03), '#223344', -1.05, 0, 0);
    for (const s of [1, -1]) M(new THREE.SphereGeometry(0.022, 10, 8), '#0d0a0a', 0.54, 0.035, 0.1 * s);
    ray.scale.setScalar(1.2); group.add(ray);
  }
  function moveGuests(t) {
    const b = t * 0.1 + 3.4, q = R * 0.62; ray.position.set(Math.cos(b) * q, F + 1.15 + Math.sin(t * 0.23) * 0.45, Math.sin(b) * q); ray.rotation.set(-0.12, -b - Math.PI / 2, 0, 'YZX'); ray.visible = !api.viewer || Math.hypot(ray.position.x + X - api.viewer.x, ray.position.y - api.viewer.y, ray.position.z + Z - api.viewer.z) > 4; // not right before the visitor's eyes
    for (const { m, rest } of wings) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const z = rest[i * 3 + 2]; p.setY(i, rest[i * 3 + 1] + z * z * 0.42 * Math.sin(t * 2.1 - Math.abs(z) * 1.3)); } p.needsUpdate = true; }
  }

  /* ---------- bubbles, bubble rings, splashes, breath ---------- */
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: sea,
    vertexShader: 'varying vec3 n, e; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); n = normalize(mat3(instanceMatrix) * normal); e = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 n, e; uniform float uSeaLight; void main(){ vec3 q = normalize(n); float k = 1. - max(dot(q, normalize(e)), 0.); float shine = smoothstep(.93, .97, dot(q, normalize(vec3(-.3, .8, .5))));
      gl_FragColor = vec4(vec3(.8, .96, 1.) * (.3 + .7 * uSeaLight) + shine, .12 + pow(k, 2.) * .7 + shine * .8);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }), AIR);
  bubbles.frustumCulled = false; bubbles.renderOrder = 1; group.add(bubbles);
  const air = Array.from({ length: AIR }, () => ({ live: false, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0, w: 0 })); let nextAir = 0;
  const bubble = (p, n = 6, size = 0.05, spread = 0.12) => { for (; n >= 1 || Math.random() < n; n--) { const b = air[nextAir++ % AIR]; b.live = true; b.p.set(p.x - X, p.y, p.z - Z).add(v.randomDirection().multiplyScalar(spread * Math.random())); b.s = size * (0.4 + Math.random()); b.w = Math.random() * TAU; b.v.randomDirection().multiplyScalar(0.35); } };
  // a bubble ring: it travels along, growing wider
  const hoopPaint = new THREE.ShaderMaterial({ ...{ transparent: true, depthWrite: false }, uniforms: sea, vertexShader: 'varying vec3 n, e; void main(){ vec4 w = modelMatrix * vec4(position, 1.); n = normalize(mat3(modelMatrix) * normal); e = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: bubbles.material.fragmentShader });
  const hoops = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 12, 60).rotateY(Math.PI / 2), hoopPaint); m.visible = false; m.renderOrder = 1; group.add(m); return { m, v: new THREE.Vector3(), t: 0, size: 1 }; }); let nextHoop = 0;
  const hoop = (p, dir, size = 0.7, speed = 0.9) => { const h = hoops[nextHoop++ % hoops.length]; h.m.position.set(p.x - X, p.y, p.z - Z); h.m.quaternion.setFromUnitVectors(v.set(1, 0, 0), w.copy(dir).normalize()); h.v.copy(w).multiplyScalar(speed); h.t = 0; h.size = size; h.m.visible = true; return h; };

  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshStandardMaterial({ color: '#c9f0ff', emissive: '#56b4dc', emissiveIntensity: 0.35, roughness: 0.1, transparent: true, opacity: 0.92 }), DROPS);
  drops.frustumCulled = false; drops.visible = false; group.add(drops);
  const wetAir = Array.from({ length: DROPS }, () => ({ live: false, s: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), g: 9 })); let nextDrop = 0, nextRing = 0; const m4 = new THREE.Matrix4();
  const ring = (x, z, strength = 0.5) => rings[nextRing++ % RINGS].set(x, z, 0, strength);
  const splash = (x, z, power = 1) => {
    ring(x, z, Math.min(1.2, 0.4 + power * 0.4));
    for (let n = Math.ceil(power * 40); n > 0; n--) { const d = wetAir[nextDrop++ % DROPS], a = Math.random() * TAU, out = Math.random(), k = Math.sqrt(power); d.live = true; d.g = 9; d.s = (0.6 + Math.random()) * Math.min(1.5, 0.6 + power * 0.35); d.p.set(x - X + Math.cos(a) * 0.4 * k, L, z - Z + Math.sin(a) * 0.4 * k); d.v.set(Math.cos(a) * out * 2.2 * k, (1.6 + Math.random() * 3) * k, Math.sin(a) * out * 2.2 * k); }
  };
  // a whale's breath: a puff of mist
  const puffMap = (() => { if (typeof document === 'undefined') return null; const q = document.createElement('canvas'); q.width = q.height = 64; const x = q.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#ffffffcc'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(q); })();
  const mist = Array.from({ length: 18 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffMap, transparent: true, depthWrite: false })); s.visible = false; group.add(s); return s; }); let nextMist = 0;
  const blow = (p, size = 1) => { for (let i = 0; i < 6; i++) { const s = mist[nextMist++ % 18]; s.visible = true; s.position.set(p.x - X, p.y, p.z - Z); s.userData = { t: -i * 0.05, v: (1.8 + i * 0.45) * size, size, x: (Math.random() - 0.5) * 0.7 * size }; } };

  // an octopus's ink: a dark cloud that spreads and fades
  const inky = Array.from({ length: 14 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffMap, color: '#1a1024', transparent: true, depthWrite: false })); m.visible = false; group.add(m); return m; });
  const inkUp = (p, size = 1) => inky.forEach((m, i) => { m.visible = true; m.position.set(p.x - X, p.y, p.z - Z); m.userData = { t: -i * 0.03, size, v: new THREE.Vector3((Math.random() - 0.5) * 1.6, Math.random() * 0.9, (Math.random() - 0.5) * 1.6).multiplyScalar(size) }; });

  /* ---------- things to eat and to play with ---------- */
  const one = (g, m, size) => { const q = new THREE.Mesh(g, m); q.scale.setScalar(size); return q; };
  const single = fishPaint(SILVER), pink = seaPaint({ color: '#f3a6a0' }), shellRed = seaPaint({ color: '#e2542f' }), ink = seaPaint({ color: '#160f12' }), grassA = seaPaint({ color: '#4f9a35' }), grassB = seaPaint({ color: '#7fbf4a' }), starRed = seaPaint({ color: '#f07a2c' }), bottleGold = seaPaint({ color: '#ffc02e' });
  const make = {
    fish: (s = 1) => one(herring, single, 0.5 * s),
    squid: (s = 1) => { const q = new THREE.Group(); q.add(one(new THREE.ConeGeometry(0.075, 0.3, 14).rotateZ(-Math.PI / 2).translate(0.13, 0, 0), pink, 1)); q.add(one(new THREE.SphereGeometry(0.07, 14, 10).translate(-0.05, 0, 0), pink, 1)); q.add(one(new THREE.SphereGeometry(1, 12, 8).scale(0.07, 0.008, 0.13).translate(0.2, 0, 0), pink, 1)); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; q.add(one(new THREE.CapsuleGeometry(0.011, 0.17, 3, 6).rotateZ(Math.PI / 2).translate(-0.17, Math.sin(a) * 0.035, Math.cos(a) * 0.035), pink, 1)); } for (const z of [1, -1]) q.add(one(new THREE.SphereGeometry(0.018, 8, 6).translate(-0.06, 0.02, 0.062 * z), ink, 1)); q.scale.setScalar(s * 1.2); return q; },
    crab: (s = 1) => { const q = new THREE.Group(); q.add(one(new THREE.SphereGeometry(1, 18, 12).scale(0.11, 0.06, 0.15), shellRed, 1)); for (const z of [1, -1]) { q.add(one(new THREE.SphereGeometry(0.045, 10, 8).scale(1.3, 0.7, 0.8).translate(0.15, 0.02, 0.13 * z), shellRed, 1), one(new THREE.SphereGeometry(0.014, 8, 6).translate(0.09, 0.075, 0.035 * z), ink, 1)); for (let i = 0; i < 3; i++) q.add(one(new THREE.CapsuleGeometry(0.012, 0.13, 3, 6).rotateX(Math.PI / 2 + 0.5 * z).translate(0.05 - i * 0.06, -0.02, 0.2 * z), shellRed, 1)); } q.scale.setScalar(s * 1.3); return q; },
    // a little bed of seagrass, a cloud of plankton, and two toys
    seagrass: (s = 1) => { const q = new THREE.Group(); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.035 * Math.sqrt(i), m = one(new THREE.SphereGeometry(1, 6, 8).scale(0.016, 0.21, 0.006).translate(0, 0.2, 0), i % 3 ? grassA : grassB, 1); m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); m.rotation.set(Math.sin(a) * 0.28, a, Math.cos(a) * -0.28); m.scale.y = 0.75 + (i % 4) * 0.14; q.add(m); } q.scale.setScalar(s * 1.25); return q; },
    plankton: (s = 1) => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 6, 5).scale(1.8, 1, 1), shellRed, 130), k = new THREE.Matrix4(), e = new THREE.Vector3(); for (let i = 0; i < 130; i++) { e.randomDirection().multiplyScalar(1.15 * Math.cbrt(Math.random())); m.setMatrixAt(i, k.makeRotationY(i).setPosition(e.x, e.y, e.z * 0.7)); } m.frustumCulled = false; m.scale.setScalar(s); return m; },
    star: (s = 1) => { const q = new THREE.Group(); for (let i = 0; i < 5; i++) q.add(one(new THREE.SphereGeometry(1, 10, 8).scale(0.1, 0.024, 0.036).translate(0.075, 0, 0).rotateY((i / 5) * TAU), starRed, 1)); q.scale.setScalar(s * 1.15); return q; },
    bottle: (s = 1) => { const q = new THREE.Group(); q.add(one(new THREE.CapsuleGeometry(0.085, 0.16, 6, 18), bottleGold, 1), one(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 18).translate(0, 0.19, 0), shellRed, 1)); q.scale.setScalar(s); return q; },
  };
  const food = (kind, s) => { const q = make[kind](s); q.visible = false; scene.add(q); return q; };
  // puffs of sand
  const grit = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 6, 5), seaPaint({ color: '#ecd9a8' }), 120), dust = Array.from({ length: 120 }, () => ({ live: 0, p: new THREE.Vector3(), v: new THREE.Vector3() })); let nextDust = 0, dusty = true;
  grit.frustumCulled = false; group.add(grit);
  const sandUp = (p, n = 14, power = 1) => { dusty = true; for (; n > 0; n--) { const d = dust[nextDust++ % 120]; d.live = 1.6; d.p.set(p.x - X, bed(p.x, p.z) + 0.03, p.z - Z); d.v.set((Math.random() - 0.5) * 1.6, Math.random() * 1.1, (Math.random() - 0.5) * 1.6).multiplyScalar(power); } };

  // a floating ball for the dolphins, and a long piece of kelp for the orcas
  const ballMap = (() => { if (typeof document === 'undefined') return null; const q = document.createElement('canvas'); q.width = 256; q.height = 64; const x = q.getContext('2d'); ['#e8503a', '#ffffff', '#ffc02e', '#ffffff', '#3f8fd0', '#ffffff'].forEach((k, i) => { x.fillStyle = k; x.fillRect((i * 256) / 6, 0, 256 / 6 + 1, 64); }); const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const ball = { root: new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 22), wet(new THREE.MeshStandardMaterial({ map: ballMap, roughness: 0.4 }))), home: new THREE.Vector3(X - 4.5, L + 0.12, Z + 6), v: new THREE.Vector3(), held: false, r: 0.42 };
  ball.root.position.copy(ball.home); ball.root.castShadow = true; scene.add(ball.root);
  const kelpBit = { root: new THREE.Group(), home: new THREE.Vector3(X + 4.5, L - 1.4, Z + 5.5), v: new THREE.Vector3(), held: false };
  {
    const n = 34, pos = [], idx = [];
    for (let i = 0; i <= n; i++) { const t = i / n, w = 0.05 + 0.12 * Math.abs(Math.sin(t * 25)) * Math.sin(t * Math.PI) ** 0.4; pos.push(t * 3.2 - 1.6, 0, -w, t * 3.2 - 1.6, 0, w); if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({ color: '#8a9a2e', side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSeaTime;').replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.y += sin(position.x * 2.4 + uSeaTime * 1.3) * .22; transformed.z += sin(position.x * 1.7 + uSeaTime * .9) * .16;'); };
    m.customProgramCacheKey = () => 'kelpbit'; wet(m);
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; kelpBit.root.add(mesh, one(new THREE.SphereGeometry(0.09, 12, 8).translate(-1.6, 0, 0), seaPaint({ color: '#a8a23a' }), 1)); kelpBit.root.position.copy(kelpBit.home); scene.add(kelpBit.root);
  }

  /* ---------- where one can swim ---------- */
  const back = new THREE.Vector3();
  const api = {
    x: X, z: Z, r: R, level: L, floor: F, bed, solids, group, bubble, hoop, ring, splash, blow, ink: inkUp, food, sandUp, ball, kelpBit,
    // the reef's cleaning station, where little fish nibble the sharks clean
    station: new THREE.Vector3(X + Math.cos(home.tank.station) * (R - 5.2), F + 2.9, Z + Math.sin(home.tank.station) * (R - 5.2)),
    // how far p is outside the water, `m` metres from the glass; the way back is left in `back`
    leaves(p, m, sky = false) {
      const dx = p.x - X, dz = p.z - Z, d = Math.hypot(dx, dz) || 1, over = d - (R - m); back.set(0, 0, 0);
      if (over > 0) back.set((-dx / d) * over, 0, (-dz / d) * over);
      const low = bed(p.x, p.z) + m * 0.6 - p.y, high = p.y - (L - m * 0.35);
      if (low > 0) back.y += low; else if (high > 0 && !sky) back.y -= high;
      for (const s of solids) { const a = p.x - s.x, b = p.y - s.y, e = p.z - s.z, q = Math.hypot(a, b, e) || 1, k = s.r + m * 0.75 - q; if (k > 0) { back.x += (a / q) * k; back.y += (b / q) * k; back.z += (e / q) * k; } }
      return back;
    },
    // does the line of sight meet the tank?
    sees(ray) { const h = ray.intersectObjects([glass, surface, wall], false)[0]; return h ? h.point : null; },
    toys: [{ id: 'dolphin', root: ball.root }, { id: 'orca', root: kelpBit.root }],
    show(on) { group.visible = on; ball.root.visible = kelpBit.root.visible = on; },
    light: (n) => { sea.uSeaLight.value = mix(1, 0.34, n); },
    update(dt, t, swimmers) {
      if (!group.visible) return;
      sea.uSeaTime.value = t;
      for (const r of rings) r.z += dt;
      moveSchools(t, dt, swimmers); moveGuests(t); if (api.viewer) { partKelp(api.viewer); kelpBit.root.visible = kelpBit.held || kelpBit.root.position.distanceTo(api.viewer) > 4; }
      // a stream of bubbles from the reef
      if (Math.random() < dt * 5) bubble(v.set(X + Math.cos(home.tank.station + 0.5) * (R - 3.4), F + 1.3, Z + Math.sin(home.tank.station + 0.5) * (R - 3.4)).clone(), 1, 0.06, 0.05);
      air.forEach((b, i) => {
        if (b.live) { b.v.multiplyScalar(Math.exp(-2 * dt)); b.p.addScaledVector(b.v, dt); b.p.y += (0.7 + b.s * 5) * dt; b.p.x += Math.sin(t * 6 + b.w) * 0.12 * dt; if (b.p.y > L) b.live = false; }
        const s = b.live ? b.s : 0; bubbles.setMatrixAt(i, m4.makeScale(s, s * 0.85, s).setPosition(b.p));
      });
      bubbles.instanceMatrix.needsUpdate = true;
      for (const m of inky) if (m.visible) { const d = m.userData; d.t += dt; if (d.t > 0) { d.v.multiplyScalar(Math.exp(-1.6 * dt)); m.position.addScaledVector(d.v, dt); } m.scale.setScalar(d.size * (0.3 + Math.max(0, d.t) * 0.75)); m.material.opacity = d.t < 0 ? 0 : 0.9 * Math.max(0, 1 - d.t / 3); if (d.t > 3) m.visible = false; }
      for (const h of hoops) if (h.m.visible) { h.t += dt; h.m.position.addScaledVector(h.v, dt); h.v.multiplyScalar(Math.exp(-0.12 * dt)); h.m.scale.setScalar(h.size * smoothstep(-0.1, 0.5, h.t) * (1 + h.t * 0.1)); if (h.t > 9 || h.m.position.y > L - 0.2 || h.gone) { h.m.visible = false; h.gone = false; } }
      let any = false;
      wetAir.forEach((d, i) => { if (d.live) { d.v.y -= d.g * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < L - 0.05) d.live = false; else any = true; } const s = d.live ? d.s : 0; drops.setMatrixAt(i, m4.makeScale(s, s * 1.2, s).setPosition(d.p)); });
      if (any || drops.visible) drops.instanceMatrix.needsUpdate = true; drops.visible = any;
      for (const s of mist) if (s.visible) { const d = s.userData; d.t += dt; const k = d.t / 1.3; if (d.t > 0) { s.position.y += d.v * Math.exp(-d.t * 2.6) * dt; s.position.x += d.x * dt; } s.scale.setScalar(d.size * (0.25 + Math.max(0, k) * 1.1)); s.material.opacity = k < 0 ? 0 : 0.75 * (1 - k); if (k > 1) s.visible = false; }
      if (dusty) { dusty = false; dust.forEach((d, i) => { if (d.live > 0) { dusty = true; d.live -= dt; d.v.multiplyScalar(Math.exp(-1.8 * dt)); d.v.y -= 0.35 * dt; d.p.addScaledVector(d.v, dt); } const s = Math.max(0, Math.min(1, d.live * 2)); grit.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(d.p)); }); grit.instanceMatrix.needsUpdate = true; }
      // the ball bobs on the water, falls back when thrown, and drifts home
      const b = ball.root.position, rest = L + 0.12 + Math.sin(t * 1.5) * 0.05;
      if (!ball.held) {
        if (b.y > rest + 0.05 || ball.v.y > 0.2) { ball.v.y -= 7 * dt; } else { if (ball.v.y < -1.5) { splash(b.x, b.z, 0.5); } ball.v.y = (rest - b.y) * 4; ball.v.x += (ball.home.x - b.x) * 0.05 * dt; ball.v.z += (ball.home.z - b.z) * 0.05 * dt; ball.v.x *= Math.exp(-0.7 * dt); ball.v.z *= Math.exp(-0.7 * dt); }
        b.addScaledVector(ball.v, dt); const dx = b.x - X, dz = b.z - Z, d = Math.hypot(dx, dz), e = R - 1.4; if (d > e) { b.x = X + (dx / d) * e; b.z = Z + (dz / d) * e; ball.v.x *= -0.4; ball.v.z *= -0.4; }
      }
      ball.root.rotation.z -= ball.v.x * dt * 1.6; ball.root.rotation.x += ball.v.z * dt * 1.6;
      if (!kelpBit.held) { kelpBit.root.position.lerp(v.copy(kelpBit.home).setY(kelpBit.home.y + Math.sin(t * 0.4) * 0.35), 1 - Math.exp(-0.35 * dt)); kelpBit.root.rotation.set(0, Math.sin(t * 0.1), Math.sin(t * 0.23) * 0.2); }
    },
  };
  return api;
}
