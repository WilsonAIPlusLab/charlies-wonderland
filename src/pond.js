import * as THREE from 'three';
import { fuse } from './lib/fuse.js';
import { melt } from './peek.js';
import { mix } from './lib/sdf.js';
import { bedOf, shoreDist } from './homes.js';

// A waterhole: its shape, its water, and everything that splashes. Each home has one.

const TAU = Math.PI * 2;

const RINGS = 16, DROPS = 260;

// `hill`: extra height of the ground around it.
export function createPond(scene, plan, hill = () => 0) {
  const POND = { ...plan, level: -0.08 }, pondDist = (x, z) => shoreDist(POND, x, z), pondBed = (x, z) => bedOf(POND, x, z) + hill(x, z);
  const rings = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, 99, 0)); // x, z, age, strength
  const u = { uTime: { value: 0 }, uRing: { value: rings }, uPond: { value: new THREE.Vector4(POND.x, POND.z, POND.wide, POND.r) } };

  /* water */
  const material = new THREE.MeshStandardMaterial({ color: '#35aecb', roughness: 0.16, transparent: true });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vW; uniform float uTime; uniform vec4 uPond; uniform vec4 uRing[${RINGS}];`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float pd = length((vW - uPond.xy) / vec2(uPond.z, 1.)) - uPond.w;
        vec2 slope = vec2(cos(vW.x * 3.1 + uTime * 1.1 + sin(vW.y * 2.3 + uTime * .7)), cos(vW.y * 3.7 - uTime * .9 + sin(vW.x * 1.9 - uTime * .6))) * .045;
        float crest = 0.;
        for (int i = 0; i < ${RINGS}; i++) {
          vec4 q = uRing[i];
          if (q.z > 2.4) continue;
          vec2 d = vW - q.xy; float r = length(d), k = (r - .25 - q.z * 1.25) / .13;
          float w = exp(-k * k) * q.w * (1. - q.z / 2.4) ;
          slope += d / max(r, .05) * k * w * .35; crest += w;
        }
        float lap = smoothstep(.12, 0., abs(pd + .2 + .05 * sin(uTime * 1.3 + vW.x * 2.) + .04 * sin(vW.y * 3.)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .30, .47), smoothstep(-.6, -2.8, pd) * .6);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.85, .97, 1.), clamp(crest * .55 + lap * .4, 0., .8));
        diffuseColor.a = clamp(mix(.4, .8, smoothstep(0., -1.7, pd)) + crest * .3 + lap * .2, 0., .95);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(-slope.x, 1., -slope.y, 0.)).xyz);');
  };
  const water = new THREE.Mesh(new THREE.CircleGeometry(POND.r + 0.5, 64).rotateX(-Math.PI / 2).scale(POND.wide, 1, 1), material);
  water.position.set(POND.x, POND.level, POND.z);
  water.receiveShadow = true;
  scene.add(water);

  /* lily pads and reeds along the far shore */
  const at = (a, out) => [POND.x + Math.cos(a) * (POND.r + out) * POND.wide, POND.z + Math.sin(a) * (POND.r + out)];
  const leaf = new THREE.MeshStandardMaterial({ color: '#4f9a3c', roughness: 0.7, side: THREE.DoubleSide });
  const pads = POND.pads.map(([a, s], i) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(s, 24, 0.25, TAU - 0.5).rotateX(-Math.PI / 2), leaf);
    const [x, z] = at(a, -0.65 - (i % 2) * 0.3);
    m.position.set(x, POND.level + 0.015, z); m.rotation.y = i * 2.1; m.receiveShadow = true;
    const petals = new THREE.Group();
    if (i % 3 === 0) for (let k = 0; k < 8; k++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.055, 0.02, 0.026).translate(0.05, 0, 0).rotateZ(0.6), new THREE.MeshStandardMaterial({ color: '#ffb3cf', roughness: 0.6 }));
      p.rotation.y = (k / 8) * TAU; p.position.y = 0.02; petals.add(p);
    }
    if (petals.children.length) m.add(fuse(petals, petals.children[0].material));
    scene.add(m);
    return m;
  });
  const stem = melt(new THREE.MeshStandardMaterial({ color: '#6f9a3e', roughness: 0.9 })), brown = melt(new THREE.MeshStandardMaterial({ color: '#7a4a28', roughness: 1 }));
  const reeds = [];
  for (const a0 of POND.reeds) for (let i = 0; i < 9; i++) {
    const [x, z] = at(a0 + Math.sin(i * 5.1) * 0.12, -0.1 + Math.cos(i * 3.7) * 0.18), h = 0.6 + 0.35 * Math.abs(Math.sin(i * 2.3));
    reeds.push({ at: new THREE.Vector3(x, pondBed(x, z), z), h, plume: i % 2, x: Math.cos(i * 4) * 0.12, z: Math.sin(i * 4) * 0.12, p: i });
  }
  // all the stems are drawn in one go, and all the plumes in another
  const bunch = (geometry, material, list) => {
    const m = new THREE.InstancedMesh(geometry, material, list.length); m.castShadow = true;
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(POND.x, 0, POND.z), POND.r * Math.max(1, POND.wide) + 2);
    scene.add(m); return [m, list];
  };
  const bunches = [bunch(new THREE.CylinderGeometry(0.006, 0.013, 1, 5).translate(0, 0.5, 0), stem, reeds), bunch(new THREE.CapsuleGeometry(0.024, 0.1, 4, 8), brown, reeds.filter((r) => r.plume))];
  const reedAt = new THREE.Object3D();

  /* flying drops */
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.036, 8, 6), new THREE.MeshStandardMaterial({ color: '#a5e6ff', emissive: '#3aa6d8', emissiveIntensity: 0.3, roughness: 0.1, transparent: true, opacity: 0.9 }), DROPS);
  drops.frustumCulled = false; drops.visible = false;
  scene.add(drops);
  const list = Array.from({ length: DROPS }, () => ({ live: false, s: 1, p: new THREE.Vector3(), v: new THREE.Vector3() }));
  const m4 = new THREE.Matrix4();
  let nextDrop = 0, nextRing = 0;

  const ring = (x, z, strength = 0.5) => { if (pondDist(x, z) < 0.3) rings[nextRing++ % RINGS].set(x, z, 0, strength); };
  const splash = (x, z, power = 1) => {
    if (pondDist(x, z) > 0.2) return;
    ring(x, z, Math.min(1, 0.4 + power * 0.5));
    for (let n = Math.ceil(power * 34); n > 0; n--) {
      const d = list[nextDrop++ % DROPS], a = Math.random() * TAU, out = Math.random();
      d.live = true; d.s = 0.6 + Math.random() * 0.8;
      d.p.set(x + Math.cos(a) * 0.45 * power ** 0.5, POND.level, z + Math.sin(a) * 0.45 * power ** 0.5);
      d.v.set(Math.cos(a) * out * 2.1 * power ** 0.5, (1.4 + Math.random() * 2.6) * power ** 0.5, Math.sin(a) * out * 2.1 * power ** 0.5);
    }
  };

  return {
    ...POND, dist: pondDist, bed: pondBed, ring, splash,
    // The spot `out` metres from the shore, in the direction of (x, z).
    shore(x, z, out) {
      const dx = (x - POND.x) / POND.wide, dz = z - POND.z, l = Math.hypot(dx, dz) || 1, r = POND.r + out;
      return [POND.x + (dx / l || (l === 1 && !dz ? 1 : 0)) * r * POND.wide, POND.z + (dz / l) * r];
    },
    update(dt, t) {
      u.uTime.value = t;
      for (const r of rings) r.z += dt;
      pads.forEach((p, i) => { p.position.y = POND.level + 0.015 + Math.sin(t * 1.2 + i) * 0.006; p.rotation.y += Math.sin(t * 0.3 + i) * 0.0006; });
      bunches.forEach(([m, list], plumes) => {
        list.forEach(({ at, h, x, z, p }, i) => {
          reedAt.position.copy(at); reedAt.rotation.set(z + Math.sin(t * 1.4 + p) * 0.03, 0, x + Math.sin(t * 1.1 + p) * 0.05); reedAt.scale.set(1, plumes ? 1 : h, 1);
          if (plumes) reedAt.translateY(h);
          reedAt.updateMatrix(); m.setMatrixAt(i, reedAt.matrix);
        });
        m.instanceMatrix.needsUpdate = true;
      });
      let any = false;
      list.forEach((d, i) => {
        if (d.live) {
          d.v.y -= 9 * dt; d.p.addScaledVector(d.v, dt);
          if (d.p.y < Math.max(POND.level, pondBed(d.p.x, d.p.z))) d.live = false; else any = true;
        }
        const s = d.live ? d.s : 0;
        drops.setMatrixAt(i, m4.makeScale(s, s * mix(1, 1.4, Math.min(1, Math.abs(d.v.y) / 4)), s).setPosition(d.p));
      });
      if (any || drops.visible) drops.instanceMatrix.needsUpdate = true;
      drops.visible = any;
    },
  };
}
