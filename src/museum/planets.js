import * as THREE from 'three';
import { bakeAll, matte, mesh, metal, narrator, table, wood } from './things.js';

// The planets, on an orrery: a clockwork model of the Solar System with a brass arm for each planet. They go round by Kepler's law:
// a planet twice as far out takes nearly three times as long (years = distance to the power 1.5, distance counted in Earth's distances).
// Distances and sizes are squeezed on the arms, or most planets would be out of the building; "Real sizes" shows the true sizes side by side.
const TOP = 0.7, PLANE = TOP + 0.78, TAU = Math.PI * 2, RAD = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z), PLACE = -0.38; // PLACE: where a visited planet is turned to, right of the sun
/* id, name, real distance (Earth = 1), radius on the orrery, distance on the orrery, real width (Earth = 1), tilt, spin, where it starts, what is said */
const PLANETS = [
  ['mercury', 'Mercury', 0.387, 0.03, 0.35, 0.383, 0, 0.1, 2.4, 'Mercury! It is the smallest planet, and the closest to the Sun.'],
  ['venus', 'Venus', 0.723, 0.049, 0.49, 0.949, 177, 0.08, 0.7, 'Venus! It is the hottest planet. Its thick clouds keep the heat in.'],
  ['earth', 'Earth', 1, 0.052, 0.645, 1, 23.4, 0.5, 4.5, 'Earth! That is us. It has air, water, and lots of living things.'],
  ['mars', 'Mars', 1.524, 0.038, 0.79, 0.532, 25.2, 0.5, 3.5, 'Mars! It looks red because it is rusty, like an old nail.'],
  ['jupiter', 'Jupiter', 5.203, 0.115, 1.03, 11.21, 3.1, 0.9, 5.75, 'Jupiter! It is the biggest planet. The red spot is a giant storm.'],
  ['saturn', 'Saturn', 9.537, 0.088, 1.33, 9.45, 26.7, 0.85, 3.7, 'Saturn! Its rings are made of pieces of ice and rock.'],
  ['uranus', 'Uranus', 19.19, 0.067, 1.61, 4.01, 97.8, 0.6, 0.35, 'Uranus! It is tipped over, so it spins on its side.'],
  ['neptune', 'Neptune', 30.07, 0.065, 1.81, 3.88, 28.3, 0.6, 2.75, 'Neptune! It is the farthest planet. It is dark, cold and very windy.'],
];
// coastlines as longitude, latitude pairs (the same map as in "Day and night")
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
export function earthMap(W0 = 1024) { // a painted map of the Earth
  const H0 = W0 / 2, cv = document.createElement('canvas'); cv.width = W0; cv.height = H0; const g = cv.getContext('2d'), X = (lo) => ((lo + 180) / 360) * W0, Z = (la) => ((90 - la) / 180) * H0;
  g.fillStyle = '#124b9c'; g.fillRect(0, 0, W0, H0); const coast = new Path2D(); for (const s of LAND) { for (let i = 0; i < s.length; i += 2) i ? coast.lineTo(X(s[i]), Z(s[i + 1])) : coast.moveTo(X(s[0]), Z(s[1])); coast.closePath(); }
  g.strokeStyle = 'rgba(70,160,215,.35)'; g.lineWidth = W0 / 110; g.stroke(coast); g.save(); g.clip(coast);
  const belt = g.createLinearGradient(0, 0, 0, H0); for (const [la, c] of [[90, '#f4f8fb'], [76, '#e6ece9'], [70, '#9da98c'], [60, '#4c7a4b'], [48, '#4f8a43'], [36, '#8a9d50'], [24, '#c9ad68'], [12, '#6f9a45'], [0, '#3a8a3a'], [-14, '#5f9440'], [-26, '#c0a45f'], [-40, '#6e9450'], [-60, '#dfe7e4'], [-90, '#f6fafc']]) belt.addColorStop((90 - la) / 180, c); g.fillStyle = belt; g.fillRect(0, 0, W0, H0); g.restore();
  g.fillStyle = '#eef5fa'; g.fillRect(0, 0, W0, H0 * 0.03);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.wrapS = THREE.RepeatWrapping; return map;
}
const NOISE = `float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ return n3(p)*.5+n3(p*2.03)*.27+n3(p*4.1)*.14+n3(p*8.3)*.09; }
  float pits(vec3 p){ vec3 i=floor(p), f=fract(p); float s=0.; for(int a=-1;a<2;a++) for(int b=-1;b<2;b++) for(int c=-1;c<2;c++){ vec3 o=vec3(a,b,c), k=i+o; vec3 d=o+.2+.6*vec3(h3(k),h3(k+7.1),h3(k+3.7))-f; float r=.16+.3*h3(k+1.9), l=length(d)/r; s+=smoothstep(1.25,1.,l)*smoothstep(.75,1.,l)*.7-smoothstep(1.,.5,l)*.55; } return s; }`;
