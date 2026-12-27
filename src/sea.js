import * as THREE from 'three';

// Everything inside the big tank is seen through water. This works out how much water lies between the eye and each
// point, from any side, from above or from inside, and tints it; and it lets the sunlight ripple over sand and backs.

export const sea = {
  uTank: { value: new THREE.Vector4(0, 0, 1, 0) }, // x, z, radius, height of the water
  uSeaTime: { value: 0 }, uSeaLight: { value: 1 },
};

export const seaCode = `
  uniform vec4 uTank; uniform float uSeaTime, uSeaLight;
  vec3 seaDeep(float y) { float h = clamp(y / uTank.w, 0., 1.); return mix(vec3(.008, .10, .215), vec3(.045, .43, .60), h * h * .75 + h * .25) * uSeaLight; }
  float seaRipple(vec2 p) {
    float t = uSeaTime;
    float a = sin(p.x * 1.7 + t + sin(p.y * 2.1 + t * .7) * 1.3), b = sin(p.y * 1.9 - t * .8 + sin(p.x * 1.6 - t * .6) * 1.4), c = sin((p.x + p.y) * 1.3 + t * .5);
    return pow(1. - abs(a + b + c) / 3., 5.);
  }
  // metres of water between the eye and p
  float seaPath(vec3 p) {
    if (p.y > uTank.w + .02) return 0.;
    vec3 v = p - cameraPosition; float enter = 0.;
    vec2 o = cameraPosition.xz - uTank.xy; float c = dot(o, o) - uTank.z * uTank.z;
    if (c > 0.) { float a = dot(v.xz, v.xz), b = dot(o, v.xz), d = b * b - a * c; enter = d > 0. ? max(0., (-b - sqrt(d)) / a) : 1.; }
    if (cameraPosition.y > uTank.w) enter = max(enter, (cameraPosition.y - uTank.w) / max(cameraPosition.y - p.y, .001));
    return max(0., 1. - enter) * length(v);
  }
  vec3 seaTint(vec3 c, vec3 p, float up) {
    if (p.y > uTank.w + .02) return c;
    float len = seaPath(p), down = uTank.w - p.y;
    c *= 1. + seaRipple(p.xz) * max(up, 0.) * 1.1 * uSeaLight;
    c *= exp(-vec3(.078, .024, .015) * (len * .75 + down * .35)); // red goes first
    return mix(seaDeep(p.y), c, exp(-.032 * len));
  }`;

// Makes any lit material belong in the water. Call it after setting onBeforeCompile.
export function wet(material) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r);
    Object.assign(s.uniforms, sea);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSea;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 sea4 = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          sea4 = instanceMatrix * sea4;
        #endif
        vSea = (modelMatrix * sea4).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSea;${seaCode}`)
      // light from below comes off pale sand, not off the grass
      .replace('#include <lights_pars_begin>', '#include <lights_pars_begin>\n#if NUM_HEMI_LIGHTS > 0\nHemisphereLight seaHemi(HemisphereLight h) { h.skyColor *= 1.12; h.groundColor = vec3(.74, .86, .86) * mix(.5, 1.35, uSeaLight); return h; }\n#endif')
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('hemisphereLights[ i ]', 'seaHemi( hemisphereLights[ i ] )'))
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = seaTint(gl_FragColor.rgb, vSea, dot(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)));');
  };
  material.customProgramCacheKey = () => key + 'wet';
  return material;
}
export const seaPaint = (options) => wet(new THREE.MeshLambertMaterial(options));
