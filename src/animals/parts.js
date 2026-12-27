import * as THREE from 'three';
import { meshSDF } from '../lib/sdf.js';

// Small pieces that several thick-skinned animals share.

// Meshes a shape so it can be attached to a bone.
export function sculpt(shape, from, to, detail) {
  const { positions, normals, index } = meshSDF(shape, from, to, detail);
  const g = new THREE.BufferGeometry();
  g.setIndex([...index]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return g;
}

// Rounded toenails round the front of each foot.
export function toenails(attach, front, hind, { count, reach, size }) {
  for (const [bone, P] of [['f3', front], ['h4', hind]])
    for (const s of [1, -1]) for (let i = 0; i < count; i++) {
      const a = (i - (count - 1) / 2) * (1.5 / count);
      const g = new THREE.SphereGeometry(1, 12, 10).scale(size * 0.45, size, size * 0.95).rotateY(-a)
        .translate(P[0] + Math.cos(a) * reach, size * 1.1, s * P[2] + Math.sin(a) * reach * 0.95);
      attach(g, bone + (s > 0 ? 'R' : 'L'), () => ({ pale: 0.8 }));
    }
}

// A horn or tusk: a tube along `points` that narrows to a tip.
export function horn(points, radius, material) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(c, 24, 1, 16), p = g.attributes.position, q = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 17) / 24;
    c.getPointAt(t, q);
    v.fromBufferAttribute(p, i).sub(q).multiplyScalar(radius * (1.001 - t) ** 0.7).add(q);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.castShadow = true;
  return m;
}
