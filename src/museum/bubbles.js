import * as THREE from 'three';
import { box, glass, matte, mesh, narrator, print, table, water, wood } from './things.js';

// Bubbles. The soap skin starts in the shape of the wand and pulls itself round, because it always pulls itself as
// small as it can. So a square wand and a star wand make round bubbles too, which surprises nearly everyone.
const TOP = 0.7, R = 0.33, MID = new THREE.Vector3(-0.25, TOP + 1.15, 0), TAU = Math.PI * 2;
const telling = () => document.body.classList.contains('telling');
const DISH = new THREE.Vector3(0.85, TOP + 0.12, 0.2), DIP = 1.5, S = THREE.MathUtils.smoothstep;
const tri = (a, n) => 1 - Math.abs((((a * n) / TAU) % 1 + 1) % 1 * 2 - 1);
const WANDS = [
  { name: 'round', color: '#ff5a5f', r: () => 1 },
  { name: 'square', color: '#ffc91f', r: (a) => 0.86 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) },
  { name: 'star', color: '#37c27b', r: (a) => 0.62 + 0.62 * (1 - tri(a - Math.PI / 2, 5)) ** 1.25 },
];

export function createBubbles({ sound, say, spray }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3, 1.5, TOP));
  // soap film: nearly clear in the middle, bands of color toward the edge, two bright reflections of the window
  const clock = { value: 0 }, skin = (flat = 0) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: clock, flat_: { value: flat } }, side: flat ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: 'varying vec3 n, e, p; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-q.xyz); p=position; gl_Position=projectionMatrix*q; }',
    fragmentShader: `uniform float t, flat_; varying vec3 n, e, p;
      void main(){ vec3 m=normalize(n); float f=mix(1.-abs(dot(m,normalize(e))), .5, flat_), film=f*1.7+p.y*(.5+flat_*2.)+.12*sin(p.x*5.+t*.8)+t*.05;
        vec3 c=mix(vec3(1.), .55+.45*cos(6.283*(film+vec3(0.,.33,.67))), .75);
        float glint=(1.-flat_)*(smoothstep(.955,.985,dot(m,normalize(vec3(-.45,.6,.66))))+.7*smoothstep(.985,.995,dot(m,normalize(vec3(.5,-.5,.7)))));
        gl_FragColor=vec4(mix(c,vec3(1.),min(1.,glint)), mix(.1+.85*pow(f,1.8), .4, flat_)+glint*.85);
        #include <colorspace_fragment>
      }` });
  /* a dish of soapy water */
  const lathe = (pts, mat, x, y, z) => mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 72), mat, x, y, z);
  root.add(lathe([[0, 0], [0.36, 0], [0.38, 0.015], [0.47, 0.06], [0.545, 0.135], [0.55, 0.148], [0.538, 0.152], [0.52, 0.14], [0.45, 0.075], [0.36, 0.035], [0, 0.03]], matte('#2f7fe0', 0.3), DISH.x, TOP, DISH.z));
  const wet = water('#c9efff', 0.75); root.add(mesh(new THREE.CircleGeometry(0.495, 64).rotateX(-Math.PI / 2), wet, DISH.x, TOP + 0.108, DISH.z));
  const foam = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.62, envMapIntensity: 1.4 }), 150), fm = new THREE.Matrix4(); // suds, thickest along the edge
  for (let i = 0; i < 150; i++) { const a = i * 2.4 + Math.sin(i) * 0.3, q = 0.47 - 0.2 * Math.random() ** 3, s = 0.012 + 0.026 * Math.random() ** 2; foam.setMatrixAt(i, fm.makeScale(s, s, s).setPosition(DISH.x + Math.cos(a) * q, TOP + 0.108 + s * 0.4, DISH.z + Math.sin(a) * q)); } root.add(foam);
  /* what goes in it: dish soap and water */
  const liquid = matte('#46b86a', 0.25), white = matte('#ffffff', 0.35), bottle = new THREE.Group(); bottle.position.set(-1.2, TOP, -0.2); bottle.scale.z = 0.72; bottle.rotation.y = 0.22; root.add(bottle);
  bottle.add(lathe([[0, 0], [0.13, 0], [0.155, 0.02], [0.16, 0.06], [0.145, 0.24], [0.158, 0.4], [0.14, 0.48], [0.07, 0.545], [0.055, 0.56], [0.055, 0.6], [0, 0.6]], liquid, 0, 0, 0), lathe([[0, 0.12], [0.022, 0.12], [0.026, 0.06], [0.06, 0.045], [0.066, 0.03], [0.066, -0.02], [0, -0.02]], white, 0, 0.6, 0));
  const tag = print(0.23, 0.2, '#ffffff', [['DISH', 0.33, 0.3, '#1f7a43'], ['SOAP', 0.68, 0.3, '#1f7a43']]); tag.position.set(0, 0.235, 0.166); bottle.add(tag);
  const jug = new THREE.Group(); jug.position.set(-0.82, TOP, -0.42); root.add(jug); const jar = lathe([[0, 0.012], [0.12, 0.012], [0.13, 0], [0.14, 0.02], [0.155, 0.42], [0.148, 0.42], [0.133, 0.03], [0, 0.026]], glass(), 0, 0, 0), fill = lathe([[0, 0.028], [0.13, 0.03], [0.143, 0.3], [0, 0.3]], water('#7fcdf2', 0.5), 0, 0, 0); jar.renderOrder = 3; jar.castShadow = false; jug.add(fill, jar);
  /* wands */
  const stand = new THREE.Group(); stand.position.copy(MID); stand.rotation.y = 0.28; root.add(stand);
  root.add(box(0.42, 0.1, 0.32, wood('#c98d4e'), MID.x, TOP + 0.05, 0, 0.04));
  const wands = WANDS.map((w, i) => {
    const g = new THREE.Group(), pts = Array.from({ length: 160 }, (_, k) => { const a = (k / 160) * TAU, q = w.r(a) * R; return new THREE.Vector3(Math.cos(a) * q, Math.sin(a) * q, 0); }), low = w.r(-Math.PI / 2) * R, mat = matte(w.color, 0.4);
    const film = mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map((v) => new THREE.Vector2(v.x, v.y)))), skin(1)); film.castShadow = false;
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), 320, 0.024, 12, true), mat), mesh(new THREE.CylinderGeometry(0.024, 0.03, MID.y - TOP - low, 16), mat, 0, -(low + (MID.y - TOP - low) / 2), 0), film);
    g.visible = !i; stand.add(g); return { ...w, g, film };
  });
  /* the bubble that is growing, and the ones that got away */
  const unit = new THREE.SphereGeometry(1, 40, 28), base = unit.attributes.position.array.slice(), grown = unit.clone(), gp = grown.attributes.position;
  const bud = mesh(grown, skin()); bud.castShadow = false; bud.frustumCulled = false; bud.visible = false; stand.add(bud);
  const free = Array.from({ length: 12 }, () => { const m = mesh(unit, skin()); m.castShadow = false; m.visible = false; root.add(m); return { m, v: new THREE.Vector3(), size: 0, age: 0, life: 0, side: 0 }; });
  let dip = 0, dipped = true, again = null, popIn = 0, tries = 0, which = 0, blow = null, holding = false, hop = 1, count = 0;
  const p = new THREE.Vector3();
  function start(auto) { if (blow) return; if (dip > 0) { again = { auto }; return; } blow = { t: 0, auto, want: auto ? 0.95 + Math.random() * 0.5 : 9 }; sound.whoosh(0.3); }
  const sizeAt = (s) => Math.min(0.56, 0.16 + 0.17 * s);
  function release() {
    const size = sizeAt(blow.t), b = free.find((o) => !o.m.visible) ?? free.reduce((a, o) => (o.age > a.age ? o : a));
    b.size = size; b.age = 0; b.life = 7 + Math.random() * 4; b.side = Math.random() * 6; b.m.visible = true;
    stand.updateMatrix(); b.m.position.set(0, 0, size * 0.95).applyMatrix4(stand.matrix); b.v.set(0.12 + Math.random() * 0.12, 0.05, 0.3);
    blow = null; bud.visible = false; count++; tries++; dip = DIP; dipped = false; if (telling()) { b.life = 60; b.v.set(0.42, 0.05, 0.2); } sound.pop(0.9 / (0.6 + size)); talk.hurry();
    if (which) talk.remark('round' + which, `Look! The ${WANDS[which].name} wand made a round bubble!`); else if (size > 0.42) talk.remark('big', 'Wow, a great big bubble!'); else talk.remark('one', 'A bubble! What shape is it?');
  }
  function burst(b) { b.m.visible = false; spray(p.copy(b.m.position).add(root.position), { n: 7, color: '#d9f4ff', up: 0.6, out: 0.9 }); sound.pop(1.9); }
  function wand(n) { wands[which].g.visible = false; which = n; wands[which].g.visible = true; blow = again = null; bud.visible = false; hop = 0; tries = 0; dip = DIP; dipped = false; sound.pop(); }
  function reset() { free.forEach((b) => (b.m.visible = false)); wand(0); count = 0; popIn = 0; talk.reset(); }
  function swap() { wand((which + 1) % wands.length); talk.reset(); talk.speak(`A ${WANDS[which].name} wand! What shape will the bubble be?`); }
  return {
    root, name: 'Bubbles', color: '#6a78dc', hello: 'A wand with a soapy skin! Press Blow and make a bubble!',
    ask: ['What shape will the bubble be?', 'What shape did the square wand make?', 'What do you see inside the bubble?'],
    home: 'Stir two spoons of dish soap gently into a cup of water. Bend pipe cleaners into a square, a heart and a star, then blow. Wipe up slippery floors!',
    show: () => [MID],
    view: { at: [0, 1.72, 0], w: 3, h: 2.3, pitch: 0.16 },
    facts: ['A bubble is air inside a very thin skin of soapy water.', 'The soapy skin pulls itself as small as it can. The smallest shape is a ball, so a floating bubble is round!', 'The colors come from light. It bounces off the front and the back of the thin skin.', 'Water alone cannot hold a big bubble. Dish soap helps the skin stretch without breaking.'],
    science: 'A bubble wall is a sandwich: a thin layer of water between two layers of soap. Surface tension pulls the wall as small as it can get, and a ball has the least skin for the air inside, so any wand gives a round bubble once it floats free. The colors come from light reflecting off the front and back of a film about a thousandth of a millimeter thick or less; the two reflections add up or cancel out, depending on how thick it is. Gravity drains the water down and some dries away, so the top gets thin and often pops first. Bubbles stuck together are not perfect balls: they share flat walls.',
    names: [['Dish soap', () => p.set(-1.2, TOP - 0.02, 0.12)], ['Water', () => p.set(-0.8, TOP + 0.5, -0.4)], ['Water and dish soap', () => (telling() && count ? null : p.set(DISH.x, TOP - 0.02, 0.76))], ['Bubble wand', () => (telling() || blow || dip > 0 ? null : p.set(MID.x + 0.35, TOP + 0.45, 0.05))]],
    next: () => (blow || dip > 0 ? null : tries >= 2 ? 'wand' : 'blow'),
    story: [
      { say: 'This is the story of one little bubble.', do: reset, hold: 1.5 },
      { say: 'It begins with water and a little dish soap. Dip goes the wand!', do() { dip = DIP; dipped = false; }, hold: 1.5, see: { at: [0.5, 1.1, 0.1], w: 2.2, h: 1.4, pitch: 0.4 } },
      { say: 'Now a thin skin fills the wand. It is a sandwich! Soap, then water, then soap.', hold: 1.5, see: { at: [-0.2, 1.8, 0], w: 1.5, h: 1.1, pitch: 0.1 } },
      { say: 'Blow softly. The air pushes the skin out, out, out!', do() { blow = { t: 0, auto: true, want: 2.6 }; sound.whoosh(0.3); }, hold: 2.5, see: null },
      { say: 'Off it goes! The skin pulls itself as small as it can. That makes it a round ball.', hold: 1.5 },
      { say: 'What about a square wand? Will it make a square bubble?', do() { free.filter((b) => b.m.visible).forEach(burst); wand(1); }, hold: 2.5 },
      { say: 'Let us blow and see!', do() { blow = { t: 0, auto: true, want: 2.2 }; sound.whoosh(0.3); }, hold: 3.5 },
      { say: 'It is round too! Every bubble that floats free pulls itself into a ball.', hold: 1.5 },
      { say: 'See the colors? Light bounces off the front and the back of the skin, and the colors swirl.', hold: 1.5 },
      { say: 'The water in the skin runs down and dries. It gets thinner, and thinner, and... pop!', do() { popIn = 6; }, hold: 2.5 },
    ],
    actions: [
      { id: 'blow', label: 'Blow', icon: '<circle cx="15" cy="23" r="11" fill="#cfeeff"/><circle cx="31" cy="12" r="6" fill="#cfeeff"/><path d="M9 21q1-5 5-6"/>', run: () => start(true) },
      { id: 'wand', label: 'New wand', icon: '<path d="M20 4l3.500 7 8 1-6 5.500 1.500 8L20 21.500l-7 4 1.500-8-6-5.500 8-1z" fill="#37c27b"/><path d="M20 23v14" stroke-width="4"/>', run: swap },
      { id: 'pop', label: 'Pop them', icon: '<path d="M20 4v8M20 28v8M4 20h8M28 20h8M9 9l5 5M26 26l5 5M31 9l-5 5M14 26l-5 5" stroke-width="4"/>', run() { const l = free.filter((b) => b.m.visible); l.length ? l.forEach(burst) : talk.speak('No bubbles yet. Blow one first!'); } },
      { id: 'fresh', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { reset(); talk.speak('All clean! Blow a new bubble.'); } },
    ],
    get state() { return { count, flying: free.filter((b) => b.m.visible).length }; },
    down(ray) { const h = ray.intersectObjects(free.filter((b) => b.m.visible).map((b) => b.m))[0]; if (h) burst(free.find((b) => b.m === h.object)); else { holding = true; start(false); } },
    up() { if (again && !again.auto) again.auto = true; if (holding && blow && !blow.auto) { blow.want = Math.max(blow.t, 0.9); } holding = false; },
    leave() { blow = again = null; dip = 0; dipped = true; popIn = 0; holding = false; bud.visible = false; free.forEach((b) => (b.m.visible = false)); },
    update(dt, t) {
      talk.tick(dt); clock.value = t; hop = Math.min(1, hop + dt * 3); stand.scale.setScalar(0.8 + 0.2 * Math.sin((hop * Math.PI) / 2));
      if (dip > 0) { // lay the wand in the soapy water, and lift it out with a new skin
        dip = Math.max(0, dip - dt); const k = 1 - dip / DIP, go = S(k, 0.08, 0.42) - S(k, 0.6, 0.98); stand.position.lerpVectors(MID, DISH, go); stand.position.y += Math.sin(go * Math.PI) * 0.3; stand.rotation.set(-1.72 * go, 0.28 * (1 - go), 0);
        if (!dipped && k > 0.48) { dipped = true; sound.plop(1.4); spray(p.copy(DISH).add(root.position), { n: 6, color: '#ffffff', up: 0.5, out: 0.6 }); }
        if (!dip) { stand.position.copy(MID); stand.rotation.set(0, 0.28, 0); if (again) { const a = again; again = null; start(a.auto); } }
      } else { stand.position.copy(MID); stand.rotation.set(0, 0.28, 0); }
      if (popIn > 0 && (popIn -= dt) <= 0) free.filter((b) => b.m.visible).forEach(burst);
      wands[which].film.visible = !blow && dipped;
      if (blow) {
        blow.t += dt;
        const k = THREE.MathUtils.smoothstep(blow.t, 0, 0.9), size = sizeAt(blow.t), w = WANDS[which], sz = THREE.MathUtils.lerp(R, size, k), deep = THREE.MathUtils.lerp(0.08, 1, k), wob = Math.sin(t * 13) * 0.02 * k;
        bud.visible = true;
        for (let i = 0; i < gp.count; i++) {
          const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2], m = THREE.MathUtils.lerp(w.r(Math.atan2(y, x)), 1, k);
          gp.setXYZ(i, x * sz * m * (1 + wob), y * sz * m * (1 - wob), (z * deep + 0.93 * k) * sz);
        }
        gp.needsUpdate = true; grown.computeVertexNormals();
        if (blow.t >= blow.want) release();
        else if (blow.t > 3.1) { blow = null; dip = DIP; dipped = false; bud.visible = false; sound.pop(1.9); spray(p.copy(MID).add(root.position), { n: 12, color: '#d9f4ff', up: 0.8, out: 1.2 }); talk.speak('Pop! The skin stretched too thin!'); }
      }
      for (const b of free) {
        if (!b.m.visible) continue;
        b.age += dt; const lift = telling() ? (1.95 - b.m.position.y) * 0.5 : 0.17 / (0.6 + b.size) * (1 - S(b.age, 2.5, 6) * 1.6); b.v.y += (lift - b.v.y) * dt; /* warm breath lifts it at first, then it sinks */ b.v.x += ((telling() ? (0.75 - b.m.position.x) * 0.2 : 0) + Math.sin(t * 0.7 + b.side) * 0.16 - b.v.x) * dt * 0.8; b.v.z *= Math.exp(-1.2 * dt);
        b.m.position.addScaledVector(b.v, dt);
        const j = 0.13 * Math.exp(-b.age * 1.7) * Math.sin(b.age * 15) + 0.012 * Math.sin(t * 3 + b.side); b.m.scale.set(b.size * (1 + j), b.size * (1 - j), b.size); b.m.rotation.y = t * 0.3 + b.side;
        if (b.age > b.life || b.m.position.y > 3.6 || (b.m.position.y - b.size < TOP && Math.abs(b.m.position.x) < 1.5 && Math.abs(b.m.position.z) < 0.75) || b.m.position.y < b.size) burst(b);
      }
    },
  };
}
