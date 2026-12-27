import * as THREE from 'three';
import { box, card, glass, matte, mesh, metal, print, table, things, touchBox, wood } from './things.js';

// A battery, a flashlight bulb and a loop with a gap in it. The bulb is on only while the whole loop is joined:
// the battery is in, and the thing in the gap lets electricity through. (All sizes chosen to bridge the gap.)
// While it flows, little sparks run the way electrons really go: out of the minus end, around, and back to the plus end.
const GOODS = [
  { id: 'key', name: 'brass key', metal: true, half: 0.025, size: 1.15 }, { id: 'crayon', name: 'wax crayon', half: 0.035, size: 1.15 }, { id: 'spoon', name: 'steel spoon', metal: true, half: 0.03, size: 1.05 },
  { id: 'block', name: 'wooden block', half: 0.15, size: 1.75 }, { id: 'foil', name: 'aluminum foil', metal: true, half: 0.16, size: 1.6 }, { id: 'rubberBall', name: 'rubber ball', half: 0.15, size: 1.65 },
];
const TOP = 0.7, GAP = new THREE.Vector3(0, TOP + 0.13, 0.2), BULB = new THREE.Vector3(0, TOP + 0.5, -0.55), TRAY = 0.85, SPARKS = 26;

export function createLamp({ sound, say, setActions }) {
  const root = new THREE.Group(), oak = wood('#c98f4e'); root.add(table(3.4, 2.3, TOP, 0.1), box(3.15, 0.05, 0.5, matte('#ff8a3d', 0.5), 0, TOP + 0.015, TRAY, 0.02));
  const wire = matte('#e2394a', 0.4), brass = metal('#e9b83e'), steel = metal('#cfd6dd'), y = TOP + 0.035, curves = [];
  const run = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, z, h = 0]) => new THREE.Vector3(x, y + h, z)), false, 'centripetal'); curves.push(c); root.add(mesh(new THREE.TubeGeometry(c, 60, 0.026, 12), wire)); };
  run([[-1.15, -0.48, 0.12], [-1.12, -0.72], [-0.6, -0.72], [-0.16, -0.55, 0.05]]); run([[0.16, -0.55, 0.05], [0.7, -0.66], [1.2, -0.5], [1.22, 0.05], [0.8, 0.22], [0.2, 0.2]]); run([[-0.2, 0.2], [-0.7, 0.3], [-1.12, 0.32], [-1.15, 0.18, 0.12]]);
  for (const s of [-1, 1]) root.add(box(0.12, 0.05, 0.26, oak, s * 0.2, TOP + 0.025, 0.2, 0.015), box(0.09, 0.09, 0.2, brass, s * 0.17, TOP + 0.085, 0.2, 0.015), mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 20), brass, s * 0.235, TOP + 0.07, 0.2));
  /* battery: a D cell, with its plus end (the little bump) at the back */
  const battery = new THREE.Group(), cell = (pts, m) => mesh(new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)).reverse(), 48).rotateX(Math.PI / 2), m);
  battery.add(cell([[0.128, 0.24], [0.133, 0.232], [0.133, -0.06], [0.133, -0.062]], matte('#1f2547', 0.35)), cell([[0.133, -0.062], [0.133, -0.212], [0.126, -0.224]], matte('#d98a2b', 0.3)), cell([[0.126, -0.224], [0.05, -0.226], [0.046, -0.262], [0.001, -0.266]], steel), cell([[0.001, 0.243], [0.11, 0.246], [0.128, 0.24]], steel));
  const sign = (text, z) => { const s = print(0.12, 0.12, text === '+' ? '#d98a2b' : '#1f2547', [[text, 0.5, 0.95, '#ffffff']]); s.rotation.x = -Math.PI / 2; s.position.set(0, 0.136, z); battery.add(s); }; sign('+', -0.135); sign('–', 0.15);
  battery.position.set(-1.15, TOP + 0.16, -0.15); root.add(battery, box(0.34, 0.05, 0.72, oak, -1.15, TOP + 0.02, -0.15, 0.02)); for (const s of [-1, 1]) root.add(box(0.035, 0.12, 0.34, oak, -1.15 + s * 0.15, TOP + 0.09, -0.13, 0.012));
  for (const z of [-0.45, 0.14]) root.add(box(0.14, 0.24, 0.022, brass, -1.15, TOP + 0.13, z, 0.008));
  const batteryHit = touchBox(0.6, 0.5, 0.9, -1.15, TOP + 0.15, -0.15); root.add(batteryHit);
  /* bulb: clear glass, a fine coiled tungsten wire on two posts, a screw base in a white china holder */
  const clear = glass('#fbfcff', 0.2); clear.emissive = new THREE.Color('#ffcf4a'); clear.emissiveIntensity = 0;
  const bulb = mesh(new THREE.LatheGeometry(new THREE.SplineCurve([[0.001, 0.34], [0.14, 0.31], [0.25, 0.17], [0.23, 0], [0.12, -0.16], [0.1, -0.24]].map(([a, b]) => new THREE.Vector2(a, b))).getPoints(48), 64), clear, BULB.x, BULB.y + 0.08, BULB.z); bulb.castShadow = false;
  const hot = new THREE.MeshStandardMaterial({ color: '#6b6470', emissive: '#ffb21c', emissiveIntensity: 0, roughness: 0.4 }), coil = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 121 }, (_, i) => new THREE.Vector3(-0.1 + i / 600, 0.13 + Math.sin((i / 120) * Math.PI) * 0.03 + Math.sin(i * 0.8) * 0.014, Math.cos(i * 0.8) * 0.014))), 420, 0.0042, 5), hot, BULB.x, BULB.y, BULB.z);
  const screw = [[0.108, 0.19]]; for (let i = 0; i <= 40; i++) screw.push([0.108 + Math.sin((i / 40) * Math.PI * 8) * 0.007, 0.17 - (i / 40) * 0.15]); screw.push([0.06, 0]);
  root.add(bulb, coil, mesh(new THREE.LatheGeometry(screw.reverse().map(([a, b]) => new THREE.Vector2(a, b)), 48), brass, BULB.x, BULB.y - 0.32, BULB.z), mesh(new THREE.LatheGeometry([[0.001, 0], [0.26, 0], [0.265, 0.03], [0.24, 0.06], [0.17, 0.09], [0.15, 0.2], [0.13, 0.215], [0.115, 0.2]].map(([a, b]) => new THREE.Vector2(a, b)), 56), matte('#ffffff', 0.3), BULB.x, TOP, BULB.z), mesh(new THREE.SphereGeometry(0.028, 20, 14), glass('#dcecff', 0.6), BULB.x, BULB.y - 0.02, BULB.z));
  for (const s of [-1, 1]) { const p = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.03, -0.17], [0.03, -0.03], [0.1, 0.06], [0.1, 0.135]].map(([a, b]) => new THREE.Vector3(s * a, b, 0))), 20, 0.0055, 8), steel, BULB.x, BULB.y, BULB.z); root.add(p); }
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g2 = cv.getContext('2d'), gr = g2.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, 'rgba(255,240,170,1)'); gr.addColorStop(0.4, 'rgba(255,214,90,.45)'); gr.addColorStop(1, 'rgba(255,200,60,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: 0 })); halo.position.set(BULB.x, BULB.y + 0.16, BULB.z + 0.1); halo.scale.setScalar(1.7); halo.raycast = () => {}; root.add(halo);

  /* the whole way around, minus end first, for the sparks */
  const way = [], add = (c, n) => way.push(...c.getSpacedPoints(n).reverse()); add(curves[2], 40); way.push(new THREE.Vector3(0, TOP + 0.2, 0.2)); add(curves[1], 60); const up = [[0.07, -0.36], [0.03, -0.17], [0.03, -0.03], [0.1, 0.06], [0.1, 0.13]]; for (const [a, b] of up) way.push(new THREE.Vector3(a, BULB.y + b, BULB.z)); for (const [a, b] of up.reverse()) way.push(new THREE.Vector3(-a, BULB.y + b, BULB.z)); add(curves[0], 40); way.push(new THREE.Vector3(-1.15, TOP + 0.16, -0.15));
  const loop = new THREE.CatmullRomCurve3(way, true, 'centripetal').getSpacedPoints(400), sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.036, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffe14a' }), SPARKS), m4 = new THREE.Matrix4(); sparks.frustumCulled = false; sparks.raycast = () => {}; sparks.visible = false; root.add(sparks); let along = 0;

  /* a little stud in front of each thing remembers what happened: gold for light, gray for no light */
  const gold = new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb400', emissiveIntensity: 0.6, roughness: 0.3 }), gray = matte('#59607a', 0.5), blank = matte('#ffd9bb', 0.6), dotShape = new THREE.SphereGeometry(0.035, 24, 16);
  const items = GOODS.map((spec, i) => {
    const body = new THREE.Group(), look = things[spec.id](), hit = touchBox(0.5, 0.45, 0.5, 0, 0, 0), home = new THREE.Vector3((i - 2.5) * 0.52, TOP + 0.05 + spec.half, TRAY - 0.03); look.scale.setScalar(spec.size); body.add(look, hit); body.position.copy(home); body.rotation.y = spec.half < 0.05 ? 0.4 : -0.35;
    const stud = mesh(dotShape, blank, home.x, TOP + 0.045, TRAY + 0.205); stud.scale.y = 0.5; root.add(body, stud);
    return { ...spec, body, hit, home, stud, tilt: body.rotation.y, t: 1, from: new THREE.Vector3(), goal: home };
  });
  /* a board for the story: a lamp from 1880, whose glowing thread was burnt bamboo */
  const art = (x, w, h) => {
    x.fillStyle = '#fff6dd'; x.fillRect(0, 0, w, h); const s = h / 100; x.lineCap = x.lineJoin = 'round';
    x.strokeStyle = '#4e9145'; for (const [a, tall] of [[20, 78], [33, 64]]) { x.lineWidth = 7 * s; x.strokeStyle = '#6db35a'; x.beginPath(); x.moveTo(a * s, 90 * s); x.lineTo(a * s, (90 - tall) * s); x.stroke(); x.strokeStyle = '#3d7a37'; x.lineWidth = 1.6 * s; for (let k = 8; k < tall; k += 14) { x.beginPath(); x.moveTo((a - 4) * s, (90 - k) * s); x.lineTo((a + 4) * s, (90 - k) * s); x.stroke(); } x.fillStyle = '#5da53c'; for (const [d, k] of [[1, tall - 6], [-1, tall - 20]]) { x.beginPath(); x.ellipse((a + d * 9) * s, (90 - k) * s, 8 * s, 2.4 * s, d * -0.5, 0, 7); x.fill(); } }
    x.fillStyle = '#1d2142'; x.beginPath(); x.moveTo(52 * s, 46 * s); x.lineTo(62 * s, 46 * s); x.lineTo(62 * s, 41 * s); x.lineTo(70 * s, 50 * s); x.lineTo(62 * s, 59 * s); x.lineTo(62 * s, 54 * s); x.lineTo(52 * s, 54 * s); x.fill();
    const q = x.createRadialGradient(105 * s, 40 * s, 4 * s, 105 * s, 40 * s, 40 * s); q.addColorStop(0, 'rgba(255,196,40,.9)'); q.addColorStop(1, 'rgba(255,214,90,0)'); x.fillStyle = q; x.fillRect(65 * s, 0, 80 * s, 82 * s);
    x.fillStyle = 'rgba(255,255,255,.45)'; x.strokeStyle = '#7b86a0'; x.lineWidth = 1.8 * s; x.beginPath(); x.moveTo(97 * s, 72 * s); x.bezierCurveTo(97 * s, 58 * s, 83 * s, 52 * s, 83 * s, 34 * s); x.bezierCurveTo(83 * s, 4 * s, 127 * s, 4 * s, 127 * s, 34 * s); x.bezierCurveTo(127 * s, 52 * s, 113 * s, 58 * s, 113 * s, 72 * s); x.closePath(); x.fill(); x.stroke();
    x.strokeStyle = '#e25a12'; x.lineWidth = 2.4 * s; x.beginPath(); x.moveTo(101 * s, 62 * s); x.bezierCurveTo(99 * s, 42 * s, 95 * s, 18 * s, 105 * s, 18 * s); x.bezierCurveTo(115 * s, 18 * s, 111 * s, 42 * s, 109 * s, 62 * s); x.stroke(); x.fillStyle = '#b98232'; x.fillRect(95 * s, 71 * s, 20 * s, 15 * s); x.fillStyle = '#8a5a3c'; x.fillRect(91 * s, 86 * s, 28 * s, 6 * s);
  };
  const board = new THREE.Group(), pic = card(1.35, 0.95, art, 512); pic.material.emissive.set('#ffffff'); pic.material.emissiveMap = pic.material.map; pic.material.emissiveIntensity = 0.15; board.add(box(1.47, 1.07, 0.05, oak, 0, 0, -0.03, 0.03), pic); board.position.set(0, TOP + 0.72, 0.42); board.visible = false; root.add(board); let boardGoal = 0, boardNow = 0;

  let inside = null, power = true, out = 0, lit = 0, was = false, asked = null, told = true, still = 0; const tried = new Set(), tag = new THREE.Vector3();
  const go = (it, goal) => { it.from.copy(it.body.position); it.goal = goal; it.t = 0; sound.pop(goal === it.home ? 1.3 : 1); };
  function put(it) { if (inside) go(inside, inside.home); if (inside === it) inside = null; else { inside = it; it.spot = GAP.clone().setY(GAP.y + it.half); go(it, it.spot); } told = false; still = 0; }
  const only = (id) => { const it = items.find((o) => o.id === id); if (inside !== it) put(it); }, busy = () => items.some((i) => i.t < 1) || !told;
  function empty() { asked = null; setActions(null); if (inside) go(inside, inside.home); inside = null; power = true; told = true; tried.clear(); boardGoal = 0; items.forEach((i) => { i.stud.material = blank; i.guess = undefined; }); }
  function guess() {
    if (asked) return; if (inside) { go(inside, inside.home); inside = null; } if (!power) flip();
    asked = items[Math.floor(Math.random() * items.length)]; const it = asked; say(`Will the ${it.name} turn on the light?`);
    const pick = (g) => () => { if (asked !== it) return; asked = null; it.guess = g; put(it); setActions(null); };
    setActions([{ id: 'yes', label: 'Yes, light', icon: '<path d="M20 5a11 11 0 0 1 6 20c-1 1-1 2-1 4H15c0-2 0-3-1-4A11 11 0 0 1 20 5z" fill="#ffd23f"/><path d="M16 33h8"/>', run: pick(true) }, { id: 'no', label: 'No light', icon: '<path d="M20 5a11 11 0 0 1 6 20c-1 1-1 2-1 4H15c0-2 0-3-1-4A11 11 0 0 1 20 5z" fill="#8b8fa8"/><path d="M16 33h8"/>', run: pick(false) }]);
  }
  function flip() { power = !power; told = true; sound.click(); if (!asked) say(power ? 'The battery is back in.' : 'The battery is out. What happens to the light?'); }
  return {
    root, name: 'Light the bulb', color: '#5a5fa8', hello: 'The loop has a gap, so the bulb is off. Press Try one to fill the gap!',
    ask: ['Will this one turn on the light?', 'What is the same about the things that work?', 'What happens without the battery?'],
    home: 'Open a flashlight together. Take out the batteries, then turn one around. What happens? Only ever use small batteries, never a wall outlet.',
    science: 'Electric current flows only around a complete loop, called a circuit. Metals such as brass, steel and aluminum are good conductors because some of their electrons are free to move; wax, dry wood and rubber are insulators. Chemicals inside the battery push the electrons out of its minus end and back to its plus end. The bulb’s thread is tungsten wire, so thin that the current heats it to well over 2,000 °C, and it glows. The gold sparks are electrons, drawn far too big, far too few and much too fast: in a real wire they drift slower than a snail, but they all start together, so the light comes on at once.',
    show: () => [(asked ?? items.find((i) => i !== inside && !tried.has(i.id)) ?? items[0]).body.position],
    names: [['Battery', () => (boardNow > 0.2 ? null : tag.set(-1.5, TOP + 0.03, 0.12))], ['Bulb', () => (boardNow > 0.2 ? null : tag.set(0.42, TOP + 0.62, -0.55))], ['Gap', () => (inside || boardNow > 0.2 ? null : tag.set(0, TOP + 0.05, 0.43))], ['Wire', () => (boardNow > 0.2 ? null : tag.set(1.02, TOP + 0.03, -0.3))]],
    next: () => (asked || busy() ? null : !power ? 'battery' : tried.size < items.length ? 'try' : 'guess'),
    view: { at: [0, 1.1, 0.12], w: 3.4, h: 1.9, pitch: 0.55 },
    facts: ['Electricity has to go all the way around in a loop. A gap stops it!', 'Metal lets electricity through. The key, the spoon and the foil are metal.', 'Wax, wood and rubber stop electricity. That is why wires wear a rubbery coat!', 'Chemicals inside the battery push the electricity. No battery, no light!'],
    story: [
      { say: 'This is the story of how a tiny wire makes light.', do: empty, hold: 1.5, see: null },
      { say: 'Inside the battery are special chemicals. They push electricity out of one end and back into the other.', hold: 3, see: { at: [-0.95, 0.9, -0.1], w: 1.5, h: 1, pitch: 0.65 } },
      { say: 'But look, the loop has a gap! Electricity cannot get across, so the bulb is dark.', hold: 3, see: { at: [0, 0.95, 0], w: 2, h: 1.4, pitch: 0.65 } },
      { say: 'Let us try a wax crayon. No light! Wax stops electricity.', do() { only('crayon'); }, hold: 3.5 },
      { say: 'Now a brass key. Brass is a metal, and metal lets electricity through. Light!', do() { only('key'); }, hold: 3.5, see: null },
      { say: 'The wire inside the bulb is thinner than a hair. Electricity makes it so hot that it glows!', hold: 4, see: { at: [0, 1.28, -0.5], w: 1.2, h: 0.95, pitch: 0.2 } },
      { say: 'Long ago, Thomas Edison and his helpers tried many things for that glowing thread. One that worked was burnt bamboo!', do() { boardGoal = 1; }, hold: 5, see: { at: [0, 1.42, 0.42], w: 1.75, h: 1.25, pitch: 0.1 } },
      { say: 'Lewis Latimer found a better way to make the threads. Then more homes could have electric light.', hold: 4 },
      { say: 'Out comes the battery. No push, no light!', do() { boardGoal = 0; power = false; sound.click(); }, hold: 3, see: null },
      { say: 'Battery in, and the loop is whole again. What will you try in the gap?', do() { power = true; sound.click(); }, hold: 2.5 },
    ],
    actions: [
      { id: 'try', label: 'Try one', icon: '<path d="M4 26h9M27 26h9" stroke-width="5"/><path d="M20 4v13M14 12l6 6 6-6" stroke-width="4"/><rect x="14" y="22" width="12" height="9" rx="3" fill="#ffc62e"/>', run() { if (asked || items.some((i) => i.t < 1)) return; if (!power) power = true; const left = items.filter((i) => i !== inside && !tried.has(i.id)); put(left[0] ?? items[(items.indexOf(inside) + 1) % items.length]); } },
      { id: 'guess', label: 'Guess first', icon: '<path d="M13 14c0-5 3-8 7.500-8S28 9 28 13c0 5-7 5-7 11" stroke-width="5"/><path d="M21 33h.1" stroke-width="6"/>', run: guess },
      { id: 'battery', label: 'Battery', icon: '<rect x="4" y="12" width="28" height="16" rx="4" fill="#1d2142"/><path d="M24 12h4a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4h-4z" fill="#f2b632"/><path d="M36 17v6" stroke-width="4"/>', run: flip },
      { id: 'again', label: 'Start over', icon: '<path d="M8 20a12 12 0 1 0 4-9" stroke-width="5"/><path d="M11 3v9h9" stroke-width="4"/>', run() { empty(); sound.pop(0.8); say('All clear! What will you try first?'); } },
    ],
    items, get lit() { return lit; },
    leave() { asked = null; boardGoal = 0; },
    tap(ray) {
      if (asked) return; const h = ray.intersectObjects([batteryHit, ...items.map((i) => i.hit)])[0]; if (!h) return;
      h.object === batteryHit ? flip() : put(items.find((i) => i.hit === h.object));
    },
    update(dt, t, active) {
      if (!document.body.classList.contains('telling')) boardGoal = 0;
      for (const it of items) {
        if (it.t < 1) { it.t = Math.min(1, it.t + dt / 0.55); const s = it.t * it.t * (3 - 2 * it.t); it.body.position.lerpVectors(it.from, it.goal, s); it.body.position.y += Math.sin(s * Math.PI) * 0.45; it.body.rotation.y = THREE.MathUtils.lerp(it.body.rotation.y, it.goal === it.home ? it.tilt : 0, s); if (it.t === 1) it.metal ? sound.clink(1.1) : sound.thud(); }
        else if (it === asked) it.body.position.y = it.home.y + 0.12 + Math.sin(t * 4) * 0.05; else it.body.position.copy(it.goal);
      }
      out += ((power ? 0 : 1) - out) * (1 - Math.exp(-8 * dt)); battery.position.set(-1.15 - out * 0.05, TOP + 0.16 + out * 0.4, -0.15 + out * 0.1);
      const joined = power && out < 0.1 && inside?.t === 1 && !!inside.metal; if (joined !== was) { was = joined; if (active && joined) sound.chime(); }
      lit += ((joined ? 1 : 0) - lit) * (1 - Math.exp(-14 * dt)); clear.emissiveIntensity = 0.45 * lit; hot.emissiveIntensity = 4 * lit; halo.material.opacity = 0.6 * lit; clear.opacity = 0.2 + 0.12 * lit;
      sparks.visible = joined; if (joined) { along = (along + dt * 0.09) % 1; for (let i = 0; i < SPARKS; i++) { const p = loop[Math.floor(((along + i / SPARKS) % 1) * 400)]; sparks.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)); } sparks.instanceMatrix.needsUpdate = true; }
      boardNow += (boardGoal - boardNow) * (1 - Math.exp(-6 * dt)); board.visible = boardNow > 0.01; board.scale.setScalar(Math.max(0.001, boardNow));
      still = inside?.t === 1 ? still + dt : 0;
      if (!told && !inside) told = true;
      if (!told && still > 0.7) {
        told = true; const it = inside, right = it.guess === joined, lead = it.guess === undefined ? '' : right ? 'You guessed it! ' : 'What a surprise! '; it.guess = undefined; if (power) { tried.add(it.id); it.stud.material = it.metal ? gold : gray; }
        if (active) say(lead + (joined ? `Light! The ${it.name} is metal. It lets electricity through.` : !power ? 'No light. Look, the battery is out!' : `No light. The ${it.name} does not let electricity through.`));
      }
    },
  };
}
