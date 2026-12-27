import * as THREE from 'three';
import { box, mesh, metal, narrator, table, touchBox, wood } from './things.js';

// Day and night. The sun stays still and the Earth turns, west to east, on its real tilt (23.4 degrees). The picture beside it shows
// the sky at the little house, worked out from where the house really is: the sun comes up in the east (left, as you look south),
// crosses the sky and goes down in the west. The time of year here is an equinox, when day and night are equally long.
const TOP = 0.7, R = 0.74, GLOBE = new THREE.Vector3(-0.28, TOP + 1.12, 0), PIC = new THREE.Vector3(1.32, TOP + 1.12, 0.05), RAD = Math.PI / 180, TAU = Math.PI * 2, S = THREE.MathUtils.smoothstep;
const SUN = new THREE.Vector3(-1, 0, 0.42).normalize(), LAT = 38 * RAD, LON = -97 * RAD, NOON = Math.atan2(-SUN.z, SUN.x) - LON, Y = new THREE.Vector3(0, 1, 0), DAWN_AT = NOON - Math.PI / 2;
const AXIS = new THREE.Vector3(0.42, 0, 1).normalize().multiplyScalar(Math.sin(23.4 * RAD)).setY(Math.cos(23.4 * RAD)), TILT = new THREE.Quaternion().setFromUnitVectors(Y, AXIS);
// coastlines as longitude, latitude pairs
const LAND = [
  /* North and Central America */ [-168,66,-162,70,-156,71,-141,70,-128,70,-115,68,-108,68,-95,72,-94,69,-88,68,-82,69,-81,67,-87,65,-94,61,-94,58,-88,57,-82,55,-80,51,-79,55,-77,57,-78,62,-73,62,-69,59,-65,60,-61,56,-56,52,-60,50,-66,50,-70,47,-65,49,-64,46,-61,46,-66,44,-70,43.5,-70,42,-74,40.5,-76,37,-76,35,-81,31.5,-80,27,-80.5,25,-82.5,28,-84,30,-89,30,-94,29.5,-97.5,27,-97.5,22,-95,18.5,-91,18.5,-90,21,-87,21.5,-88,16,-83.5,15,-83.5,11,-80,9,-77.5,8.5,-78,7.5,-81,7.5,-84,9,-87.5,13,-94,16,-102,18,-106,21.5,-109,25.5,-113,31,-114.5,31.5,-111,26,-109.8,23,-112,25,-115,29,-117,32.5,-120.5,34.5,-124,40,-124.5,47,-123,49,-128,51,-131,55,-138,59,-147,61,-152,59.5,-158,56.5,-164,54.8,-158,58.5,-165,61,-161,64.5],
  [-122,72,-115,73.5,-105,73,-100,70,-112,68.8,-117,70], [-86,73,-78,73,-68,68,-62,66,-66,62.5,-73,65,-78,70], [-95,76,-80,76,-62,82.5,-75,83,-92,81], [-59.3,47.8,-55.5,51.5,-53,47], [-85,22,-80,23,-74.5,20,-77.5,20], [-74.3,18.3,-72,20,-68.5,18.6],
  /* Greenland */ [-73,78,-60,82,-32,83.5,-18,80,-20,74,-23,70,-32,68,-40,65,-43,60,-48,61,-53,66,-54,70,-59,75.5,-68,76],
  /* South America */ [-77.5,8.5,-72,12,-62,10.7,-57,6,-51,4.5,-50,0,-44,-2.5,-38.5,-3.7,-35,-6,-35,-9,-39,-13,-39.5,-19,-42,-23,-48,-25.5,-49,-29,-54,-34,-58,-34.5,-57,-37,-62,-39,-65,-41,-65.5,-45,-69,-50.5,-68,-53,-66,-55,-71,-54,-75,-50,-74,-43,-73,-37,-71,-30,-70.3,-18.5,-76,-14,-81,-6,-80,-2.5,-80,1,-77.5,4],
  /* Africa */ [-6,35.8,0,36,10,37.3,11,34,15,32.3,20,31,23,32.7,29,31,32.5,31,34.5,28,37,21,39.5,15.5,43,11.7,51,12,48,5,41,-2,39,-7,40.5,-12,40.5,-15.5,35,-20,35.5,-24,32.8,-26,32,-29,27,-33.6,19.5,-34.8,18.3,-32.5,15,-27,12,-17,13.5,-10,9,-2,9.5,4,4.5,6.3,-3,5,-8,4.4,-13,8.5,-17,13,-16.5,20,-14,26,-10,30],
  [49.3,-12,50.4,-15.5,47,-25,44,-24,44,-17],
  /* Europe and Asia */ [-9,37,-9,43.3,-2,43.4,-1.2,46,-4.7,48.4,2,51,5,53.5,8.5,54,8.2,57,10.5,57.5,10.8,54.2,19,54.4,21,57.3,24,57,23.5,59.2,30,60,22,60.3,21.3,63,25.3,65,22,65.8,17.2,61.5,18.8,60,16.5,56.3,12.7,55.5,11,59,7,58,5,61,12,66,19,70,26,71,40,67.5,33,66.7,37,64,40,64.7,44,66.2,44,68.3,54,68.5,60,69.5,68,68.5,68,72.5,73,71,74,68,80,73,95,76,104,77.7,113,74,128,73,140,72.7,160,70,170,70,180,68.8,180,65,177,62.5,170,60,163,59.5,162,56,156.7,51,155.7,57,163,61.5,156,61.5,151,59.3,142,59.2,135,54.6,140,53,140,48,135,43.5,130.5,42.5,127.5,39.7,129.3,37,129,35,126.4,34.5,126,37.6,124,39.8,121,39,118,39,121,37.3,119.3,35,122,31,121,28,117,23.7,110,21,108,21.5,106,19,109,13,109,11.5,105,8.7,104.8,10.5,100.5,13.5,99.2,10,103.3,4,104,1.4,101,3,98.5,8,97.5,16.5,94.3,16,92,21,88,21.8,82,16.7,80,13,79.8,10,77.5,8,74,14.5,72.7,21,70,21,67,24.8,57,26.7,51,28,48,30,50,26.5,51.5,25,54,24.2,56.2,26,59.8,22.4,55,17,45,13,42.7,16,39,21,35,28,34.3,31.5,36,36.5,30.5,36.5,27,37,26.5,40,31,41.3,41.5,41.5,37,45,39,47,33,46,31,46.6,28,43.5,28.7,41.2,24,40.7,24,38,22.5,36.6,19.4,41,13.5,45.6,12.4,44.2,16,41.8,18.5,40,16.6,39.8,16,38,12,42,8.7,44.4,3.2,43.2,3,41.7,-0.3,39,-2,36.8,-5.5,36],
  [-5.5,50,1.4,51.2,0.3,53,-2,56,-2,57.6,-5,58.6,-6,56.6,-3,54.8,-4.6,53.2,-3,51.5], [-10,52,-6.3,52.2,-6,55,-9,54.2], [-22.5,64,-18.5,63.4,-14,65,-16,66.4,-24,65.6], [54,71,57,71,69,77,62,76], [142,46.2,143.5,49.5,142.8,54,142,52],
  [130,31.5,131.8,33.7,136,33.6,140.5,35.5,142,39.6,141,41.4,139.8,39,136.8,37,132.6,35.4,130.5,33.8], [140.2,41.7,143.3,42.1,145.4,43.4,141.8,45.4], [120.2,23,121.6,25,121,22], [80,9.6,81.8,7,80.3,6],
  [120.3,16,120.7,18.5,122.2,18.3,121.7,14,124,12.7,121,13.7], [122,7,123.5,8.6,126,9.6,126.2,6.5,124,6], [95.4,5.6,98,4.3,104,-2,106,-5.8,102.3,-4], [105.3,-6.7,110.8,-6.5,114.3,-7.8,114,-8.7,108,-7.8], [109,1.5,111.4,2.5,115.5,5.7,117,7,119,5.2,117.6,1,116,-4,110.3,-3], [119.5,-5.5,119,-2.7,120,1,125,1.5,120.5,0.4,121,-1,123,-0.8,121.5,-2,122.5,-4.5,120.5,-3],
  [131,-0.8,134,-0.8,135,-3.3,141,-2.6,147.8,-6,150.8,-10.5,147,-9.5,143,-9,138,-8.3,133,-4], 
  /* Australia and New Zealand */ [114,-22,122,-18,126,-14,129.5,-15,132,-11.5,136.8,-12.2,135.5,-15,140,-17.6,142.5,-10.8,145.3,-15,149,-20.5,153,-25.5,153,-31,150,-37.3,146.4,-39,140.5,-38,138,-34.5,135.5,-34.8,131.5,-31.5,126,-32.3,119,-34.5,115,-34.3,115.7,-31.5], [144.7,-40.8,148.2,-41,146.8,-43.6], [172.7,-34.5,178.3,-37.8,175.3,-41.5,173.8,-39.3], [172.7,-40.6,174,-41.8,171,-44.8,168.3,-46.6,166.6,-45.8],
  /* Antarctica */ [-180,-78,-160,-77,-150,-77,-130,-74,-100,-72,-75,-73,-67,-68,-58,-63.5,-62,-72,-60,-75,-35,-78,-20,-74,0,-70,30,-69,55,-66.5,80,-68,110,-66,140,-66.5,165,-71,164,-77,180,-78,180,-90,-180,-90],
];
const LAKES = [[-88,47.5,5,1.3], [-87,44,1.5,3.2], [-82,45,2.4,2], [-80,42.6,3,0.9], [-77.5,43.6,2,0.7], [33,-1,2.1,1.8], [50.5,45.5,3,1.7], [51,40,2,4], [59.5,45,1.6,1.4], [108,53.5,1.2,2.6], [30,-6.5,0.7,3], [-97.5,52.5,1,2], [-114,61.5,3,0.9], [-121,66,2.6,1]];
const DESERT = [[8,24,26,8], [28,23,12,8], [47,22,9,9], [56,31,7,5], [67,29,6,4], [60,42,11,5], [85,40,12,4.5], [104,43,11,4], [133,-25,15,7], [-112,34,6,6], [-104,26,4,5], [-69.5,-22,2,7], [-68,-43,4,7], [18,-24,6,6], [45,7,5,4]], JUNGLE = [[-62,-4,13,10], [20,0,11,6], [104,2,14,9], [140,-5,9,4], [-85,14,5,5], [-54,-24,6,7], [98,20,8,7]];

