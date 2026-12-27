import * as THREE from 'three';
import { bumps, box, matte, mesh, metal, narrator, table, things, touchBox, wood } from './things.js';

// Bouncing light. A beam meets a mirror and leaves at the same slant it came in; turning the mirror sends it around.
// Three toys sleep in the dark, and each can only be seen when the light finds it.
const TOP = 0.7, Y = TOP + 0.2, MX = 0.28, MZ = -0.52, FAR = 1.16, RAD = Math.PI / 180, S = THREE.MathUtils.smoothstep, V = (x, y, z) => new THREE.Vector3(x, y, z);
const TOYS = [{ id: 'duck', name: 'duck', tag: 'Duck', at: 40, half: 0.16 }, { id: 'beachBall', name: 'ball', tag: 'Ball', at: 88, half: 0.21 }, { id: 'apple', name: 'apple', tag: 'Apple', at: 136, half: 0.14 }];

// a child's face, dimly seen in dark polished stone
function reflection() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), dot = (a, b, r, s, col) => { x.fillStyle = col; x.beginPath(); x.ellipse(a, b, r, s, 0, 0, 7); x.fill(); };
  dot(128, 250, 84, 62, 'rgba(110,140,190,.55)'); dot(128, 116, 66, 70, 'rgba(70,50,45,.9)'); dot(128, 132, 54, 62, 'rgba(176,132,108,.85)'); for (const s of [-1, 1]) { dot(128 + s * 21, 126, 6, 8, 'rgba(20,14,18,.95)'); dot(128 + s * 21 + 2, 123, 2, 2.5, 'rgba(230,235,255,.9)'); } x.strokeStyle = 'rgba(70,30,30,.9)'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.arc(128, 146, 20, 0.35, Math.PI - 0.35); x.stroke();
  const g = x.createLinearGradient(20, 20, 236, 236); g.addColorStop(0.18, 'rgba(210,228,255,0)'); g.addColorStop(0.3, 'rgba(210,228,255,.42)'); g.addColorStop(0.4, 'rgba(210,228,255,0)'); g.addColorStop(0.66, 'rgba(210,228,255,0)'); g.addColorStop(0.7, 'rgba(210,228,255,.22)'); g.addColorStop(0.75, 'rgba(210,228,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return map;
}

