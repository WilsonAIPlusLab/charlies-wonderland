import * as THREE from 'three';

// Fences, signs and tall plants between the camera and the chosen animals melt away, so they never hide them.
// xyz: an animal, w: its size (0: nobody).
export const peek = [new THREE.Vector4(), new THREE.Vector4()];

export function melt(material) {
  material.onBeforeCompile = (s) => {
    s.uniforms.uPeek = { value: peek };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 at4 = vec4(position, 1.);
        #ifdef USE_INSTANCING
          at4 = instanceMatrix * at4;
        #endif
        vAt = (modelMatrix * at4).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform vec4 uPeek[2];')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        for (int i = 0; i < 2; i++) {
          vec3 line = uPeek[i].xyz - cameraPosition, here = vAt - cameraPosition;
          float len = max(length(line), .01), along = dot(here, line) / len, wide = uPeek[i].w * clamp(along / len, 0., 1.);
          float off = length(here - line * along / len);
          float dots = fract(52.9829 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711, .00584))));
          if (uPeek[i].w > 0. && along > 0. && along < len && off < wide * (1. + .25 * dots)) discard;
        }`);
  };
  return material;
}