export function createDay({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say), oak = wood('#c98f4e'), brass = metal('#e9b83e'); root.add(table(4, 1.3, TOP));
  const flat = (color) => new THREE.MeshBasicMaterial({ color }), stand = (x, z, r, h) => root.add(mesh(new THREE.LatheGeometry([[0.001, 0], [r, 0], [r, 0.03], [r * 0.7, 0.06], [0.05, 0.09], [0.032, 0.14], [0.03, h]].map(([a, b]) => new THREE.Vector2(a, b)), 44), oak, x, TOP, z));
  const NOISE = 'float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); } float fbm(vec3 p){ return n3(p)*.5+n3(p*2.03)*.27+n3(p*4.1)*.14+n3(p*8.3)*.09; }';
  /* the sun: a boiling ball of light with a glow around it */
  const time = { value: 0 }, ball = new THREE.Mesh(new THREE.SphereGeometry(0.34, 56, 40), new THREE.ShaderMaterial({ uniforms: { time }, vertexShader: 'varying vec3 q; varying vec3 n; void main(){ q=position*13.; n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float time; varying vec3 q; varying vec3 n; ${NOISE} void main(){ float f=fbm(q+vec3(0.,time*.25,time*.12)), e=clamp(n.z,0.,1.); vec3 c=mix(vec3(1.,.42,.03),vec3(1.,.86,.3),smoothstep(.3,.68,f)); c=mix(vec3(1.,.4,.02),c,.35+.65*e); gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` })); ball.position.set(-1.62, GLOBE.y, 0.35); root.add(ball); stand(-1.62, 0.35, 0.22, GLOBE.y - TOP - 0.33);
  const cg = document.createElement('canvas'); cg.width = cg.height = 128; const gx = cg.getContext('2d'), gr = gx.createRadialGradient(64, 64, 30, 64, 64, 64); gr.addColorStop(0, 'rgba(255,205,80,.85)'); gr.addColorStop(0.35, 'rgba(255,180,50,.3)'); gr.addColorStop(1, 'rgba(255,160,30,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 128, 128);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cg), transparent: true, depthWrite: false })); glow.position.copy(ball.position).z -= 0.1; glow.raycast = () => {}; root.add(glow);
  /* the Earth: a painted map, given ragged coasts, changing greens, clouds, glinting sea and city lights by its shader */
  const W0 = 2048, H0 = 1024, cv = document.createElement('canvas'); cv.width = W0; cv.height = H0; const g = cv.getContext('2d'), X = (lo) => ((lo + 180) / 360) * W0, Z = (la) => ((90 - la) / 180) * H0, blob = ([lo, la, a, b], color) => { g.save(); g.translate(X(lo), Z(la)); g.scale((a / 360) * W0, (b / 180) * H0); const q = g.createRadialGradient(0, 0, 0.35, 0, 0, 1.25); q.addColorStop(0, color); q.addColorStop(1, color + '00'); g.fillStyle = q; g.fillRect(-1.3, -1.3, 2.6, 2.6); g.restore(); };
  g.fillStyle = '#124b9c'; g.fillRect(0, 0, W0, H0); const coast = new Path2D(); for (const s of LAND) { for (let i = 0; i < s.length; i += 2) i ? coast.lineTo(X(s[i]), Z(s[i + 1])) : coast.moveTo(X(s[0]), Z(s[1])); coast.closePath(); }
  g.lineJoin = 'round'; g.strokeStyle = 'rgba(52,142,205,.35)'; for (const w of [34, 22, 12]) { g.lineWidth = w; g.stroke(coast); }
  g.save(); g.clip(coast); const belt = g.createLinearGradient(0, 0, 0, H0); for (const [la, c] of [[90, '#f4f8fb'], [76, '#e6ece9'], [70, '#9da98c'], [62, '#4c7a4b'], [50, '#4f8a43'], [38, '#769a4c'], [24, '#8c9f52'], [8, '#4b8f3c'], [-8, '#3f8a3a'], [-22, '#8a9d52'], [-40, '#6e9450'], [-58, '#90a184'], [-63, '#f6fafc'], [-90, '#f6fafc']]) belt.addColorStop((90 - la) / 180, c); g.fillStyle = belt; g.fillRect(0, 0, W0, H0);
  JUNGLE.forEach((d) => blob(d, '#2c7a33')); DESERT.forEach((d) => blob(d, '#d8b26e')); blob([88, 33, 10, 4], '#b9a98a'); blob([-41, 74, 19, 11], '#f6fafc'); blob([-41, 67, 7, 7], '#f6fafc'); g.restore();
  g.fillStyle = '#1b5ba8'; for (const [lo, la, a, b] of LAKES) { g.beginPath(); g.ellipse(X(lo), Z(la), (a / 360) * W0, (b / 180) * H0, 0, 0, TAU); g.fill(); } blob([-10, 90, 200, 9], '#eef5fa');
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.wrapS = THREE.RepeatWrapping;
  const shade = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, sun: { value: SUN }, time }, vertexShader: 'varying vec2 u; varying vec3 n, q, v; void main(){ u=uv; q=normalize(position); n=mat3(modelMatrix)*normal; vec4 w=modelMatrix*vec4(position,1.); v=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D map; uniform vec3 sun; uniform float time; varying vec2 u; varying vec3 n, q, v; ${NOISE}
      void main(){ vec3 N=normalize(n), V=normalize(v); float hi=1.-abs(q.y);
        vec2 j=vec2(n3(q*38.)-.5, n3(q*38.+9.)-.5)*.0035+vec2(n3(q*95.)-.5, n3(q*95.+9.)-.5)*.0018;
        vec3 c=texture2D(map,u+j).rgb; float sea=smoothstep(.02,.12,c.b-c.r)*step(c.r,.35), dry=smoothstep(.1,.3,c.r-c.b), ice=smoothstep(.55,.8,c.b);
        c*=mix(.8+.4*fbm(q*26.), .93+.14*n3(q*9.), sea);
        float l=smoothstep(-.1,.2,dot(N,sun));
        vec3 day=c*vec3(1.12,1.07,1.); day+=sea*pow(max(0.,dot(reflect(-sun,N),V)),26.)*vec3(.5,.45,.35);
        vec3 w=q*2.6+vec3(time*.006,0.,time*.004); w+=.55*vec3(fbm(q*3.+4.),fbm(q*3.+8.),fbm(q*3.+1.)); float cl=smoothstep(.5,.78,fbm(w*vec3(1.,2.1,1.))+.07*cos(q.y*9.)-.02)*.85;
        day=mix(day,vec3(1.),cl);
        float town=smoothstep(.76,.9,n3(q*80.))*smoothstep(.5,.78,n3(q*11.+3.))*(1.-sea)*(1.-ice)*(1.-dry*.85);
        vec3 night=mix(c,vec3(.8),cl)*vec3(.075,.095,.19)+town*vec3(1.,.68,.25)*(1.-cl)*.9;
        c=mix(night,day,l); float rim=pow(1.-max(0.,dot(N,V)),3.); c+=rim*vec3(.22,.45,.85)*(.12+.75*l);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` });
  const lean = new THREE.Group(), earth = new THREE.Group(); lean.position.copy(GLOBE); lean.quaternion.copy(TILT); root.add(lean); lean.add(earth); earth.add(new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), shade));
  for (const s of [-1, 1]) lean.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 16), brass, 0, s * (R + 0.05), 0), mesh(new THREE.SphereGeometry(0.03, 20, 14), brass, 0, s * (R + 0.13), 0));
  const foot = GLOBE.clone().addScaledVector(AXIS, -R - 0.13); stand(foot.x, foot.z, 0.3, foot.y - TOP);
  const home = new THREE.Group(), wallM = flat('#fff'), roofM = flat('#fff'), paneM = flat('#fff'), local = new THREE.Vector3(Math.cos(LAT) * Math.cos(LON), Math.sin(LAT), -Math.cos(LAT) * Math.sin(LON)); home.position.copy(local).multiplyScalar(R);
  { const south = Y.clone().multiplyScalar(-1).addScaledVector(local, local.y).normalize(), e = new THREE.Vector3().crossVectors(local, south); home.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(e, local, south)); } earth.add(home);
  const gable = new THREE.Shape([new THREE.Vector2(-0.1, 0), new THREE.Vector2(0.1, 0), new THREE.Vector2(0, 0.09)]); home.add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.12).translate(0, 0.055, 0), wallM), new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: 0.15, bevelEnabled: false }).translate(0, 0.115, -0.075), roofM), new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.07, 0.025).translate(0.05, 0.18, 0), wallM)); for (const s of [-1, 1]) home.add(new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.036, 0.126).translate(s * 0.04, 0.065, 0), paneM));
  /* a space station for the story, skimming close above the ground as the real one does */
  const station = new THREE.Group(), white = flat('#eef2f7'), gold = flat('#e0a83c'), track = new THREE.Quaternion().setFromUnitVectors(Y, new THREE.Vector3(0.3, 0.75, 0.6).normalize()); station.add(new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.11, 14).rotateZ(Math.PI / 2), white), new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.24), white)); for (const s of [-1, 1]) for (const k of [-1, 1]) station.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.003, 0.035).translate(k * 0.052, 0, s * 0.1), gold)); station.visible = false; root.add(station); let fly = 0;
  /* the picture: the sky at the house */
  const W = 1.12, H = 1.3, pic = new THREE.Group(); pic.position.copy(PIC); root.add(pic); stand(PIC.x, 0, 0.24, 0.5);
  const put = (geo, color, x, y, z) => { const m = new THREE.Mesh(geo, flat(color)); m.position.set(x, y, z); pic.add(m); return m; };
  pic.add(box(W + 0.14, H + 0.14, 0.06, oak, 0, 0, -0.04, 0.04)); const skyGeo = new THREE.PlaneGeometry(W, H, 1, 6); skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: 14 }, (_, i) => { const k = Math.floor(i / 2) / 6; return [0.68 + 0.32 * k, 0.76 + 0.24 * k, 0.86 + 0.14 * k]; }).flat(), 3)); const sky = put(skyGeo, '#fff', 0, 0, 0); sky.material.vertexColors = true;
  const stars = Array.from({ length: 22 }, (_, i) => { const m = put(new THREE.CircleGeometry(0.006 + (i % 3) * 0.004, 12), '#fff', ((i * 0.618) % 1 - 0.5) * W * 0.92, H * 0.47 - ((i * i * 0.271 + 0.1) % 1) * H * 0.55, 0.004); m.material.transparent = true; return m; });
  const disc = put(new THREE.CircleGeometry(0.11, 40), '#ffd23f', 0, 0, 0.006), moon = put(new THREE.CircleGeometry(0.095, 40), '#fff', 0, 0, 0.007);
  { const c = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d'); k.fillStyle = '#f4f1e4'; k.fillRect(0, 0, 128, 128); k.fillStyle = 'rgba(150,150,160,.45)'; for (const [a, b, r, q] of [[46, 40, 20, 16], [78, 36, 13, 12], [36, 66, 12, 18], [88, 56, 10, 10], [58, 90, 14, 8]]) { k.beginPath(); k.ellipse(a, b, r, q, 0.3, 0, 7); k.fill(); } moon.material.map = new THREE.CanvasTexture(c); moon.material.map.colorSpace = THREE.SRGBColorSpace; }
  const hill = (a, b, c, z) => { const s = new THREE.Shape(); s.moveTo(-W / 2, -H / 2); s.lineTo(W / 2, -H / 2); s.lineTo(W / 2, a); s.quadraticCurveTo(c, b, -W / 2, a - 0.03); return put(new THREE.ShapeGeometry(s, 24), '#fff', 0, 0, z); }, far = hill(-0.2, -0.05, 0.3, 0.009), land = hill(-0.32, -0.16, 0, 0.012);
  const trunk = put(new THREE.PlaneGeometry(0.035, 0.16), '#fff', 0.37, -0.24, 0.0135), crown = put(new THREE.ShapeGeometry(new THREE.Shape(new THREE.SplineCurve([[-0.11, 0], [-0.09, 0.1], [-0.01, 0.16], [0.08, 0.11], [0.11, 0.01], [0.03, -0.05], [-0.06, -0.05], [-0.11, 0]].map(([a, b]) => new THREE.Vector2(a, b))).getPoints(40))), '#fff', 0.37, -0.12, 0.014);
  const bigWall = put(new THREE.PlaneGeometry(0.36, 0.24), '#fff', -0.08, -0.3, 0.016), stack = put(new THREE.PlaneGeometry(0.05, 0.14), '#fff', 0.03, -0.08, 0.0165), rs = new THREE.Shape([[-0.24, 0], [0.24, 0], [0.16, 0.16], [-0.16, 0.16]].map(([a, b]) => new THREE.Vector2(a, b))), bigRoof = put(new THREE.ShapeGeometry(rs), '#fff', -0.08, -0.185, 0.018), door = put(new THREE.PlaneGeometry(0.075, 0.14), '#fff', -0.08, -0.35, 0.02), panes = [-1, 1].map((s) => put(new THREE.PlaneGeometry(0.075, 0.075), '#fff', -0.08 + s * 0.115, -0.29, 0.02));
  const hit = touchBox(1.7, 1.7, 1.5, GLOBE.x, GLOBE.y, 0); root.add(hit);
  const C = (h) => new THREE.Color(h), NIGHT = C('#1a2258'), DAWN = C('#ff9a6b'), DAY = C('#6fbdf5'), tint = C('#fff'), up = new THREE.Vector3(), east = new THREE.Vector3(), DARK = C('#3a3f6e'), p = new THREE.Vector3(), q = new THREE.Vector3(), q4 = new THREE.Quaternion();
  const lamp = (m, hex, l) => m.color.set(hex).multiply(tint.set('#fff').lerp(DARK, 1 - l)), GLOW = C('#ffd23f'), window_ = C('#fff');
  let turn = NOON + 1.95, left = 0, grab = null, was = null, slip = 0; const seen = new Set();
  const to = (a) => { left = (((a - turn) % TAU) + TAU) % TAU; if (left < 0.25) left += TAU; talk.reset(); sound.pop(0.8); };
  const inFront = (ray) => { q.copy(ray.ray.direction); p.copy(GLOBE).add(root.position); const c = p.sub(ray.ray.origin).dot(q); p.copy(ray.ray.origin).addScaledVector(q, c); return p.x - root.position.x - GLOBE.x; };
  return {
    root, name: 'Day and night', color: '#2a2f66', dark: true, hello: 'Find the little house on the Earth. It is night there! Press Make it day!',
    ask: ['Is it day or night at the little house?', 'Where does the sun go at night?', 'Who has day when we have night?'],
    home: 'Put a sticker on a ball. In a dim room, shine a flashlight at it and slowly turn the ball. When is it day for the sticker?',
    science: 'The Earth turns once every 24 hours, from west to east, so the sun seems to rise in the east and set in the west. Its axis leans by 23.4 degrees, as it does here; the model shows a day in March or September, when day and night are about equally long everywhere. Sizes and distances are not to scale: the real sun is about 109 times as wide as the Earth and about 93 million miles away, and the house would be far too small to see. A full moon is shown because it rises at about sunset; on many days the moon can be seen in daylight too. Astronauts on the International Space Station go around the Earth about every 90 minutes and see about 16 sunrises a day.',
    show: () => [GLOBE.clone().add(new THREE.Vector3(-0.45, 0, R * 0.8)), GLOBE.clone().add(new THREE.Vector3(0.45, 0, R * 0.8))],
    names: [['Sun', [-1.62, GLOBE.y + 0.5, 0.35]], ['Earth', [GLOBE.x - 0.62, GLOBE.y - 0.78, 0.3]], ['Little house', () => { p.copy(up).multiplyScalar(R + 0.1).add(GLOBE); p.y += 0.3; return up.z > 0.25 ? p : null; }], ['Sky at the house', [PIC.x, PIC.y - H / 2 - 0.2, 0.1]]],
    next: () => (left > 0.1 || grab !== null ? null : !seen.has('day') ? 'day' : !seen.has('night') ? 'night' : !seen.has('turn') ? 'turn' : was ? 'night' : 'day'),
    view: { at: [0, TOP + 1.02, 0], w: 4.1, h: 2.05, pitch: 0.16 },
    facts: ['The Earth is a giant ball, and it is always turning. We turn with it!', 'The side that faces the sun has day. The other side has night.', 'The sun does not go away at night. Our side of the Earth has just turned away from it.', 'The real sun is so big that a million Earths could fit inside! It looks small because it is so far away.'],
    story: [
      { say: 'This is the story of where the sun goes at night.', do() { fly = 0; seen.clear(); left = slip = 0; turn = NOON - 0.5; }, hold: 2, see: null },
      { say: 'The Earth is a giant ball in space. And it is always turning, very smoothly.', do() { to(NOON + 0.7); }, hold: 3 },
      { say: 'It is day at the little house. That side of the Earth faces the bright sun.', hold: 3, see: { at: [-0.45, GLOBE.y, 0.2], w: 2.2, h: 1.7, pitch: 0.16 } },
      { say: 'The Earth keeps turning, and the house turns too. Goodbye, sun! The sky goes orange.', do() { to(NOON + 1.5); }, hold: 3, see: null },
      { say: 'Now it is night. The sun did not go away! It is shining on the other side.', do() { to(NOON + 2.1); }, hold: 4 },
      { say: 'While you are asleep, children far away are having lunch in the sunshine.', hold: 3 },
      { say: 'Round and round we go. The sun peeks out again. Good morning!', do() { to(DAWN_AT + 0.6); }, hold: 4 },
      { say: 'One whole turn takes one day and one night. That is twenty-four hours.', do() { left = TAU; }, hold: 4 },
      { say: 'Astronauts in the space station zoom around the Earth. They see about sixteen sunrises every day!', do() { fly = 1; sound.whoosh(0.5); }, hold: 5, see: { at: [GLOBE.x, GLOBE.y, 0.1], w: 2, h: 1.75, pitch: 0.16 } },
      { say: 'Is your side of the Earth facing the sun right now?', do() { fly = 0; }, hold: 2, see: null },
    ],
    actions: [
      { id: 'day', label: 'Make it day', icon: '<circle cx="20" cy="20" r="8" fill="#ffc62e"/><path d="M20 4v4M20 32v4M4 20h4M32 20h4M9 9l3 3M28 28l3 3M31 9l-3 3M12 28l-3 3" stroke-width="3.500"/>', run() { seen.add('day'); to(NOON); } },
      { id: 'night', label: 'Make it night', icon: '<path d="M26 5a16 16 0 1 0 9 22A13 13 0 0 1 26 5z" fill="#cdd3f5"/>', run() { seen.add('night'); to(NOON + 2.05); } },
      { id: 'turn', label: 'One whole turn', icon: '<circle cx="20" cy="20" r="10" fill="#49b4ee"/><path d="M4 22c3 9 29 9 32 0M31 19l5 3-3 5" stroke-width="3.500"/>', run() { seen.add('turn'); left += TAU; talk.reset(); sound.pop(); } },
      { id: 'again', label: 'Start over', icon: '<path d="M8 20a12 12 0 1 0 4-9" stroke-width="5"/><path d="M11 3v9h9" stroke-width="4"/>', run() { seen.clear(); slip = 0; to(NOON + 1.95); say('Back to the dark. Is it day or night at the house?'); } },
    ],
    get state() { return { turn, height: up.dot(SUN) }; },
    down(ray) { grab = ray.intersectObject(hit)[0] ? inFront(ray) : null; if (grab !== null) { left = 0; slip = 0; } },
    move(ray) { if (grab === null) return; const x = inFront(ray), d = (x - grab) / R; grab = x; turn += d; slip = d * 30; },
    up() { grab = null; }, leave() { grab = null; left = slip = fly = 0; },
    tap(ray) { if (ray.intersectObject(hit)[0]) to(was ? NOON + 2.05 : NOON); },
    update(dt, t, active) {
      talk.tick(dt); time.value = t % 900; glow.scale.setScalar(1.35 + Math.sin(t * 0.9) * 0.03); if (!document.body.classList.contains('telling')) fly = 0;
      if (left > 0) { const d = Math.min(left, Math.min(1.25, 0.25 + left * 1.5) * dt); left -= d; turn += d; } else if (grab === null) { turn += slip * dt; slip *= Math.exp(-3 * dt); }
      earth.rotation.y = turn; up.copy(local).applyAxisAngle(Y, turn).applyQuaternion(TILT); east.crossVectors(AXIS, up).normalize();
      station.visible = !!fly; if (fly) { const a = t * 1.7; p.set(Math.cos(a), 0, -Math.sin(a)).applyQuaternion(track); station.position.copy(p).multiplyScalar(R * 1.075).add(GLOBE); q4.setFromUnitVectors(Y, p); station.quaternion.copy(q4); }
      const high = up.dot(SUN), side = east.dot(SUN), l = S(high, -0.12, 0.25);
      tint.copy(NIGHT).lerp(DAWN, S(high, -0.22, 0.02)).lerp(DAY, S(high, 0.02, 0.32)); sky.material.color.copy(tint);
      disc.position.set(-side * 0.42, -0.24 + high * 0.86, 0.006); disc.visible = high > -0.16; moon.position.set(side * 0.42, -0.24 - high * 0.86, 0.007); moon.visible = high < 0.12; for (const s of stars) s.material.opacity = 1 - S(high, -0.22, -0.02);
      lamp(land.material, '#58b84d', l); lamp(far.material, '#86c67c', l); lamp(trunk.material, '#8a5a3c', l); lamp(crown.material, '#3f8f3d', l); lamp(bigWall.material, '#fff4dc', l); lamp(stack.material, '#c98f6a', l); lamp(door.material, '#3f74c9', l); lamp(bigRoof.material, '#e0463c', l); lamp(wallM, '#fff4dc', Math.max(0.45, l)); lamp(roofM, '#f0444c', Math.max(0.45, l));
      window_.set('#5f86ad').lerp(GLOW, 1 - S(l, 0.2, 0.5)); paneM.color.copy(window_); for (const w of panes) w.material.color.copy(window_);
      const day = high > 0.12 ? true : high < -0.14 ? false : was; if (was === null) was = day;
      if (day !== was) { was = day; if (active) { talk.hurry(); talk.remark(day ? 'day' : 'night', day ? 'Good morning! The house faces the sun. It is day!' : 'Good night! The house turned away from the sun.'); } }
    },
  };
}