export function createMirror({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.4, 2.2, TOP));
  const torch = new THREE.Group(), yellow = Object.assign(matte('#ffb91f', 0.4), { emissive: new THREE.Color('#ffa010'), emissiveIntensity: 0.22 }), black = matte('#23252e', 0.6), chrome = metal('#dfe5ea'), glow = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
  const grip = Object.assign(matte('#c9820c', 0.6), { emissive: new THREE.Color('#8a5200'), emissiveIntensity: 0.25 }), turned = (pts, m) => torch.add(mesh(new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), 44).rotateZ(-Math.PI / 2), m));
  turned([[0.001, -0.52], [0.065, -0.52], [0.085, -0.5], [0.088, -0.2], [0.1, -0.16], [0.135, -0.07], [0.146, -0.05]], yellow); turned([[0.148, -0.075], [0.156, -0.05], [0.156, 0], [0.13, 0.005]], chrome); turned([[0.13, 0], [0.001, -0.008]], glow);
  for (let i = 0; i < 5; i++) turned([[0.087, -0.45 + i * 0.045], [0.095, -0.44 + i * 0.045], [0.087, -0.43 + i * 0.045]], grip);
  torch.add(box(0.09, 0.025, 0.045, black, -0.23, 0.097, 0, 0.01)); torch.position.set(-1.12, Y, MZ); const oak = wood('#b97f45'); root.add(torch, box(0.34, 0.08, 0.24, oak, -1.4, TOP + 0.04, MZ, 0.03), box(0.07, 0.12, 0.24, oak, -1.4, TOP + 0.09, MZ, 0.02));
  /* a mirror in a wooden frame on a turning stand */
  const mirror = new THREE.Group(); mirror.position.set(MX, TOP, MZ); root.add(mirror);
  const shine = new THREE.MeshStandardMaterial({ color: '#f4fbff', metalness: 1, roughness: 0.03, envMapIntensity: 1.6, emissive: '#8fc7ff', emissiveIntensity: 0.25 });
  mirror.add(mesh(new THREE.LatheGeometry([[0.001, 0], [0.27, 0], [0.27, 0.015], [0.25, 0.035], [0.11, 0.045], [0.09, 0.07], [0.001, 0.07]].map(([a, b]) => new THREE.Vector2(a, b)), 48), oak, 0, 0, -0.04), box(0.56, 0.46, 0.03, oak, 0, 0.32, -0.045, 0.012));
  for (const s of [-1, 1]) mirror.add(box(0.05, 0.56, 0.06, oak, s * 0.29, 0.32, -0.03, 0.02), box(0.62, 0.05, 0.06, oak, 0, 0.32 + s * 0.25, -0.03, 0.02));
  mirror.add(mesh(new THREE.BoxGeometry(0.54, 0.46, 0.012), shine, 0, 0.32, -0.018));
  const toys = TOYS.map((s) => {
    const body = things[s.id](), a = s.at * RAD, hit = touchBox(0.65, 0.6, 0.6, 0, 0.05, 0), own = new Map(); body.position.set(MX + Math.cos(a) * FAR, TOP + s.half, MZ + Math.sin(a) * FAR); body.rotation.y = s.id === 'duck' ? -0.4 : 0;
    // each toy gets materials of its own to light up, with the same grain as before
    body.traverse((o) => { if (!o.isMesh) return; if (!own.has(o.material)) { const m = o.material.clone(); m.defines = { ...o.material.defines }; const old = o.material, key = old.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { old.onBeforeCompile(s, r); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= diffuseColor.rgb;'); }; m.customProgramCacheKey = () => 'lit' + key; m.emissive?.set('#ffffff'); m.emissiveIntensity = 0; own.set(o.material, m); } o.material = own.get(o.material); });
    body.add(hit); root.add(body); return { ...s, a, body, hit, mats: [...own.values()].filter((m) => m.emissive), lit: 0, seen: false };
  });
  /* the beam, in two pieces */
  const ray1 = new THREE.MeshBasicMaterial({ color: '#ffe48a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), piece = () => { const m = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 20).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), ray1); m.castShadow = m.receiveShadow = false; m.raycast = () => {}; root.add(m); return m; };
  const come = piece(), leave = piece(); come.position.set(-1.1, Y, MZ); come.scale.x = MX + 1.1; leave.position.set(MX, Y, MZ);
  const dot = mesh(new THREE.SphereGeometry(0.06, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff6d0' })); dot.castShadow = false; dot.position.set(MX, Y, MZ); root.add(dot);

  /* two things put up during the story: a mirror of black volcanic glass, and the Moon with a mirror on it */
  const prop = (z = 1.25) => { const g = new THREE.Group(); g.position.set(0, TOP + 0.95, z); g.visible = false; root.add(g); return { g, goal: 0, now: 0 }; };
  const old = prop(), space = prop();
  const rough = new THREE.SphereGeometry(0.3, 56, 40), rp = rough.attributes.position; for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), k = z > 0.12 ? 1 : 1 + 0.16 * bumps(x * 7, y * 7, z * 7, 2); rp.setXYZ(i, x * k, y * k, z > 0.12 ? 0.12 + (z - 0.12) * 0.12 : z * k * 0.7); } rough.computeVertexNormals();
  const obsidian = mesh(rough, new THREE.MeshPhysicalMaterial({ color: '#17151d', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 10, emissive: '#34304a', emissiveIntensity: 0.6 })), gleam = new THREE.Mesh(new THREE.CircleGeometry(0.255, 48), new THREE.MeshBasicMaterial({ map: reflection(), transparent: true, depthWrite: false })); gleam.position.z = 0.15; old.g.add(obsidian, gleam);
  const ballOf = (r, a, b, k, x, y) => { const g = new THREE.SphereGeometry(r, 64, 44), q = g.attributes.position, cols = [], c = new THREE.Color(), ca = new THREE.Color(a), cb = new THREE.Color(b); for (let i = 0; i < q.count; i++) { const n = bumps((q.getX(i) / r) * k + 3, (q.getY(i) / r) * k, (q.getZ(i) / r) * k, 4), l = 0.35 + 0.75 * Math.max(0, (q.getX(i) * -0.3 + q.getY(i) * 0.5 + q.getZ(i) * 0.8) / r); c.lerpColors(ca, cb, S(n, 0.02, 0.16)).multiplyScalar(l); cols.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })); m.position.set(x, y, 0); space.g.add(m); return m; };
  const night = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.5), new THREE.MeshBasicMaterial({ color: '#0d1030' })); night.position.z = -0.32; space.g.add(box(2.8, 1.6, 0.05, '#ffffff', 0, 0, -0.36, 0.03), night);
  for (let i = 0; i < 26; i++) { const s = new THREE.Mesh(new THREE.CircleGeometry(0.006 + (i % 3) * 0.004, 10), glow); s.position.set((((i * 0.618) % 1) - 0.5) * 2.5, (((i * i * 0.271 + 0.13) % 1) - 0.5) * 1.35, -0.31); space.g.add(s); }
  ballOf(0.42, '#2a7fd6', '#4d9a48', 1.5, -0.78, -0.2); ballOf(0.24, '#cfcbc0', '#98948c', 3, 0.88, 0.3);
  const little = box(0.09, 0.075, 0.02, new THREE.MeshBasicMaterial({ color: '#e8f6ff' }), 0.665, 0.23, 0.13, 0.004); little.rotation.set(0, -0.9, 0.2); space.g.add(little);
  const A = V(-0.44, 0.03, 0.2), B = V(0.64, 0.23, 0.15), pulse = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.16, 6, 12).rotateZ(-Math.PI / 2 + Math.atan2(B.y - A.y, B.x - A.x)), new THREE.MeshBasicMaterial({ color: '#7dff9a' })); space.g.add(pulse);

  let out = 64 * RAD, goal = out, on = true, bright = 1, drag = false; const found = new Set(), p = new THREE.Vector3(), q = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -Y);
  const turn = (a) => { goal = THREE.MathUtils.clamp(a, 14 * RAD, 164 * RAD); };
  const angleAt = (ray) => { if (!ray.ray.intersectPlane(plane, p)) return null; p.sub(root.position); return Math.hypot(p.x - MX, p.z - MZ) < 0.18 ? null : Math.atan2(p.z - MZ, p.x - MX); };
  const nudge = (s) => { talk.reset(); turn(goal + s * 24 * RAD); sound.click(); };
  const put = (which) => { old.goal = which === old ? 1 : 0; space.goal = which === space ? 1 : 0; };
  const props = () => old.goal || space.goal || old.now > 0.2 || space.now > 0.2;
  const wanted = () => { const left = toys.filter((o) => !found.has(o.id)); return (left.length ? left : toys.filter((o) => o.lit < 0.5)).sort((a, b) => Math.abs(a.a - goal) - Math.abs(b.a - goal))[0]; };
  return {
    root, name: 'Bouncing light', color: '#2c3f78', dark: true, hello: 'Shh, three toys are hiding in the dark! Press Turn left to turn the mirror!',
    ask: ['Where does the light go when it hits the mirror?', 'Can you make the light find the apple?', 'What else can light bounce off?'],
    home: 'In a dim room, shine a flashlight at a hand mirror. Tip the mirror and chase the spot of light around the walls. Never point the light at eyes, or use the sun.',
    science: 'Light travels in a straight line until it meets something. A mirror is so smooth that light leaves it at exactly the same angle at which it arrived; the beam here follows that law. Most things are rough, so they scatter light in every direction, and we see them when some of it enters our eyes. The oldest mirrors known, about 8,000 years old, are polished volcanic glass (obsidian) from what is now Turkey. Apollo 11 astronauts left a panel of corner-shaped reflectors on the Moon, and scientists still time laser light bouncing off it.',
    show: () => { const a = toys.find((o) => o.lit < 0.5) ?? toys[0]; return [new THREE.Vector3(MX + Math.cos(out) * 0.7, Y, MZ + Math.sin(out) * 0.7), new THREE.Vector3(MX + Math.cos(a.a) * 0.9, Y, MZ + Math.sin(a.a) * 0.9)]; },
    names: [['Flashlight', () => (props() ? null : q.set(-1.3, TOP, MZ + 0.34))], ['Mirror', () => (props() ? null : q.set(MX + 0.62, TOP + 0.1, MZ))], ...toys.map((o) => [o.tag, () => (o.lit < 0.5 || props() ? null : q.copy(o.body.position).add(p.set(0, o.half + 0.2, 0)))])],
    next: () => { if (!on) return 'light'; if (Math.abs(goal - out) > 0.03) return null; const o = wanted(); return !o ? null : o.a > goal ? 'left' : 'right'; },
    view: { at: [-0.05, 0.85, 0.05], w: 3.5, h: 2.2, pitch: 0.82 },
    facts: ['Light goes in a straight line until something gets in the way.', 'A mirror is very, very smooth. Light bounces right off it, like a ball off a wall.', 'We see things when light bounces off them and into our eyes. No light, no seeing!', 'The Moon does not make its own light. We see sunlight bouncing off it!'],
    story: [
      { say: 'Shh! This is the story of light that bounces.', do() { found.clear(); put(null); on = true; turn(64 * RAD); }, hold: 2, see: null },
      { say: 'Click! With no light, we cannot see the toys. Our eyes need light to see.', do() { on = false; sound.click(); }, hold: 3 },
      { say: 'Light on! It flies out of the flashlight, straight as an arrow, and meets the mirror.', do() { on = true; sound.click(); }, hold: 3, see: { at: [-0.3, 0.9, -0.4], w: 2.5, h: 1.5, pitch: 0.6 } },
      { say: 'The mirror is very smooth. So the light bounces off, like a ball off a wall.', do() { turn(40 * RAD); }, hold: 3, see: null },
      { say: 'It lands on the duck, and bounces again, right into your eyes. Now you see the duck!', hold: 3, see: { at: [0.8, 0.95, 0], w: 1.9, h: 1.3, pitch: 0.7 } },
      { say: 'Turn the mirror, and the light goes somewhere new. Hello, apple!', do() { turn(136 * RAD); }, hold: 3, see: null },
      { say: 'About eight thousand years ago, people made mirrors from shiny black rock. It came out of a volcano!', do() { put(old); }, hold: 4, see: { at: [0, 1.65, 1.25], w: 1.3, h: 0.9, pitch: 0.3 } },
      { say: 'Astronauts even left special mirrors on the Moon. Scientists send light up from Earth...', do() { put(space); }, hold: 3, see: { at: [0, 1.65, 1.25], w: 2.9, h: 1.7, pitch: 0.12 } },
      { say: 'And less than three seconds later, a little of it comes bouncing back!', hold: 4 },
      { say: 'So light can bounce off a mirror, a duck, and even the Moon.', do() { put(null); turn(88 * RAD); }, hold: 2.5, see: null },
    ],
    actions: [
      { id: 'left', label: 'Turn left', icon: '<path d="M8 20a12 12 0 1 0 4-9" stroke-width="5"/><path d="M11 3v9h9" stroke-width="4"/>', run: () => nudge(1) },
      { id: 'right', label: 'Turn right', icon: '<path d="M32 20a12 12 0 1 1-4-9" stroke-width="5"/><path d="M29 3v9h-9" stroke-width="4"/>', run: () => nudge(-1) },
      { id: 'light', label: 'Light', icon: '<path d="M12 5h16v7l-4 6v17h-8V18l-4-6z" fill="#ffc62e"/><path d="M12 12h16M20 22v5"/>', run() { on = !on; sound.click(); talk.reset(); talk.speak(on ? 'Light on!' : 'No light. Now it is hard to see the toys!'); } },
      { id: 'again', label: 'Start over', icon: '<path d="M20 6v8M20 26v8M6 20h8M26 20h8" stroke-width="4"/><circle cx="20" cy="20" r="13" fill="none" stroke-width="4"/>', run() { found.clear(); on = true; talk.reset(); toys.forEach((o) => (o.seen = false)); turn(64 * RAD); sound.pop(0.8); talk.speak('All the toys are hiding again. Turn the mirror!'); } },
    ],
    toys, get out() { return out / RAD; },
    down(ray) { const a = angleAt(ray); drag = true; if (a !== null && a > 0) { talk.reset(); turn(a); } },
    move(ray) { if (!drag) return; const a = angleAt(ray); if (a !== null && a > -0.6) turn(a); },
    up() { drag = false; }, leave() { drag = false; put(null); on = true; found.clear(); },
    update(dt, t, active, dim) {
      talk.tick(dt); out += (goal - out) * (1 - Math.exp(-7 * dt)); bright += ((on ? 1 : 0) - bright) * Math.min(1, dt * 16);
      if (!document.body.classList.contains('telling')) put(null);
      for (const o of [old, space]) { o.now += (o.goal - o.now) * (1 - Math.exp(-5 * dt)); o.g.visible = o.now > 0.01; o.g.scale.setScalar(Math.max(0.001, o.now)); }
      if (old.g.visible) { old.g.rotation.y = Math.sin(t * 0.8) * 0.35; }
      if (space.g.visible) { const k = (t * 0.42) % 2; pulse.position.lerpVectors(A, B, k < 1 ? k : 2 - k); }
      const n = (out + Math.PI) / 2; mirror.rotation.y = Math.atan2(Math.cos(n), Math.sin(n)); // the mirror faces halfway between where light comes from and where it goes
      let reach = 3; const dx = Math.cos(out), dz = Math.sin(out); reach = Math.min(dx > 0 ? (1.66 - MX) / dx : (-1.66 - MX) / dx, dz > 0 ? (1.06 - MZ) / dz : 3);
      for (const o of toys) {
        const hit = on && Math.abs(out - o.a) < Math.asin((o.half + 0.03) / FAR); if (hit) reach = FAR - o.half * 0.8;
        o.lit += ((hit ? 1 : 0) - o.lit) * (1 - Math.exp(-9 * dt)); for (const m of o.mats) m.emissiveIntensity = 0.75 * o.lit * dim;
        if (hit && Math.abs(goal - out) < 0.06) found.add(o.id);
        if (hit && !o.seen && active) { o.seen = true; sound.chime(); talk.hurry(); talk.remark(o.id, `The light bounced! It found the ${o.name}!`); } if (!hit && o.lit < 0.2) o.seen = false;
      }
      leave.rotation.y = -out; leave.scale.x = reach; ray1.opacity = (0.35 + 0.5 * dim) * bright; come.visible = leave.visible = dot.visible = bright > 0.02; glow.color.setScalar(0.15 + 0.85 * bright); shine.emissive.set('#8fc7ff').multiplyScalar(0.3 + 0.7 * bright);
    },
  };
}
