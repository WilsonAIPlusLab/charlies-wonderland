import * as THREE from 'three';
import { melt } from './peek.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HOMES, homeList, rockHeight } from './homes.js';
import { clamp, mix, smoothstep } from './lib/sdf.js';

// Lion Rocks: the flat sunny rock the lions climb, and the boulders behind it.

const TAU = Math.PI * 2;

export function createRocks(scene, noise) {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const { rock: R, x: X, z: Z } = HOMES.rocks;
  const pale = new THREE.Color('#d8b48c'), warm = new THREE.Color('#b98a64'), dark = new THREE.Color('#7d5a45'), c = new THREE.Color();
  // sun-warmed granite: pale on top, darker below, with soft bands and cracks
  const paint = (x, y, z, up) => {
    const band = noise(x * 0.7 + y * 2.4, z * 0.7 + 5), crack = smoothstep(0.05, 0, Math.abs(noise(x * 1.4 + 11, z * 1.4 + y * 1.4) - 0.5));
    return c.copy(warm).lerp(pale, clamp(up * 0.75 + (band - 0.5) * 0.7, 0, 1)).lerp(dark, crack * 0.45);
  };
  const stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });

  /* a boulder: a ball sliced by flat planes */
  const boulder = (px, py, pz, sx, sy, sz, into) => {
    const cuts = Array.from({ length: 15 }, () => [new THREE.Vector3().setFromSphericalCoords(Math.acos(1 - 2 * rnd()), rnd() * TAU), 0.74 + rnd() * 0.2]);
    cuts.push([new THREE.Vector3(0.1, 1, 0.05).normalize(), 0.8]);
    const g = new THREE.SphereGeometry(1, into ? 14 : 40, into ? 9 : 26), p = g.attributes.position, v = new THREE.Vector3(), col = [];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      let r = 1;
      for (const [n, d] of cuts) { const k = v.dot(n); if (k > 0.01) r = Math.min(r, d / k); }
      r *= 1 + (noise(v.x * 4 + px, v.y * 4 + v.z * 4) - 0.5) * 0.05;
      p.setXYZ(i, v.x * r * sx, v.y * r * sy, v.z * r * sz);
    }
    g.computeVertexNormals();
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { paint(p.getX(i) + px, p.getY(i), p.getZ(i) + pz, n.getY(i)); c.multiplyScalar(mix(0.72, 1, smoothstep(-0.4 * sy, 0.5 * sy, p.getY(i)))); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (into) return into.push(g.rotateY(rnd() * TAU).translate(px, py, pz));
    const m = new THREE.Mesh(g, stone), root = new THREE.Group();
    m.castShadow = m.receiveShadow = true; m.rotation.y = rnd() * TAU; root.add(m); root.position.set(px, py, pz); scene.add(root);
    return root;
  };

  /* the climbing rock follows the same height the animals stand on */
  const climb = (R, size, n) => {
  const g = new THREE.PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + R.x, z = p.getZ(i) + R.z, h = rockHeight(x, z), ledge = (noise(x * 1.3, z * 1.3) - 0.5) * 0.09 * smoothstep(0.05, 0.4, h) * smoothstep(R.top, R.top * 0.7, h);
    p.setXYZ(i, x, h + ledge - 0.07 * smoothstep(0.16, 0.02, h + (noise(x * 2, z * 2) - 0.5) * 0.12) + 0.012, z);
  }
  g.computeVertexNormals();
  for (let i = 0; i < p.count; i++) { paint(p.getX(i), p.getY(i), p.getZ(i), smoothstep(0.75, 1, g.attributes.normal.getY(i))); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const top = new THREE.Mesh(g, stone); top.receiveShadow = top.castShadow = true; scene.add(top);
  };
  climb(R, 10.4, 110); climb(HOMES.rocks.lookout, 3.1, 44);

  const big = [[-6.6, -5.3, 1.2, 1.35, 1.15], [-4.3, -7.1, 1.6, 2.1, 1.35], [-1.2, -8.2, 1.7, 1.55, 1.2], [2.0, -7.9, 1.5, 2.5, 1.35], [4.9, -6.3, 1.45, 1.4, 1.2], [6.8, -4.1, 0.85, 0.8, 0.8]].map(([x, z, sx, sy, sz]) => ({
    root: boulder(X + x, sy * 0.35, Z + z, sx, sy, sz), radius: Math.max(sx, sz) * 0.95, tree: true, state: { mode: 'tree' },
  }));
  boulder(X - 1.5, 2.35, Z - 8.1, 0.95, 0.6, 0.8); boulder(X + 2.1, 3.2, Z - 7.9, 0.75, 0.5, 0.7);
  // small stones round its foot
  const small = [];
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU, r = R.foot - 0.4 + rnd() * 0.7, s = 0.12 + rnd() * 0.22;
    boulder(R.x + Math.cos(a) * r, s * 0.2, R.z + Math.sin(a) * r, s * 1.3, s * 0.8, s, small);
  }
  const stones = new THREE.Mesh(mergeGeometries(small), stone); stones.castShadow = stones.receiveShadow = true; scene.add(stones);
  return big;
}

/* papyrus: tall green mops along the far bank of the wetland */
export function createPapyrus(scene, bed) {
  const P = HOMES.wetland.pond, bv = [], n = [], idx = [];
  const spike = (a, b, w) => { const k = bv.length / 3, s = new THREE.Vector3(b.z - a.z, 0, a.x - b.x); if (s.length() < 1e-3) s.set(1, 0, 0); s.setLength(w); bv.push(a.x - s.x, a.y, a.z - s.z, a.x + s.x, a.y, a.z + s.z, b.x, b.y, b.z); for (let q = 0; q < 3; q++) n.push(0, 1, 0.2); idx.push(k, k + 1, k + 2); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  spike(V(0, 0, 0), V(0.02, 1.02, 0), 0.024); spike(V(0, 0, 0), V(0, 1.02, 0.03), 0.024);
  for (let i = 0; i < 60; i++) { const a = i * 2.4, r = 0.12 + 0.2 * ((i * 0.37) % 1); spike(V(0, 1, 0), V(Math.cos(a) * r, 1.24 - r * 1.0, Math.sin(a) * r), 0.013); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(bv, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(idx);
  const count = 84, m = new THREE.InstancedMesh(g, melt(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), count), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const a = 3.3 + (Math.floor(i / 12) / 6) * 2.75 + Math.sin(i * 5.3) * 0.13, out = 0.15 + Math.cos(i * 3.1) * 0.45, x = P.x + Math.cos(a) * (P.r + out) * P.wide, z = P.z + Math.sin(a) * (P.r + out);
    const s = 1.1 + 0.75 * Math.abs(Math.sin(i * 2.7));
    o.position.set(x, bed(x, z), z); o.rotation.set(Math.sin(i * 4.1) * 0.09, i * 1.7, Math.cos(i * 3.3) * 0.09); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setHSL(0.27 + 0.03 * Math.sin(i), 0.5, 0.36 + 0.08 * Math.sin(i * 1.9)));
  }
  m.castShadow = true; scene.add(m);
}

export const homeSigns = (sign) => homeList.forEach((h) => { const [x, z, turn] = { savanna: [-5.2, 14.75, -0.1], wetland: [8.2, 35.3, -0.25], rocks: [-7.8, 33.4, 0.25], aquarium: [16.9, -2.2, -0.35] }[h.id]; sign(h.name, x, z, turn); });
