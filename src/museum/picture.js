import * as THREE from 'three';

/*
 * How the picture is made. On a fast machine the scene is first drawn to one side, soft shade is added where things touch
 * or fold (from the depth of the picture), and the result is put on the screen. Otherwise it is drawn straight to the screen.
 */
const PLAIN = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }';
const DEPTH = `
  uniform sampler2D tDepth; uniform vec4 lens; uniform vec2 deep, texel; varying vec2 vUv;
  float far(vec2 uv) { return deep.x / (texture2D(tDepth, uv).r * 2.0 - 1.0 - deep.y); } // distance from the eye
  vec3 spot(vec2 uv) { float z = far(uv); return vec3((uv * 2.0 - 1.0 + lens.zw) * lens.xy * z, -z); }`;

// a studio backdrop: light falls on the wall behind the exhibit and fades towards the edges
export function backdrop() {
  const color = new THREE.Color('#fff'), glow = { value: 1 };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { color: { value: color }, glow }, vertexShader: PLAIN,
    fragmentShader: `uniform vec3 color; uniform float glow; varying vec2 vUv;
      void main() { vec2 p = (vUv - vec2(0.5, 0.56)) * vec2(1.0, 1.15); float r = dot(p, p);
        vec3 c = mix(color, vec3(1.0), 0.34 * glow * exp(-r * 7.0)); c *= 1.0 - (0.10 + 0.22 * glow) * smoothstep(0.05, 0.62, r);
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
        gl_FragColor = vec4(c, 1.0); 
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  m.renderOrder = -1000; m.frustumCulled = false; m.raycast = () => {};
  return { mesh: m, color, glow };
}

// light for shiny things to reflect: big soft lamps in a pale room
export function studio(renderer) {
  const s = new THREE.Scene(), lamp = (w, h, x, y, z, power, color = '#ffffff') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying float h; void main() { h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float h; void main() { gl_FragColor = vec4(mix(vec3(0.34, 0.30, 0.27), vec3(0.72, 0.78, 0.88), smoothstep(-0.35, 0.7, h)), 1.0); }' })));
  lamp(7, 5, -7, 9, 6, 9, '#fff4e2'); lamp(4, 7, 10, 4, 3, 4, '#e4efff'); lamp(12, 2, 0, 8, -9, 5); lamp(1.2, 6, -10, 3, -3, 6);
  const p = new THREE.PMREMGenerator(renderer), map = p.fromScene(s, 0.02).texture; p.dispose(); return map;
}

export function createPicture(renderer, scene, camera, rich) {
  if (!rich) return { rich: false, render: () => renderer.render(scene, camera), size() {}, simple() {} };
  const full = new THREE.WebGLRenderTarget(4, 4, { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) });
  const half = new THREE.WebGLRenderTarget(2, 2, { format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false });
  const texel = new THREE.Vector2(), lens = new THREE.Vector4(), deep = new THREE.Vector2(), shared = { tDepth: { value: full.depthTexture }, lens: { value: lens }, deep: { value: deep }, texel: { value: texel } };
  const shade = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...shared, zoom: { value: 1 } }, vertexShader: PLAIN, fragmentShader: `${DEPTH}
    uniform float zoom;
    void main() {
      if (texture2D(tDepth, vUv).r > 0.9999) { gl_FragColor = vec4(1.0, 100.0, 0.0, 1.0); return; }
      vec3 p = spot(vUv), n;
      vec3 l = spot(vUv - vec2(texel.x, 0.0)), r = spot(vUv + vec2(texel.x, 0.0)), d = spot(vUv - vec2(0.0, texel.y)), u = spot(vUv + vec2(0.0, texel.y));
      n = normalize(cross(abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, abs(d.z - p.z) < abs(u.z - p.z) ? p - d : u - p));
      float turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), sum = 0.0;
      const float R = 0.26;
      for (int i = 0; i < 8; i++) {
        float k = (float(i) + 0.5) / 8.0, a = turn + float(i) * 2.39996; vec2 o = vec2(cos(a), sin(a)) * k * R * zoom / -p.z; o.x *= texel.x / texel.y;
        vec3 v = spot(vUv + o) - p; float q = dot(v, v);
        sum += max(0.0, dot(v, n) - 0.006 + p.z * 0.0006) / (q + 0.0008) * max(0.0, 1.0 - q / (R * R)) * k;
      }
      gl_FragColor = vec4(clamp(1.0 - sum * 0.096, 0.0, 1.0), -p.z, 0.0, 1.0);
    }` });
  const finish = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...shared, tColor: { value: full.texture }, tShade: { value: half.texture } }, vertexShader: PLAIN, fragmentShader: `
    uniform sampler2D tColor, tShade; ${DEPTH}
    void main() {
      float z = far(vUv), sum = 0.0, all = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 t = texture2D(tShade, vUv + (vec2(x, y) * 2.6 + 0.4) * texel).rg; float w = exp(-abs(t.g - z) * 12.0) + 0.0001; sum += t.r * w; all += w; }
      float a = sum / all; // shade is a little warm, never quite black
      gl_FragColor = vec4(texture2D(tColor, vUv).rgb * mix(vec3(0.20, 0.13, 0.15), vec3(1.0), a), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shade), lone = new THREE.Scene(), eye = new THREE.Camera(); quad.frustumCulled = false; lone.add(quad);
  const v = new THREE.Vector2(); let on = true;
  return {
    get rich() { return on; }, simple() { on = false; full.dispose(); half.dispose(); },
    size() { renderer.getDrawingBufferSize(v); full.setSize(v.x, v.y); half.setSize(v.x >> 1, v.y >> 1); texel.set(1 / v.x, 1 / v.y); },
    render() {
      if (!on) return renderer.render(scene, camera);
      const auto = renderer.shadowMap.autoUpdate;
      renderer.setRenderTarget(full); renderer.render(scene, camera); const info = { ...renderer.info.render };
      renderer.shadowMap.autoUpdate = false; const e = camera.projectionMatrix.elements; lens.set(1 / e[0], 1 / e[5], e[8], e[9]); deep.set(e[14], e[10]); shade.uniforms.zoom.value = e[5] / 2;
      quad.material = shade; renderer.setRenderTarget(half); renderer.render(lone, eye);
      quad.material = finish; renderer.setRenderTarget(null); renderer.render(lone, eye); renderer.shadowMap.autoUpdate = auto; this.info = info;
    },
  };
}