// what each planet looks like, painted from q, a point on a ball with its north pole up
const PAINT = {
  mercury: 'float f=fbm(q*4.); vec3 c=mix(vec3(.42,.38,.35),vec3(.68,.62,.56),f); c*=1.+.34*pits(q*3.2)+.3*pits(q*7.+3.)+.2*pits(q*14.);',
  venus: 'vec3 w=q*vec3(1.6,3.4,1.6); w.x+=q.y*q.y*2.2; float f=fbm(w+1.4*fbm(q*2.3+vec3(0.,abs(q.y)*3.,0.))); vec3 c=mix(vec3(.74,.5,.2),vec3(.99,.89,.64),smoothstep(.25,.7,f));',
  earth: 'vec2 j=vec2(n3(q*38.)-.5,n3(q*38.+9.)-.5)*.004; vec3 c=texture2D(map,u+j).rgb; c*=.88+.26*fbm(q*22.); vec3 w=q*2.6; w+=.55*vec3(fbm(q*3.+4.),fbm(q*3.+8.),fbm(q*3.+1.)); c=mix(c,vec3(1.),smoothstep(.5,.78,fbm(w*vec3(1.,2.1,1.))-.02)*.85);',
  mars: 'float f=fbm(q*2.6+2.), g=fbm(q*9.); vec3 c=mix(vec3(.86,.46,.22),vec3(.70,.29,.12),g); c=mix(c,vec3(.34,.17,.11),smoothstep(.5,.64,f+.05*g)*(1.-smoothstep(.45,.8,abs(q.y)))*.85); float d=abs(q.y+.12+.05*sin(q.x*5.)); c*=1.-.35*smoothstep(.035,.0,d)*smoothstep(.1,.7,q.x); c*=1.+.12*pits(q*6.); c=mix(c,vec3(.97,.96,.94),smoothstep(.955,.975,abs(q.y)+.03*(g-.5)));',
  jupiter: `float lon=atan(q.z,q.x), wob=(fbm(q*vec3(7.,22.,7.))-.5)*.075+(fbm(q*vec3(16.,40.,16.)+5.)-.5)*.03, y=q.y+wob;
    vec3 cream=vec3(.95,.88,.76), rust=vec3(.68,.38,.22), tan_=vec3(.83,.68,.5); vec3 c=cream;
    c=mix(c,rust,smoothstep(.06,.1,y)*smoothstep(.26,.21,y)*.92); c=mix(c,rust*1.08,smoothstep(-.08,-.12,y)*smoothstep(-.33,-.28,y)*.85); c=mix(c,tan_,smoothstep(.36,.4,y)*smoothstep(.5,.45,y)*.8); c=mix(c,tan_*.92,smoothstep(-.44,-.48,y)*smoothstep(-.58,-.54,y)*.8); c=mix(c,vec3(.6,.55,.5),smoothstep(.62,.86,abs(q.y))*.8);
    c*=.88+.24*fbm(q*vec3(9.,46.,9.));
    vec2 s=vec2((lon-1.05)*cos(asin(q.y)),(q.y+.36))/vec2(.27,.125); float r=length(s); c=mix(c,cream*1.03,smoothstep(1.45,1.1,r)*.9); c=mix(c,mix(vec3(.72,.2,.1),vec3(.86,.4,.24),.5+.5*sin(r*13.+atan(s.y,s.x))),smoothstep(1.04,.9,r));`,
  saturn: 'float y=q.y+(fbm(q*vec3(4.,20.,4.))-.5)*.03; vec3 c=mix(vec3(.93,.82,.58),vec3(.8,.65,.42),.5+.5*sin(y*24.)*cos(y*9.)); c=mix(c,vec3(.68,.6,.42),smoothstep(.65,.95,abs(q.y))); c=mix(c,vec3(.98,.9,.7),smoothstep(.13,.02,abs(y)));',
  uranus: 'vec3 c=mix(vec3(.56,.83,.86),vec3(.78,.93,.93),smoothstep(.2,.95,q.y)); c*=.97+.05*sin(q.y*16.);',
  neptune: 'float y=q.y+(fbm(q*vec3(3.,12.,3.))-.5)*.08; vec3 c=mix(vec3(.3,.55,.86),vec3(.46,.7,.93),.5+.5*sin(y*15.)); c=mix(c,vec3(.95,.98,1.),smoothstep(.66,.8,fbm(q*vec3(3.,30.,3.)+2.))*smoothstep(.75,.3,abs(q.y))*.85); vec2 s=vec2(atan(q.z,q.x)-.9,q.y+.3)/vec2(.26,.12); c=mix(c,vec3(.17,.35,.66),smoothstep(1.1,.6,length(s))*.7);',
  pluto: 'float f=fbm(q*3.); vec3 c=mix(vec3(.55,.4,.3),vec3(.88,.78,.66),f); vec2 s=vec2(atan(q.z,q.x)-1.,q.y-.05)/.5; c=mix(c,vec3(.97,.92,.84),smoothstep(1.,.8,length(vec2(s.x,s.y*1.1-abs(s.x)*.5)))); c*=1.+.15*pits(q*8.);',
  moon: 'float f=fbm(q*2.4+1.); vec3 c=mix(vec3(.47,.47,.5),vec3(.83,.82,.8),smoothstep(.36,.56,f)); c*=1.+.22*pits(q*4.)+.2*pits(q*9.);',
};
// a ball painted like that, lit from `light` (a direction), its night side dark but not black
export function globe(kind, map, detail = 48) {
  const u = { light: { value: V(-1, 0.3, 0.6).normalize() }, map: { value: map ?? null }, fill: { value: 0.16 } }, ball = new THREE.Mesh(new THREE.SphereGeometry(1, detail, detail * 0.7), new THREE.ShaderMaterial({ uniforms: u,
    vertexShader: 'varying vec2 u; varying vec3 n, q, v; void main(){ u=uv; q=normalize(position); n=mat3(modelMatrix)*normal; vec4 w=modelMatrix*vec4(position,1.); v=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D map; uniform vec3 light; uniform float fill; varying vec2 u; varying vec3 n, q, v; ${NOISE}
      void main(){ vec3 N=normalize(n), V=normalize(v); ${PAINT[kind]} float l=smoothstep(-.12,.75,dot(N,light)); c=pow(max(c,0.),vec3(${kind === 'earth' ? '1.' : '1.9'}))*(fill+(1.12-fill)*l);
        float rim=pow(1.-max(0.,dot(N,V)),3.); c+=rim*${{ earth: 'vec3(.2,.42,.85)', venus: 'vec3(.4,.3,.12)', uranus: 'vec3(.12,.26,.28)', neptune: 'vec3(.08,.2,.4)' }[kind] ?? 'vec3(.03)'}*(.1+.7*l); gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` })); ball.userData.light = u.light; ball.userData.fill = u.fill; return ball;
}

export function createPlanets({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say), brass = metal('#e3b341', 0.26), dark = wood('#7a4a2b', 0.45);
  const basic = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  root.add(table(2.5, 1.7, TOP));
  const turned = (pts, mat, y) => mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 48), mat, 0, y, 0), clock = new THREE.Group(); root.add(clock);
  clock.add(turned([[0.001, 0], [0.42, 0], [0.42, 0.04], [0.36, 0.08], [0.2, 0.1], [0.11, 0.16], [0.001, 0.16]], dark, TOP), turned([[0.03, 0.14], [0.075, 0.16], [0.05, 0.2], [0.04, 0.28], [0.04, 0.44], [0.022, 0.46], [0.02, 0.66], [0.001, 0.66]], brass, TOP));

  /* the sun */
  const time = { value: 0 }, grain = { value: 2.6 }, sun = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({ uniforms: { time, grain }, vertexShader: 'varying vec3 q; varying vec3 n; void main(){ q=position; n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float time, grain; varying vec3 q; varying vec3 n; ${NOISE} void main(){ float f=fbm(q*grain+vec3(0.,time*.2,time*.1)), e=clamp(n.z,0.,1.); vec3 c=mix(vec3(1.,.42,.03),vec3(1.,.86,.3),smoothstep(.3,.68,f)); c=mix(vec3(1.,.4,.02),c,.35+.65*e); gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` })); root.add(sun);
  const cg = document.createElement('canvas'); cg.width = cg.height = 128; const gx = cg.getContext('2d'), gr = gx.createRadialGradient(64, 64, 24, 64, 64, 64); gr.addColorStop(0, 'rgba(255,205,80,.8)'); gr.addColorStop(0.35, 'rgba(255,180,50,.28)'); gr.addColorStop(1, 'rgba(255,160,30,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 128, 128);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cg), transparent: true, depthWrite: false })); glow.raycast = () => {}; root.add(glow);

  /* paths and stars */
  const line = []; for (const p of PLANETS) for (let i = 0; i < 120; i++) for (const k of [i, i + 1]) line.push(Math.cos((k / 120) * TAU) * p[4], 0, Math.sin((k / 120) * TAU) * p[4]);
  const paths = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(line, 3)), new THREE.LineBasicMaterial({ color: '#8fb4ff', transparent: true, opacity: 0.35, depthWrite: false })); paths.position.y = PLANE; paths.raycast = () => {}; root.add(paths);
  const sky = [], hash = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); }; for (let i = 0; i < 320; i++) sky.push((hash(i) - 0.5) * 17, 0.3 + hash(i + 500) * 8, -4.5 - hash(i + 900) * 2);
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sky, 3)), new THREE.PointsMaterial({ color: '#dfe8ff', size: 0.028, transparent: true, opacity: 0, depthWrite: false })); stars.raycast = () => {}; root.add(stars);

  /* the planets, each on its arm */
  const map = earthMap(), arm = (r, i) => { const y = PLANE - 0.22 - i * 0.024; return mesh(new THREE.CylinderGeometry(0.0085, 0.0085, r, 10).rotateZ(Math.PI / 2).translate(r / 2, y, 0), brass); };
  const all = PLANETS.map(([id, name, far, size, r, real, tilt, spin, start, words], i) => {
    const o = { id, name, size, r, real, spin, words, year: far ** 1.5, a: start, start, up: 0, p: V(0, 0, 0), s: size, low: PLANE - 0.22 - i * 0.024 };
    o.ball = globe(id, id === 'earth' ? map : null, r > 1 ? 56 : 44); o.lean = new THREE.Group(); o.lean.rotation.z = -tilt * RAD; if (id === 'uranus') o.lean.rotation.y = 0.55; o.lean.add(o.ball); if (id === 'saturn' || id === 'jupiter') o.ball.scale.y = id === 'saturn' ? 0.902 : 0.935;
    o.hold = new THREE.Group(); o.hold.add(o.lean); o.arm = arm(r, i); o.pin = mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 8).translate(0, 0.5, 0), brass); root.add(o.hold, o.arm, o.pin); return o;
  }), by = Object.fromEntries(all.map((o) => [o.id, o]));
  // Saturn's rings, from the real measurements: C, B, the dark Cassini gap, A; the planet's shadow falls across them. Uranus has thin, dark ones
  const ringLight = { value: V(-1, 0.3, 0.5).normalize() }, rings = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.3, 120, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { light: ringLight }, vertexShader: 'varying vec3 o, w; varying float k; void main(){ o=position; w=mat3(modelMatrix)*position; k=length(mat3(modelMatrix)*vec3(1.,0.,0.)); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform vec3 light; varying vec3 o, w; varying float k; ${NOISE} void main(){ float r=length(o.xz), a=smoothstep(1.23,1.27,r)*.32; a=mix(a,.95,smoothstep(1.51,1.54,r)); a=mix(a,.06,smoothstep(1.94,1.955,r)); a=mix(a,.78,smoothstep(2.01,2.03,r)); a*=1.-smoothstep(2.255,2.27,r); float f=n3(vec3(r*46.,1.,1.))*.6+n3(vec3(r*130.,4.,2.))*.4; a*=.72+.4*f; vec3 c=mix(vec3(.5,.4,.27),vec3(.9,.8,.62),f*.6+.35), p=w/k; float d=dot(p,light); c*=mix(1.,.12,step(d,0.)*(1.-smoothstep(.93,1.,length(p-d*light)))); gl_FragColor=vec4(c*c*1.15,a);\n#include <colorspace_fragment>\n}` })); by.saturn.lean.add(rings); rings.raycast = () => {};
  const thin = new THREE.Mesh(new THREE.RingGeometry(1.98, 2.02, 90).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#9fb4bd', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })); by.uranus.lean.add(thin); thin.raycast = () => {};
  const moon = globe('moon', null, 24); by.earth.hold.add(moon); moon.scale.setScalar(0.27);

  /* for the story: Voyager 2, and little Pluto */
  const ship = new THREE.Group(), white = matte('#f3f4f6', 0.4), foil = metal('#d9a441', 0.4), gray = metal('#aab2bc', 0.4); {
    const dish = mesh(new THREE.LatheGeometry([[0.001, 0], [0.03, 0.004], [0.06, 0.017], [0.085, 0.036], [0.083, 0.039], [0.058, 0.021], [0.03, 0.008], [0.001, 0.005]].map(([a, b]) => new THREE.Vector2(a, b)), 40), white, 0, 0.03, 0), bus = mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 10), foil), feed = mesh(new THREE.CylinderGeometry(0.003, 0.012, 0.05, 10), gray, 0, 0.07, 0), rod = (x, y, z, len, rz, ry) => { const m = mesh(new THREE.CylinderGeometry(0.0028, 0.0028, len, 6).translate(0, len / 2, 0), gray, x, y, z); m.rotation.set(0, ry, rz); return m; };
    ship.add(bakeAll(new THREE.Group().add(dish, bus, feed, rod(0.03, 0, 0, 0.3, -1.45, 0.3), rod(-0.03, 0, 0, 0.13, 1.5, 0), rod(0, 0, 0.03, 0.12, 1.2, 1.9), mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.07, 12).rotateZ(Math.PI / 2), matte('#3b3f46', 0.5), -0.18, 0.012, 0), mesh(new THREE.BoxGeometry(0.03, 0.026, 0.026), gray, 0.035, 0.035, 0.12)))); for (const [m, k] of [[white, 0.5], [foil, 0.55], [gray, 0.45]]) { m.emissive.copy(m.color); m.emissiveIntensity = k; } ship.visible = false; root.add(ship); }
  const pluto = globe('pluto', null, 32); pluto.scale.setScalar(0.001); pluto.visible = false; root.add(pluto);

  let focus = -1, line_ = 0, lined = false, homing = true, turn = 0, year = 0, seen = new Set(), sail = null, far = 0, base; const here = V(0, 0, 0), goal = V(0, 0, 0), rowAt = {}, q = V(0, 0, 0);
  // the row of real sizes: Jupiter is 0.36 across the middle, everything else follows; the sun is so big that only its edge fits
  { const k = 0.36 / 11.21, gap = { mercury: -1.42, venus: -1.31, earth: -1.17, mars: -1.06, jupiter: -0.55, saturn: 0.7, uranus: 1.68, neptune: 2.02 }; for (const o of all) rowAt[o.id] = [gap[o.id] - 0.12, o.real * k]; }
  const story = () => document.body.classList.contains('telling');
  const WIDE = { at: [0, PLANE - 0.1, 0], w: 4.15, h: 2.2, pitch: 0.52 }, ROW = { at: [0, PLANE + 0.05, 0], w: 4.5, h: 1.5, pitch: 0.12 };
  const near = (o) => ({ at: [Math.cos(PLACE) * o.r * 0.9, PLANE + 0.4, Math.sin(PLACE) * o.r], w: 1.05, h: 0.8, pitch: 0.2 });
  const seeing = (v) => { api.view = v; dispatchEvent(new Event('resize')); };
  function visit(i) { focus = i; lined = false; homing = false; if (i >= 0) seen.add(i); if (i === 4) by.jupiter.ball.rotation.y = -1.2; /* the red spot in front */ if (!story()) seeing(i < 0 ? WIDE : near(all[i])); }
  function next() { talk.reset(); sound.pop(0.9 + focus * 0.05); year = 0; if (focus === 7) { visit(-1); say('Eight planets! Which one do you like best?'); } else { visit(focus + 1); say(all[focus].words); } }
  function round() { talk.reset(); visit(-1); year = 1; seen.add('year'); sound.whoosh(0.6); say('Watch the blue Earth. When it has gone all the way around the Sun, that is one year!'); }
  function sizes() { talk.reset(); year = 0; const on = !lined; visit(-1); lined = on; if (on) by.jupiter.ball.rotation.y = -1.4; seen.add('sizes'); sound.pop(1.1); if (on) { seeing(ROW); say('These are the real sizes! We only see the edge of the giant Sun. Can you find tiny Earth?'); } else say('Back on their paths, around and around the Sun!'); }
  function reset() { visit(-1); homing = true; year = 0; seen.clear(); talk.reset(); sail = null; far = 0; for (const o of all) o.a = o.start; }
  // name tags only where there is room for them
  const spot = {}, order = ['earth', 'jupiter', 'saturn', 'mars', 'neptune', 'uranus', 'venus', 'mercury'];
  function tags() {
    const used = year > 0 ? [] : [[0, PLANE * Math.cos(WIDE.pitch) + 0.3]]; for (const id of order) {
      const o = by[id], i = all.indexOf(o); spot[id] = null;
      if (focus >= 0) { if (i === focus && o.up > 0.6) spot[id] = V(o.p.x, o.p.y - (id === 'saturn' ? 0.28 : 0.29), o.p.z + 0.1); continue; }
      if (line_ > 0.5) { const y = { earth: 0.24, jupiter: -0.5, saturn: 0.5, uranus: -0.3, neptune: 0.3 }[id]; if (lined && y) spot[id] = V(o.p.x, o.p.y + y, 0); continue; }
      if (lined || story() || (year > 0 && id !== 'earth')) continue; // during the year, only the Earth is named
      const y = o.p.y + o.size + 0.11, h = y * Math.cos(WIDE.pitch) - o.p.z * Math.sin(WIDE.pitch); if (Math.abs(o.p.x) > 1.75 || used.some(([a, b]) => Math.abs(a - o.p.x) < 0.68 && Math.abs(b - h) < 0.26)) continue; used.push([o.p.x, h]); spot[id] = V(o.p.x, y, o.p.z);
    }
  }
  const api = {
    root, name: 'Planets', color: '#1f2350', dark: true, hello: 'Which planet goes around the Sun the fastest? Press One year, and watch!',
    view: WIDE,
    ask: ['Which planet do we live on?', 'Which planet goes around the fastest? Which is the slowest?', 'Why does it look as if the Sun goes around us?'],
    home: 'Make the Solar System outside. If the Earth is a peppercorn, Jupiter is a chestnut, and the Sun is a bowling ball about 26 big steps from the Earth.',
    facts: ['Planets go around the Sun. The Sun pulls on them, and that keeps them on their paths.', 'The closer a planet is to the Sun, the faster it goes around.', 'The Sun is a star! It looks so big and bright because it is much closer than the other stars.', 'Saturn, Jupiter, Uranus and Neptune all have rings. Saturn has the biggest and brightest!', 'Jupiter, Saturn, Uranus and Neptune have no ground to stand on. They are giant balls of gas and other stuff.'],
    science: 'The arms turn by Kepler\u2019s law: the time for one trip follows from the distance, so Mercury needs 88 days, the Earth one year, Jupiter 12 years and Neptune 165. In "One year" you see the true amounts. Distances and sizes on the arms are squeezed: at the scale of this Earth, Neptune would be about 20 miles away. The size and tilt of each planet are right in "Real sizes", where the Sun is about 109 Earths wide. The speeds of spinning are not to scale. Uranus and Neptune are both a pale greenish blue; Neptune is painted a little bluer here so they can be told apart. Pluto has been called a dwarf planet since 2006. Voyager 2 left in 1977, passed Jupiter in 1979, Saturn in 1981, Uranus in 1986 and Neptune in 1989, and is still the only spacecraft to have visited the last two.',
    show: () => [all[2].p.clone()],
    names: [['Sun', () => (focus >= 0 || year > 0 || story() ? null : lined ? (line_ > 0.6 ? V(-1.92, PLANE - 0.72, 0) : null) : V(0, PLANE + 0.31, 0))], ...order.map((id) => [by[id].name, () => spot[id] ?? null])],
    next: () => (year > 0 ? null : !seen.has('year') ? 'year' : lined || focus >= 0 || !seen.has(7) ? 'next' : !seen.has('sizes') ? 'sizes' : 'next'),
    story: [
      { say: 'In the middle is our Sun. It is a star, and it is very, very hot!', do() { reset(); }, hold: 3, see: { at: [0, PLANE, 0], w: 1.7, h: 1.2, pitch: 0.4 } },
      { say: 'Eight planets go around it. The four little ones close to the Sun are made of rock.', do() { visit(-1); }, hold: 4, see: { at: [0, PLANE - 0.05, 0], w: 2.4, h: 1.5, pitch: 0.55 } },
      { say: 'In 1977, a spaceship named Voyager 2 took off from Earth. Nobody was on board.', do() { visit(2); sail = 2; sound.whoosh(1); }, hold: 4, see: near(all[2]) },
      { say: 'Two years later, it flew past Jupiter, the biggest planet. Its red spot is a giant storm!', do() { visit(4); sail = 4; }, hold: 5, see: near(all[4]) },
      { say: 'Next came Saturn! Its rings are bits of ice and rock. Some are as big as a house.', do() { visit(5); sail = 5; }, hold: 5, see: near(all[5]) },
      { say: 'Then came Uranus. It is tipped over, and rolls around the Sun like a ball.', do() { visit(6); sail = 6; }, hold: 5, see: near(all[6]) },
      { say: 'After twelve years, it reached Neptune, the last planet. It is dark, cold and very windy there.', do() { visit(7); sail = 7; }, hold: 5, see: near(all[7]) },
      { say: 'Little Pluto is mostly even farther out. It is smaller than our Moon! We call it a dwarf planet.', do() { visit(-1); far = 1; sail = 8; }, hold: 4, see: { at: [1.75, PLANE + 0.3, 0.1], w: 1.1, h: 0.8, pitch: 0.2 } },
      { say: 'Voyager 2 is still flying today, out among the stars!', do() { far = 0; sail = 9; sound.whoosh(0.7); }, hold: 4, see: { at: [0, PLANE + 0.15, 0], w: 4.4, h: 2.5, pitch: 0.45 } },
      { say: 'And of all the planets we know, only Earth has trees, and puppies, and you!', do() { sail = null; visit(2); }, hold: 4, see: near(all[2]) },
    ],
    actions: [
      { id: 'next', label: 'Next planet', icon: '<circle cx="19" cy="20" r="10" fill="#e8c27a"/><ellipse cx="19" cy="20" rx="17" ry="5" transform="rotate(-20 19 20)" stroke-width="3.500"/>', run: next },
      { id: 'year', label: 'One year', icon: '<circle cx="20" cy="20" r="6" fill="#ffc62e"/><path d="M34 14a15 15 0 1 1-6-7" stroke-width="3.500"/><circle cx="33" cy="12" r="4.500" fill="#49a8ee"/>', run: round },
      { id: 'sizes', label: 'Real sizes', icon: '<circle cx="13" cy="20" r="10" fill="#d89a63"/><circle cx="29" cy="20" r="4" fill="#49a8ee"/><circle cx="36.500" cy="20" r="1.800" fill="#c9553a"/>', run: sizes },
      { id: 'again', label: 'Start over', icon: '<path d="M8 20a12 12 0 1 0 4-9" stroke-width="5"/><path d="M11 3v9h9" stroke-width="4"/>', run() { reset(); sound.pop(0.8); say('All the planets are back. Which one goes around the fastest?'); } },
    ],
    tap(ray) { // the planet nearest to the finger
      let best = null, d = 0.2; for (const o of all) { q.copy(o.p).add(root.position); const k = ray.ray.distanceToPoint(q) - o.s; if (k < d) { d = k; best = o; } }
      if (best) { const i = all.indexOf(best); talk.reset(); sound.pop(); year = 0; visit(i); say(best.words); } else if (focus >= 0) visit(-1);
    },
    leave() { reset(); line_ = 0; lined = false; api.view = WIDE; },
    get state() { return { focus, year, lined, angles: all.map((o) => o.a - o.start) }; },
    update(dt, t, active) {
      talk.tick(dt); time.value = t % 900; const ease = (k) => 1 - Math.exp(-k * dt), wasStory = base; base = story(); if (wasStory && !base) reset();
      // time goes by: slowly, or one whole Earth year in twelve seconds
      let go = active && focus < 0 && !lined ? dt / 90 : dt / 900; if (year > 0) { go = Math.min(year, dt / 12); year -= go; if (year <= 1e-6) { year = 0; if (!base) { sound.chime(); talk.hurry(); talk.remark('year', 'One year! Little Mercury went around four times. Neptune has hardly moved.'); } } }
      line_ += ((lined ? 1 : 0) - line_) * ease(2.6); if (Math.abs(line_ - (lined ? 1 : 0)) < 0.002) line_ = lined ? 1 : 0;
      // the whole clockwork is turned so that the planet being visited stands to the right of the sun
      if (focus >= 0) { const d = Math.atan2(Math.sin(PLACE - all[focus].a * -1 - turn), Math.cos(PLACE - all[focus].a * -1 - turn)); turn += d * ease(2.2); } else if (homing) turn = Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - ease(2.2));
      const L = line_ * line_ * (3 - 2 * line_), big = 3.5 * L + 0.2 * (1 - L); sun.scale.setScalar(big); sun.position.set(-5.35 * L, PLANE, -1.2 * L); grain.value = 2.6 + 12 * L; sun.rotation.y = t * 0.03; glow.position.copy(sun.position); glow.scale.setScalar(L < 0.02 ? 0.82 + Math.sin(t * 0.9) * 0.02 : 0.001);
      clock.visible = L < 0.98; clock.scale.setScalar(Math.max(0.001, 1 - L)); clock.position.y = TOP * L; paths.material.opacity = 0.35 * (1 - L); paths.rotation.y = -turn;
      stars.material.opacity += ((active ? 0.9 : 0) - stars.material.opacity) * ease(2); stars.visible = stars.material.opacity > 0.02;
      all.forEach((o, i) => {
        o.a += (go * TAU) / o.year; /* counterclockwise, seen from the north */ const a = o.a * -1 + turn, mine = i === focus, [rx, rr] = rowAt[o.id]; o.up += ((mine ? 1 : 0) - o.up) * ease(2.4); const u = o.up * o.up * (3 - 2 * o.up);
        const large = o.id === 'saturn' ? 0.145 : 0.215, s = THREE.MathUtils.lerp(o.size + (large - o.size) * u, rr, L); o.s = s;
        o.p.set(Math.cos(a) * o.r, PLANE + 0.42 * u, Math.sin(a) * o.r).lerp(q.set(rx, PLANE, 0), L); o.hold.position.copy(o.p); o.hold.scale.setScalar(s); o.ball.rotation.y += o.spin * dt * (0.35 - 0.2 * u);
        // sunlight comes from the sun; a visited planet is turned a little to the light so that it can be seen well
        q.copy(sun.position).sub(o.p).normalize().lerp(goal.set(-0.72, 0.3, 0.62).normalize(), Math.max(u, L)).normalize(); o.ball.userData.light.value.copy(q); o.ball.userData.fill.value = 0.24 - 0.1 * u; if (o.id === 'saturn') ringLight.value.copy(q); if (o.id === 'earth') { moon.userData.light.value.copy(q); moon.position.set(Math.cos(t * 0.5) * 1.75, 0.12, -Math.sin(t * 0.5) * 1.75); moon.visible = L < 0.3; }
        const w = 1 - L; o.arm.rotation.y = -a; o.arm.visible = o.pin.visible = w > 0.02; o.arm.scale.set(w, 1, 1); o.pin.position.set(Math.cos(a) * o.r * w, o.low, Math.sin(a) * o.r * w); o.pin.scale.y = Math.max(0.01, (o.p.y - s * 0.8 - o.low) * w);
      });
      /* Voyager glides from planet to planet */
      const out = sail === 9; if (sail === null) ship.visible = false; else {
        if (!ship.visible) { ship.visible = true; ship.position.copy(all[2].p); ship.scale.setScalar(0.2); }
        if (sail < 8) goal.copy(all[sail].p).add(q.set(0.33 + 0.03 * Math.sin(t * 0.7), 0.2 + 0.02 * Math.sin(t), 0.12)); else if (sail === 8) goal.set(1.45, PLANE + 0.55, 0.15); else goal.set(1.95, PLANE + 1.05, -0.9);
        ship.position.lerp(goal, ease(out ? 0.45 : 0.9)); ship.scale.setScalar(ship.scale.x + ((out ? 0.75 : 1) - ship.scale.x) * ease(1)); ship.rotation.set(0.75, t * 0.12, 0.75);
      }
      pluto.scale.setScalar(Math.max(0.001, pluto.scale.x + (far * 0.075 - pluto.scale.x) * ease(2))); pluto.visible = pluto.scale.x > 0.004; pluto.position.set(1.95, PLANE + 0.3, 0.1); pluto.rotation.y = t * 0.1 - 2.4;
      tags();
    },
  };
  return api;
}
