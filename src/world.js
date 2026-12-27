import * as THREE from 'three';
import { clamp, mix, smoothstep } from './lib/sdf.js';
import { SUN_ONLY } from './animals/quadruped.js';
import { createTrees } from './trees.js';
import { createPond } from './pond.js';
import { createAquarium } from './aquarium.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fuse, fuseByPaint } from './lib/fuse.js';
import { melt, peek } from './peek.js';
import { createPapyrus, createRocks, homeSigns } from './rocks.js';
import { bareAt, bedOf, GATE, homeAt, homeDist, homeList, HOMES, LOOP, outside, pathDist, rockHeight, shoreDist } from './homes.js';

const TAU = Math.PI * 2;
let seed = 42;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  const p = hash(i, j), q = hash(i, j + 1);
  return (p + (hash(i + 1, j) - p) * u) * (1 - v) + (q + (hash(i + 1, j + 1) - q) * u) * v;
}

export function groundHeight(x, z) {
  const r = outside(x, z);
  if (r > 0.6) return smoothstep(0.6, 44, r) * (noise(x * 0.045 + 9, z * 0.045) * 9 - 1.2) + smoothstep(0.6, 12, r) * noise(x * 0.16, z * 0.16) * 0.7;
  const h = homeAt(x, z);
  return h?.pond ? bedOf(h.pond, x, z) + rockHeight(x, z) - (h.rock ? 0.06 * smoothstep(0.02, 0.2, rockHeight(x, z)) : 0) : 0;
}
const shore = (x, z) => { let d = Infinity; for (const h of homeList) if (h.pond) d = Math.min(d, shoreDist(h.pond, x, z)); return d; }; // to the nearest water

const DAY = { top: '#2f9be0', horizon: '#e9f3ea', sun: '#fff0d2', hemi: '#cfeaff', soil: '#93a04c' };
const NIGHT = { top: '#0b1440', horizon: '#3c4a8c', sun: '#a9bcff', hemi: '#5267b8', soil: '#1d2a40' };
const C = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, new THREE.Color(v)]));

const HERD = 26; // most animals the grass can part around

