import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fuse } from './lib/fuse.js';
import { mix } from './lib/sdf.js';

// Trees inside the fence. Giraffes really eat them: a bite takes away the leaves it touches, and they grow back.

const TAU = Math.PI * 2;
const PLACES = [[-10.5, -2.6], [-6.3, -8.7], [1.4, -10.7], [8.2, -6.9], [10.7, 0.6]];
const HIGH = { n: 8, r: 1.15, y: 3.85 }, LOW = { n: 5, r: 0.8, y: 1.75 }; // leafy branch ends for grown-ups and calves

export function createTrees(scene, puff) {
  let seed = 91;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bark = new THREE.MeshStandardMaterial({ color: '#8a6343', roughness: 1 }), leafy = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, side: THREE.DoubleSide }), crown = ['#3f8a35', '#4a963a'].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
  const greens = ['#4f9636', '#69ab42', '#83bf52', '#5b9f3a'].map((c) => new THREE.Color(c));
  const blade = new THREE.OctahedronGeometry(1).scale(0.075, 0.009, 0.034);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), v = new THREE.Vector3();
  const limb = (a, b, sag, r0, r1, out) => {
    const c = new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).add(sag), b), g = new THREE.TubeGeometry(c, 10, 1, 8), p = g.attributes.position, q = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const t = Math.floor(i / 9) / 10;
      c.getPointAt(t, q); v.fromBufferAttribute(p, i).sub(q).multiplyScalar(mix(r0, r1, t)).add(q);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    out.push(g);
  };

  return PLACES.map(([x, z]) => {
    const root = new THREE.Group(), wood = [], leaves = [], spots = { high: [], low: [] }, turn = rnd() * TAU;
    const fork = new THREE.Vector3((rnd() - 0.5) * 0.24, 2.75, (rnd() - 0.5) * 0.24), foot = new THREE.Vector3(0, -0.15, 0);
    limb(foot, fork, new THREE.Vector3(0.08, 0, 0.06), 0.19, 0.115, wood);
    const leaf = (cx, cy, cz, rx, ry, rz, low = -1) => {
      const a = rnd() * TAU, u = low + rnd() * (1 - low), k = Math.sqrt(1 - u * u), r = 0.45 + 0.6 * Math.sqrt(rnd());
      leaves.push({ p: new THREE.Vector3(cx + Math.cos(a) * k * rx * r, cy + u * ry * r, cz + Math.sin(a) * k * rz * r), q: new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 1.5, rnd() * TAU, (rnd() - 0.5) * 1.5)), size: 0.75 + rnd() * 0.65, s: 1, gone: 0 });
    };
    for (const [kind, { n, r, y }] of [['high', HIGH], ['low', LOW]]) for (let i = 0; i < n; i++) {
      const a = turn + ((i + (rnd() - 0.5) * 0.25) / n) * TAU, high = kind === 'high', tip = new THREE.Vector3(Math.cos(a) * r, y + (rnd() - 0.5) * 0.16, Math.sin(a) * r);
      limb(high ? fork : new THREE.Vector3(0.02, 1.15 + rnd() * 0.3, 0.02), tip, new THREE.Vector3(0, high ? 0.3 : 0.05, 0), high ? 0.06 : 0.038, 0.012, wood);
      for (let k = 0; k < (high ? 125 : 75); k++) leaf(tip.x, tip.y, tip.z, high ? 0.4 : 0.25, high ? 0.28 : 0.2, high ? 0.4 : 0.25);
      spots[kind].push({ a, r, y: tip.y });
    }
    // the shady top
    const shady = new THREE.Group(); root.add(shady);
    [[0, 4.9, 0, 1.25, 0.5], [0.65, 4.65, 0.35, 0.75, 0.36], [-0.6, 4.7, 0.4, 0.75, 0.36], [0, 4.65, -0.7, 0.8, 0.36]].forEach(([px, py, pz, s, h], i) => {
      const m = new THREE.Mesh(puff, crown[i % 2]);
      m.position.set(px, py, pz); m.scale.set(s, h, s); m.rotation.y = rnd() * TAU; m.castShadow = m.receiveShadow = true; shady.add(m);
      for (let k = 0; k < 260 * s; k++) leaf(px, py, pz, s * 1.02, h * 1.05, s * 1.02, -0.35);
    });
    fuse(shady);
    const trunk = new THREE.Mesh(mergeGeometries(wood), bark);
    trunk.castShadow = trunk.receiveShadow = true;
    const mesh = new THREE.InstancedMesh(blade, leafy, leaves.length);
    mesh.castShadow = mesh.receiveShadow = true;
    const put = (l, i) => mesh.setMatrixAt(i, M.compose(l.p, l.q, S.setScalar(Math.max(1e-4, l.s * l.size))));
    leaves.forEach((l, i) => { put(l, i); mesh.setColorAt(i, greens[i % 4]); });
    root.add(trunk, mesh);
    root.position.set(x, 0, z);
    scene.add(root);
    let shaking = 0;
    return {
      root, radius: 0.3, tree: true, spots, state: { mode: 'tree' },
      // take the leaves within r of a point in the world
      bite(at, r) {
        v.copy(at).sub(root.position); shaking = 0.8;
        for (const l of leaves) if (!l.gone && l.p.distanceTo(v) < r && rnd() < 0.75) l.gone = 22 + rnd() * 14;
      },
      update(dt, t) {
        shaking = Math.max(0, shaking - dt);
        root.rotation.z = Math.sin(t * 28) * 0.009 * shaking + Math.sin(t * 0.8 + x) * 0.004;
        let changed = false;
        leaves.forEach((l, i) => {
          if (!l.gone && l.s === 1) return;
          l.gone = Math.max(0, l.gone - dt);
          l.s = l.gone ? Math.max(0, l.s - dt * 7) : Math.min(1, l.s + dt * 0.25);
          put(l, i); changed = true;
        });
        if (changed) mesh.instanceMatrix.needsUpdate = true;
      },
    };
  });
}
