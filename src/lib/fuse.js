import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Turns a group of still, plainly painted parts into a single mesh, which is far quicker to draw.
export function fuse(group, material = null) {
  const parts = group.children.map((m) => {
    m.updateMatrix();
    const g = m.geometry.clone().applyMatrix4(m.matrix), n = g.attributes.position.count, { r, g: gr, b } = m.material.color, col = new Float32Array(n * 3);
    g.deleteAttribute('uv');
    if (!material) { for (let i = 0; i < n; i++) col.set([r, gr, b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
    return g;
  });
  const { castShadow, receiveShadow } = group.children[0];
  const mesh = new THREE.Mesh(mergeGeometries(parts), material ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  Object.assign(mesh, { castShadow, receiveShadow });
  group.clear().add(mesh);
  return group;
}

// The same for still parts of different paints, at any depth: one mesh for each material.
export function fuseByPaint(group) {
  group.updateMatrixWorld(true);
  const home = group.matrixWorld.clone().invert(), sets = new Map();
  group.traverse((m) => {
    if (!m.isMesh || Array.isArray(m.material) || m.children.length) return;
    const key = m.material.uuid + m.castShadow + m.receiveShadow;
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(m);
  });
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const [{ material, castShadow, receiveShadow }] = list;
    const parts = list.map((m) => { m.removeFromParent(); return m.geometry.clone().applyMatrix4(m.matrixWorld.clone().premultiply(home)); });
    group.add(Object.assign(new THREE.Mesh(mergeGeometries(parts), material), { castShadow, receiveShadow }));
  }
  return group;
}