export function createWorld(scene, { small }) {
  const day = C(DAY), night = C(NIGHT);
  const u = { uTime: { value: 0 }, uAnimal: { value: Array.from({ length: HERD }, () => new THREE.Vector3(999, 0, 999)) } };

  /* sky */
  const skyU = { top: { value: day.top.clone() }, horizon: { value: day.horizon.clone() }, sunDir: { value: new THREE.Vector3(-0.5, 0.42, -0.75).normalize() }, night: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 top, horizon, sunDir; uniform float night;
      void main(){ vec3 n = normalize(d); float h = clamp(n.y, 0., 1.);
        vec3 c = mix(horizon, top, pow(smoothstep(0., .4, h), .55));
        float s = max(dot(n, sunDir), 0.);
        c += mix(vec3(1., .72, .35) * (pow(s, 12.) * .28 + smoothstep(.9975, .9985, s) * 1.2), vec3(.8, .87, 1.) * (smoothstep(.9982, .9987, s) * 1.1 + pow(s, 60.) * .2), night);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(sky);
  scene.fog = new THREE.Fog(day.horizon.clone(), 34, 135);

  const starPos = [];
  for (let i = 0; i < 700; i++) {
    const a = rnd() * TAU, y = 0.08 + rnd() * 0.9, r = Math.sqrt(1 - y * y);
    starPos.push(Math.cos(a) * r * 280, y * 280, Math.sin(a) * r * 280);
  }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3)),
    new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(stars);

  /* light */
  const hemi = new THREE.HemisphereLight(day.hemi, day.soil, 1.7);
  const sun = new THREE.DirectionalLight(day.sun, 3.4);
  const sunOffset = new THREE.Vector3(9, 16.5, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -14.5, right: 14.5, top: 14.5, bottom: -14.5, near: 1, far: 110 });
  sun.shadow.camera.layers.enable(SUN_ONLY);
  sun.shadow.normalBias = 0.025; sun.shadow.radius = 5;
  scene.add(hemi, sun, sun.target);

  /* ground */
  const gg = new THREE.PlaneGeometry(320, 320, small ? 270 : 350, small ? 270 : 350).rotateX(-Math.PI / 2);
  const gp = gg.attributes.position, gc = [];
  const lush = new THREE.Color('#6ea83a'), dry = new THREE.Color('#a8b548'), sand = new THREE.Color('#d9bd84'), track = new THREE.Color('#e3cda0');
  const straw = new THREE.Color('#c9ab52'), marsh = new THREE.Color('#4d9a3c'), earth = new THREE.Color('#cf9f66');
  const inside = (h, x, z) => { const d = homeDist(h, x, z); return d > 2 ? 0 : d < -2 ? 1 : smoothstep(1.2, -1.2, d + (noise(x * 0.9, z * 0.9) - 0.5) * 1.5); };
  // every home has its own ground: golden plain, green marsh, dry earth
  const tint = (x, z, out) => {
    const n1 = noise(x * 0.11 + 3, z * 0.11), n2 = noise(x * 0.5 + 7, z * 0.5);
    return out.copy(lush).lerp(dry, smoothstep(0.35, 0.75, n1) * 0.75)
      .lerp(straw, inside(HOMES.savanna, x, z) * mix(0.12, 0.55, n2))
      .lerp(marsh, inside(HOMES.wetland, x, z) * mix(0.55, 1, n2))
      .lerp(straw, inside(HOMES.rocks, x, z) * mix(0.75, 1, n2));
  };
  const c = new THREE.Color();
  for (let i = 0; i < gp.count; i++) {
    // small triangles in the zoo, large ones in the hills
    const spread = (s) => (Math.abs(s) < 0.74 ? s * 45 : Math.sign(s) * (33.3 + ((Math.abs(s) - 0.74) / 0.26) ** 2 * 108 + (Math.abs(s) - 0.74) * 45));
    const x = spread(gp.getX(i) / 160), z = 13 + spread(gp.getZ(i) / 160);
    gp.setXYZ(i, x, groundHeight(x, z), z);
    const rough = noise(x * 1.3, z * 1.3) - 0.5;
    tint(x, z, c).lerp(earth, inside(HOMES.rocks, x, z) * smoothstep(0.35, 0.7, noise(x * 0.33 + 4, z * 0.33) + smoothstep(0, 0.1, rockHeight(x, z)))).lerp(sand, smoothstep(1.0, 0.1, Math.min(shore(x, z), Math.hypot(x - HOMES.wetland.beach.x, z - HOMES.wetland.beach.z) - 1.7) + rough * 0.5)).lerp(track, smoothstep(0.22, -0.12, pathDist(x, z) + rough * 0.25));
    gc.push(c.r, c.g, c.b);
  }
  gg.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3));
  gg.computeVertexNormals();
  // laid in tiles, so that what is out of the picture costs nothing; from high up every second point will do
  const ground = new THREE.Group(), earthy = new THREE.MeshLambertMaterial({ vertexColors: true }), side = small ? 30 : 50, row = gg.parameters.widthSegments, tiles = [];
  for (let tx = 0; tx < row; tx += side) for (let tz = 0; tz < row; tz += side) {
    const [near, high] = [1, 2].map((step) => { // `step`: use every point, or every second one
      const g = new THREE.BufferGeometry(), ix = [];
      for (const n of ['position', 'normal', 'color']) g.setAttribute(n, gg.attributes[n]);
      for (let i = tz; i < tz + side; i += step) for (let j = tx; j < tx + side; j += step) {
        const a = i * (row + 1) + j, b = a + step, c = a + step * (row + 1), d = c + step;
        ix.push(a, c, b, c, d, b);
      }
      g.setIndex(ix);
      const box = new THREE.Box3(), v = new THREE.Vector3();
      for (const i of ix) box.expandByPoint(v.fromBufferAttribute(gp, i));
      g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      return g;
    });
    const m = new THREE.Mesh(near, earthy); m.receiveShadow = true;
    ground.add(m); tiles.push({ m, near, high });
  }
  // seen from high up, all of it is in the picture: one sheet
  const sheet = new THREE.Mesh(mergeGeometries(tiles.map((k) => k.high)), earthy); sheet.receiveShadow = true; sheet.visible = false; ground.add(sheet);
  scene.add(ground);

  const tank = createAquarium(scene, HOMES.aquarium, { small }), ponds = homeList.filter((h) => h.pond).map((h) => (h.water = createPond(scene, h.pond, h.rock && rockHeight)));

  /* grass that sways and parts around the animal */
  const blade = new THREE.BufferGeometry();
  const bv = [], bi = [];
  for (let i = 0; i <= 3; i++) { const t = i / 3, w = 0.5 * (1 - t ** 1.6); bv.push(-w, t, t * t * 0.25, w, t, t * t * 0.25); if (i < 3) { const k = i * 2; bi.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  blade.setAttribute('position', new THREE.Float32BufferAttribute(bv, 3));
  blade.setAttribute('normal', new THREE.Float32BufferAttribute(bv.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  blade.setIndex(bi);
  const gm = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  gm.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; uniform vec3 uAnimal[${HERD}]; varying float vT;`)
      .replace('#include <begin_vertex>', `vec3 transformed = position; vT = position.y;
        vec3 root = instanceMatrix[3].xyz;
        float gust = sin(uTime * 1.5 + root.x * .5 + root.z * .35) * .5 + sin(uTime * 3.1 + root.x * 1.7) * .22 + .3;
        vec3 off = vec3(gust * .07, 0., gust * .04);
        for (int i = 0; i < ${HERD}; i++) {
          vec2 push = root.xz - uAnimal[i].xz; float pd = length(push);
          off.xz += push / max(pd, .05) * smoothstep(1.1, .2, pd) * .14;
        }
        mat3 bm = mat3(instanceMatrix);
        transformed += (transpose(bm) * off) / vec3(dot(bm[0], bm[0]), dot(bm[1], bm[1]), dot(bm[2], bm[2])) * vT * vT;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(.72, 1.35, vT);')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  // one patch of grass for each home and one for the rest, so what is out of the picture costs nothing
  const o = new THREE.Object3D(), full = small ? 0.38 : 1, lawns = [];
  const lawn = (count, place, tall) => {
    count = Math.floor(count * full);
    const grass = new THREE.InstancedMesh(blade, gm, count);
    for (let i = 0; i < count; i++) {
      let x, z;
      do [x, z] = place(); while (shore(x, z) < 0.45 + rnd() * 0.5 || pathDist(x, z) < 0.05 + rnd() * 0.25 || rockHeight(x, z) > 0.03 || bareAt(x, z));
      const far = clamp(outside(x, z) / 14, 0, 1), patch = noise(x * 0.5, z * 0.5);
      const h = mix(0.07, 0.24, patch * patch) * mix(0.8, 1.25, rnd()) * (1 + far * 0.8) * tall;
      o.position.set(x, groundHeight(x, z) - 0.01, z);
      o.rotation.y = rnd() * TAU;
      o.scale.set(0.02 * (1 + far * 1.6), h, h);
      o.updateMatrix(); grass.setMatrixAt(i, o.matrix);
      tint(x, z, c).offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.06);
      grass.setColorAt(i, c);
    }
    grass.receiveShadow = true; grass.computeBoundingSphere(); grass.userData.count = count;
    scene.add(grass); lawns.push(grass);
  };
  const within = (h, k) => () => { const a = rnd() * TAU, r = h.r * k * Math.sqrt(rnd()); return [h.x + Math.cos(a) * r, h.z + Math.sin(a) * r]; };
  // the grass is sown a patch at a time once the first animals are here, so the zoo shows sooner
  let thin = false;
  const chores = [
    () => lawn(11500, within(HOMES.savanna, 1.02), 1.2), () => lawn(11500, within(HOMES.savanna, 1.02), 1.2), () => lawn(10500, within(HOMES.wetland, 1.02), 1.5),
    // dry tufts among the bare earth
    () => lawn(6500, () => { let p; do p = within(HOMES.rocks, 1.02)(); while (rnd() < smoothstep(0.3, 0.6, noise(p[0] * 0.33 + 4, p[1] * 0.33))); return p; }, 1.5),
    ...[1, 2].map(() => () => lawn(13000, () => { let p; do { const a = rnd() * TAU, r = 48 * rnd() ** 0.6; p = [Math.cos(a) * r, 13 + Math.sin(a) * r]; } while (homeAt(...p)); return p; }, 1)),
  ];

  /* flowers */
  const petals = ['#ff6f91', '#ffd23f', '#ffffff', '#b388ff', '#ff8c42'];
  const fg = new THREE.SphereGeometry(0.038, 12, 8).scale(1, 0.55, 1);
  const flowers = new THREE.InstancedMesh(fg, new THREE.MeshLambertMaterial(), 420);
  for (let i = 0; i < 420; i++) {
    let x, z;
    do { const a = rnd() * TAU, r = 36 * Math.sqrt(rnd()); x = Math.cos(a) * r; z = 13 + Math.sin(a) * r; } while (noise(x * 0.35 + 20, z * 0.35) < 0.5 || shore(x, z) < 1 || pathDist(x, z) < 0.2 || homeDist(HOMES.rocks, x, z) < 0);
    o.position.set(x, groundHeight(x, z) + 0.07 + rnd() * 0.08, z); o.rotation.set(0, 0, 0); o.scale.setScalar(0.7 + rnd() * 0.7);
    o.updateMatrix(); flowers.setMatrixAt(i, o.matrix); flowers.setColorAt(i, c.set(petals[Math.floor(rnd() * 5)]));
  }
  scene.add(flowers);

  /* acacia trees */
  const bark = new THREE.MeshStandardMaterial({ color: '#7a5236', roughness: 1 });
  const leafMats = ['#4f8f33', '#6aa53a', '#5b9a3f'].map((k) => new THREE.MeshStandardMaterial({ color: k, roughness: 1 }));
  const puff = new THREE.SphereGeometry(1, 28, 18);
  const pp = puff.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i);
    const k = 1 + 0.13 * Math.sin(x * 6 + 1) * Math.sin(y * 7) * Math.sin(z * 6) + 0.05 * Math.sin(x * 15) * Math.sin(z * 14);
    pp.setXYZ(i, x * k, (y < 0 ? y * 0.45 : y) * k, z * k);
  }
  puff.computeVertexNormals();
  const limbMesh = (a, b, r0, r1) => {
    const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), 9), bark);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    m.castShadow = true;
    return m;
  };
  const far = []; // trees outside the fence
  const tree = (x, z, s) => {
    const t = new THREE.Group(), fork = new THREE.Vector3(0.15, 2.1, 0);
    t.add(limbMesh(new THREE.Vector3(0, -0.4, 0), fork, 0.27, 0.17));
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.6, r = 1.3 + rnd() * 0.7;
      const tip = new THREE.Vector3(Math.cos(a) * r, 3.7 + rnd() * 0.5, Math.sin(a) * r);
      t.add(limbMesh(fork, tip, 0.13, 0.05));
      const p = new THREE.Mesh(puff, leafMats[i % 3]);
      p.position.copy(tip); p.scale.set(1.5 + rnd() * 0.5, 0.55 + rnd() * 0.15, 1.4 + rnd() * 0.5); p.rotation.y = rnd() * TAU; p.castShadow = true;
      t.add(p);
    }
    const top = new THREE.Mesh(puff, leafMats[1]);
    top.position.set(0.1, 4.45, 0); top.scale.set(1.9, 0.65, 1.8); top.castShadow = true;
    t.add(top);
    fuse(t); t.position.set(x, groundHeight(x, z), z); t.scale.setScalar(s); t.rotation.y = rnd() * TAU;
    scene.add(t); far.push(t);
  };
  [[7.5, -26.5, 1.25], [-5, -22, 1.35], [46, -4, 1.3], [-22, -3, 1.3], [33, -37, 1.7], [-26, -26, 1.8], [6, -34, 1.6], [49, -21, 1.9], [-42, -14, 2], [-28.5, 14, 1.35], [-31, 30, 1.2], [-44, 20, 1.8]]
    .forEach((t) => tree(...t));
  // round shady trees keep the wetland cool
  const damp = ['#2f7d3a', '#3c8f42', '#2a7040'].map((k) => new THREE.MeshStandardMaterial({ color: k, roughness: 1 }));
  [[27.5, 11.5, 1], [31, 19, 1.25], [31.5, 28.5, 1.1], [27.5, 37.5, 1], [38, 24, 1.6]].forEach(([x, z, s]) => {
    const t = new THREE.Group();
    t.add(limbMesh(new THREE.Vector3(0, -0.4, 0), new THREE.Vector3(0.1, 2.4, 0), 0.3, 0.2));
    [[0, 3.4, 0, 1.6], [1.1, 2.9, 0.5, 1.15], [-1.1, 3, 0.3, 1.2], [0.2, 2.9, -1.1, 1.2], [0.1, 2.8, 1.1, 1.1], [0.2, 4.4, 0.1, 1.1]].forEach(([a, b, d, r], i) => {
      const p = new THREE.Mesh(puff, damp[i % 3]); p.position.set(a, b, d); p.scale.set(r, r * 0.85, r); p.rotation.y = rnd() * TAU; p.castShadow = true; t.add(p);
    });
    fuse(t); t.position.set(x, groundHeight(x, z), z); t.scale.setScalar(s); t.rotation.y = rnd() * TAU; scene.add(t); far.push(t);
  });

  const trees = createTrees(scene, puff);

  /* pebbles on the shore */
  const rock = new THREE.MeshStandardMaterial({ color: '#b3a595', roughness: 1 });
  const boulders = createRocks(scene, noise);
  createPapyrus(scene, groundHeight);
  const pebbles = ponds.flatMap((pond) => Array.from({ length: Math.round(pond.r * 6.5) }, () => { const a = rnd() * TAU; return pond.shore(pond.x + Math.cos(a), pond.z + Math.sin(a), 0.1 + rnd() * 0.5); }));
  const strewn = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), rock, pebbles.length);
  pebbles.forEach(([x, z], i) => {
    const s = 0.05 + rnd() * 0.09;
    o.position.set(x, groundHeight(x, z), z); o.scale.set(s * 1.3, s * 0.7, s); o.rotation.set(0, rnd() * 6, 0); o.updateMatrix(); strewn.setMatrixAt(i, o.matrix);
  });
  strewn.receiveShadow = true; scene.add(strewn);

  /* fence */
  const wood = new THREE.MeshStandardMaterial({ color: '#b98350', roughness: 0.95 });
  const slats = melt(wood.clone());
  const posts = [], rails = [];
  const fence = (points, tall = 1) => points.forEach(([x, z], i) => {
    posts.push([x, z, tall]);
    if (i) rails.push([x, z, points[i - 1][0], points[i - 1][1], tall]);
  });
  const ring = (h) => { const n = Math.round(h.r * 3.75); return Array.from({ length: n + 1 }, (_, i) => [h.x + Math.cos((i / n) * TAU) * h.r, h.z + Math.sin((i / n) * TAU) * h.r]); };
  const line = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.65); return Array.from({ length: n + 1 }, (_, i) => [mix(x0, x1, i / n), mix(z0, z1, i / n)]); };
  fence(ring(HOMES.savanna)); fence(ring(HOMES.wetland)); fence(ring(HOMES.rocks), 1.4); // the lions' fence is higher
  fence(line(GATE.x - 2.1, GATE.z, -9.28, 31.8)); fence(line(GATE.x + 2.1, GATE.z, 9.35, 34));
  const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.085, 1.15, 8), slats, posts.length);
  const bars = rails.flatMap((r) => (r[4] > 1 ? [0.45, 0.9, 1.35] : [0.45, 0.85]).map((y) => [r, y]));
  const rail = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.042, 0.042, 1, 6).rotateZ(Math.PI / 2), slats, bars.length);
  posts.forEach(([x, z, tall], i) => { o.scale.set(1, tall, 1); o.position.set(x, 0.5 * tall, z); o.rotation.set((rnd() - 0.5) * 0.08, 0, (rnd() - 0.5) * 0.08); o.updateMatrix(); post.setMatrixAt(i, o.matrix); });
  bars.forEach(([[x, z, X, Z], y], i) => { o.scale.set(Math.hypot(X - x, Z - z) + 0.1, 1, 1); o.position.set((x + X) / 2, y, (z + Z) / 2); o.rotation.set(0, Math.atan2(-(Z - z), X - x), (rnd() - 0.5) * 0.04); o.updateMatrix(); rail.setMatrixAt(i, o.matrix); });
  o.scale.setScalar(1);
  post.castShadow = rail.castShadow = true;
  scene.add(post, rail);

  /* painted wooden boards */
  const plank = melt(new THREE.MeshStandardMaterial({ color: '#8a5a34', roughness: 1 }));
  const board = (text, w, h, size) => {
    const c = document.createElement('canvas'); c.width = 768; c.height = Math.round((768 * h) / w);
    const x = c.getContext('2d'), write = () => {
      x.fillStyle = '#ffe39a'; x.fillRect(0, 0, 768, c.height); x.strokeStyle = '#8a5a34'; x.lineWidth = 16; x.strokeRect(8, 8, 752, c.height - 16);
      x.font = `800 ${size}px 'Grandstander Variable', 'Comic Sans MS', sans-serif`; x.textAlign = 'center'; x.fillStyle = '#2a1d1f'; x.fillText(text, 384, c.height / 2 + size * 0.34);
    };
    write();
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    document.fonts?.load(`800 ${size}px 'Grandstander Variable'`).then(() => { write(); map.needsUpdate = true; }, () => {});
    const face = melt(new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), [plank, plank, plank, plank, face, face]); m.castShadow = true;
    return m;
  };
  homeSigns((text, x, z, turn) => {
    const g = new THREE.Group(), b = board(text, 2.7, 0.8, 120); b.position.y = 1.35; g.add(b);
    for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.9, 0.12), plank); p.position.set(s * 1.05, 0.9, -0.12); p.castShadow = true; g.add(p); }
    fuseByPaint(g); g.position.set(x, 0, z); g.rotation.y = turn; scene.add(g);
  });

  /* the zoo gate, standing open */
  {
    const g = new THREE.Group(), dark = plank;
    const beam = (w, h, d, x, y, z, m = dark, to = g) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; to.add(b); };
    for (const s of [1, -1]) {
      beam(0.34, 3.6, 0.34, s * 1.75, 1.7, 0); beam(0.5, 0.16, 0.5, s * 1.75, 3.55, 0, wood);
      const leaf = new THREE.Group(); leaf.position.x = s * 1.6; leaf.rotation.y = s * 1.15; g.add(leaf);
      for (let i = 0; i < 6; i++) beam(0.2, 1.25 + 0.28 * Math.sin(((i + 0.5) / 6) * Math.PI), 0.07, -s * (0.15 + i * 0.255), 0.75, 0, wood, leaf);
      beam(1.55, 0.13, 0.05, -s * 0.78, 0.45, 0.06, dark, leaf); beam(1.55, 0.13, 0.05, -s * 0.78, 1.1, 0.06, dark, leaf);
    }
    const sign = board('Charlie’s Zoo', 4, 1, 104);
    sign.position.set(0, 3.1, 0.12); sign.castShadow = true; g.add(sign); fuseByPaint(g);
    g.position.set(GATE.x, 0, GATE.z); scene.add(g);
  }

  /* clouds */
  const cm = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#8fa3b5', emissiveIntensity: 0.55, fog: false });
  const clouds = [];
  for (let i = 0; i < 11; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 6; k++) {
      const m = new THREE.Mesh(puff, cm); const s = 4.5 - Math.abs(k - 2.5) * 1.1 + rnd();
      m.position.set((k - 2.5) * 3.6, rnd() * 1.4, (rnd() - 0.5) * 3); m.scale.set(s, s * 0.75, s); g.add(m);
    }
    fuse(g, cm);
    const a = rnd() * TAU, r = 95 + rnd() * 50;
    g.position.set(Math.cos(a) * r, 30 + rnd() * 26, Math.sin(a) * r);
    g.rotation.y = -a + Math.PI / 2; scene.add(g); clouds.push(g);
  }

  /* butterflies by day, fireflies by night */
  const wing = new THREE.CircleGeometry(0.055, 20).scale(1, 1.35, 1).translate(0.07, 0, 0).rotateX(-Math.PI / 2);
  const flies = petals.concat(petals).slice(0, 8).map((k, i) => {
    const m = new THREE.MeshBasicMaterial({ color: k, side: THREE.DoubleSide }), g = new THREE.Group();
    const a = new THREE.Mesh(wing, m), b = new THREE.Mesh(wing, m); b.rotation.y = Math.PI; const l = new THREE.Group(), r = new THREE.Group();
    l.add(a); r.add(b); g.add(l, r); g.userData = { l, r, p: i * 1.7 }; scene.add(g); return g;
  });
  const glowPos = new Float32Array(150 * 3);
  const glows = Array.from({ length: 150 }, () => [rnd() * 50 - 25, 0.4 + rnd() * 1.8, rnd() * 48 - 11, rnd() * TAU]);
  const gGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const cx = cv.getContext('2d'), gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#fffbd0'); gr.addColorStop(0.25, '#ffe76ecc'); gr.addColorStop(1, '#ffe76e00'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
  const glow = new THREE.Points(gGeo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), size: 0.24, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.frustumCulled = false; scene.add(glow);

  let n = 0, goal = 0, beat = 0;
  // small still things that can be left out when they would be smaller than a dot
  const bits = [], spot = new THREE.Vector3();
  const gather = () => scene.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh) return;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    const r = m.geometry.boundingSphere.radius * m.getWorldScale(spot).x;
    if (r < 0.16) bits.push([m, r]);
  });
  return {
    homes: Object.fromEntries(homeList.map((h) => [h.id, { id: h.id, x: h.x, z: h.z, r: h.r, rock: h.rock, lookout: h.lookout, sand: h.sand, burrow: h.burrow, mud: h.mud, beach: h.beach, pond: h.water, tank: h.tank && tank, things: h.id === 'savanna' ? [...trees] : h.rock ? [...boulders] : [] }])),
    tank, trees: [...trees, ...boulders], far, peek, scenery: [ground, sky],
    lighten: () => (thin = true), gather,
    leaveOut: (eye, dots) => bits.forEach(([m, r]) => { if ((r * dots) / spot.setFromMatrixPosition(m.matrixWorld).distanceTo(eye) < 0.9) m.layers.disable(0); else m.layers.enable(0); }),
    setNight: (v) => (goal = v ? 1 : 0),
    // `reach`: how far away the camera is; the whole zoo needs a wider shadow and clearer air
    update(dt, t, herd, centre, reach = 20) {
      if (herd.length || t > 3) chores.shift()?.(); // the first animals come before the grass
      const wide = reach > 38 ? 45 : 14.5, sc = sun.shadow.camera;
      lawns.forEach((g) => (g.count = Math.floor(g.userData.count * (wide > 20 ? 0.3 : thin ? 0.55 : 1)))); // grass is too small to see from up there
      if (sc.right !== wide) { tiles.forEach((k) => (k.m.visible = wide < 20)); sheet.visible = wide > 20; Object.assign(sc, { left: -wide, right: wide, top: wide, bottom: -wide }); sc.updateProjectionMatrix(); }
      scene.fog.near = 34 + Math.max(0, reach - 27); scene.fog.far = 135 + Math.max(0, reach - 27) * 1.5;
      n = mix(n, goal, 1 - Math.exp(-1.8 * dt));
      // from high up the shadows hardly move, so they are drawn every third time
      sun.shadow.autoUpdate = wide < 20; if (wide > 20 && beat++ % 3 === 0) sun.shadow.needsUpdate = true;
      ponds.forEach((k) => k.update(dt, t)); trees.forEach((k) => k.update(dt, t));
      u.uTime.value = t; let walkers = 0; for (const a of herd) if (!a.home?.tank && !a.parent?.home.tank && walkers < HERD) u.uAnimal.value[walkers++].copy(a.root.position);
      tank.update(dt, t, herd.filter((a) => (a.home ?? a.parent?.home)?.tank)); tank.light(n);
      skyU.night.value = n;
      skyU.top.value.lerpColors(day.top, night.top, n);
      skyU.horizon.value.lerpColors(day.horizon, night.horizon, n);
      scene.fog.color.copy(skyU.horizon.value);
      hemi.color.lerpColors(day.hemi, night.hemi, n); hemi.groundColor.lerpColors(day.soil, night.soil, n); hemi.intensity = mix(1.7, 1.25, n);
      sun.color.lerpColors(day.sun, night.sun, n); sun.intensity = mix(3.4, 1.3, n);
      sun.position.copy(centre).setY(0).addScaledVector(sunOffset, wide > 20 ? 2.4 : 1); sun.target.position.copy(centre).setY(0);
      stars.material.opacity = smoothstep(0.4, 1, n); glow.material.opacity = smoothstep(0.5, 1, n); glow.visible = n > 0.3;
      cm.color.setScalar(mix(1, 0.32, n)); cm.emissiveIntensity = mix(0.55, 0.12, n);
      clouds.forEach((k, i) => (k.position.x += dt * (0.35 + (i % 3) * 0.12)) > 150 && (k.position.x = -150));
      flies.forEach((g) => {
        const { p, l, r } = g.userData, q = t * 0.32 + p;
        g.visible = n < 0.5;
        const h = homeList[Math.round(p / 1.7) % 3]; // the three with grass
        g.position.set(h.x + Math.sin(q * 1.1 + p) * 6 + Math.sin(t * 1.9 + p) * 0.4, 0.75 + Math.sin(t * 1.4 + p) * 0.3 + (p % 1) * 0.8, h.z + Math.cos(q * 0.8 + p * 2) * 6);
        g.rotation.y = q * 2; const f = Math.sin(t * 17 + p) * 0.95; l.rotation.z = f; r.rotation.z = -f;
      });
      if (glow.visible) {
        glows.forEach((g, i) => glowPos.set([g[0] + Math.sin(t * 0.5 + g[3]) * 0.9, g[1] + Math.sin(t * 0.8 + g[3] * 2) * 0.3, g[2] + Math.cos(t * 0.4 + g[3]) * 0.9], i * 3));
        gGeo.attributes.position.needsUpdate = true;
      }
    },
  };
}
