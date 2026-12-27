import * as THREE from 'three';
import { bakeAll, blade, box, bumps, cutout, glass, matte, mesh, metal, narrator, rock, surface, table, touchBox, water, wood } from './things.js';

// Growing up. Young children expect baby animals only to get bigger, so here are two that change completely: a monarch
// butterfly on milkweed, the only plant its caterpillars eat, and a frog, whose back legs come before its front legs and whose
// tail shrinks last. Each needs the right thing at each step: time in the egg, food while it grows, then time again.
// Every step it leaves behind stays on the front shelf in order, so before and after can be seen together.
const TOP = 0.7, STAGE = new THREE.Vector3(0, TOP + 0.1, -0.2), S = THREE.MathUtils.smoothstep, MEALS = 3, V = (x, y, z) => new THREE.Vector3(x, y, z), GREEN = '#5da53c';
const LIVES = {
  butterfly: { names: ['egg', 'caterpillar', 'chrysalis', 'butterfly'], tags: ['Egg', 'Caterpillar', 'Chrysalis', 'Monarch butterfly'], food: 'Munch, munch! It eats milkweed leaves.', full: 'So big and full! Now it needs time.', hungry: 'It needs to eat first. Give it some milkweed leaves!',
    say: ['A tiny egg on a milkweed leaf! What will come out?', 'A caterpillar! It is so hungry. Can you feed it?', 'It hung upside down and became a chrysalis. Shh, it is changing inside!', 'A monarch butterfly! It was a caterpillar before!'] },
  frog: { names: ['eggs', 'tadpole', 'tadpole with back legs', 'froglet', 'frog'], tags: ['Frog eggs', 'Tadpole', 'Back legs!', 'Froglet', 'Frog'], food: 'Nibble, nibble! It eats green algae.', full: 'It grew and grew! Now it needs time.', hungry: 'It needs to eat first. Give it some green algae!',
    say: ['Frog eggs in clear jelly! What will come out?', 'A tadpole! It breathes in the water, like a fish. Can you feed it?', 'Look, it grew back legs!', 'Now front legs too! Its tail is shrinking.', 'A frog! It was a tadpole before!'] },
};
const ball = (r, m, x, y, z, a = 1, b = 1, c = 1) => { const o = mesh(r < 0.02 ? new THREE.SphereGeometry(r, 14, 10) : new THREE.SphereGeometry(r, 30, 22), m, x, y, z); o.scale.set(a, b, c); return o; };
const tube = (pts, r, m, n = 24) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), n, r, 9), m);
const black = matte('#1d1b20', 0.45), shine = matte('#0d0b0d', 0.1), milk = matte('#fbf6e6', 0.55);
/* a soft body made from one ball: `f(x, y, z)` moves each point, `paint(x, y, z)` colors it */
function body(f, paint, rough = 0.5) {
  const g = new THREE.SphereGeometry(1, 52, 36), p = g.attributes.position, cols = [], c = new THREE.Color(), q = [0, 0, 0];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); c.set(paint(x, y, z)); cols.push(c.r, c.g, c.b); f(x, y, z, q); p.setXYZ(i, ...q); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals(); return mesh(g, surface(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: rough, clearcoat: 0.6, clearcoatRoughness: 0.25 }), 'skin'));
}
const lerpHex = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(k, 0, 1)).getHexString();

/* the monarch's wings, painted once: orange between black veins, a black edge with two rows of white spots */
let wingArt = null;
function wings() {
  if (wingArt) return wingArt;
  const paint = (edge, veins, spots) => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), P = ([a, b]) => [40 + a * 440, 480 - b * 440], line = new THREE.SplineCurve([...edge, edge[0]].map((e) => new THREE.Vector2(...P(e)))).getPoints(120), path = new Path2D(); line.forEach((v, i) => (i ? path.lineTo(v.x, v.y) : path.moveTo(v.x, v.y))); path.closePath();
    x.fillStyle = '#17141a'; x.fill(path); const cx = line.reduce((s, v) => s + v.x, 0) / line.length, cy = line.reduce((s, v) => s + v.y, 0) / line.length;
    x.save(); x.translate(cx, cy); x.scale(0.8, 0.8); x.translate(-cx, -cy); const g = x.createRadialGradient(40, 480, 40, 40, 480, 520); g.addColorStop(0, '#f08a1c'); g.addColorStop(1, '#e8640f'); x.fillStyle = g; x.fill(path); x.restore();
    x.save(); x.clip(path); x.strokeStyle = '#17141a'; x.lineCap = 'round'; for (const [w, ...q] of veins) { x.lineWidth = w; x.beginPath(); q.forEach((e, i) => (i ? x.lineTo(...P(e)) : x.moveTo(...P(e)))); x.stroke(); } x.fillStyle = '#ffffff'; for (let k = 0; k < 46; k++) { const v = line[Math.floor((spots[0] + (k / 46) * (spots[1] - spots[0])) * 120)], d = k % 2 ? 0.945 : 0.89; x.beginPath(); x.arc(cx + (v.x - cx) * d, cy + (v.y - cy) * d, k % 2 ? 4.5 : 6, 0, 7); x.fill(); } x.restore();
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.65 });
  };
  const fore = paint([[0, 0], [0.12, 0.42], [0.42, 0.82], [0.8, 1], [0.95, 0.94], [0.86, 0.7], [0.8, 0.42], [0.66, 0.2], [0.3, 0.02]], [[15, [0, 0], [0.3, 0.42], [0.72, 0.9]], [9, [0, 0], [0.36, 0.3], [0.84, 0.72]], [8, [0.36, 0.3], [0.8, 0.5]], [8, [0.3, 0.2], [0.74, 0.3]], [8, [0, 0], [0.62, 0.14]], [9, [0.3, 0.42], [0.46, 0.4], [0.36, 0.3]]], [0.32, 0.86]);
  const hind = paint([[0, 0.78], [0.3, 0.95], [0.62, 0.9], [0.84, 0.66], [0.86, 0.38], [0.66, 0.12], [0.4, 0.04], [0.16, 0.24]], [[9, [0, 0.78], [0.3, 0.6], [0.8, 0.66]], [8, [0.3, 0.6], [0.8, 0.44]], [8, [0.28, 0.54], [0.66, 0.2]], [8, [0.24, 0.52], [0.42, 0.08]], [8, [0, 0.78], [0.2, 0.3]], [9, [0.06, 0.74], [0.34, 0.76], [0.8, 0.78]]], [0.2, 0.86]);
  return (wingArt = { fore, hind });
}
const twig = () => { const m = matte('#7b5638', 0.9, 'soil'), g = new THREE.Group(); g.add(tube([[-0.3, 0, 0], [-0.31, 0.4, 0.01], [-0.27, 0.75, 0], [-0.1, 0.89, 0], [0.32, 0.86, 0]], 0.024, m, 40)); const l = blade(0.32, 0.15, GREEN); l.position.set(0.34, 0.9, 0.02); l.rotation.set(0.2, 0.3, 0.3); const k = blade(0.26, 0.12, GREEN); k.position.set(-0.36, 0.55, 0.03); k.rotation.set(0.1, 2.7, 0.3); g.add(l, k); return bakeAll(g); };

/* one figure for each step; `move(t, big, change, age)` keeps it alive. All face +X. `change` runs 0 to 1 just before the next step. */
const BUILD = {
  butterfly: [
    () => {
      const g = new THREE.Group(), leaf = blade(0.95, 0.42, GREEN); leaf.position.y = 0.06; const ribs = new THREE.SphereGeometry(0.06, 48, 24), p = ribs.attributes.position; // monarch eggs are cream, pointed and ridged
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (1 + 0.045 * Math.cos(Math.atan2(z, x) * 16)) * (1 - 0.3 * Math.max(0, y / 0.06)); p.setXYZ(i, x * k, y * 1.35, z * k); } ribs.computeVertexNormals(); const egg = mesh(ribs, matte('#fff3cc', 0.4), 0.02, 0.2, 0.07); g.add(leaf, egg); return { g, move: (t, big, change = 0) => { egg.rotation.z = Math.sin(t * 9) * 0.1 * Math.max(0, Math.sin(t * 1.3)) + Math.sin(t * 34) * 0.12 * change; } };
    },
    () => {
      const g = new THREE.Group(), segs = [], N = 11, skin = surface(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.3 }), 'skin');
      const ring = new THREE.LatheGeometry(Array.from({ length: 25 }, (_, i) => { const u = i / 24; return new THREE.Vector2(0.082 * Math.sin(Math.PI * (0.06 + 0.88 * u)) ** 0.42, (u - 0.5) * 0.13); }), 32).rotateZ(-Math.PI / 2), px = ring.attributes.position, cols = [], c = new THREE.Color(); for (let i = 0; i < px.count; i++) { const u = px.getX(i) / 0.13 + 0.5; c.set(u < 0.16 ? '#f8f5ea' : u < 0.36 ? '#19171c' : u < 0.62 ? '#ffd21c' : u < 0.8 ? '#19171c' : '#f8f5ea'); cols.push(c.r, c.g, c.b); } ring.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      for (let i = 0; i < N; i++) {
        const s = new THREE.Group(), end = i === 0 || i === N - 1; const m = mesh(ring, skin); m.scale.setScalar(end ? 0.86 : 1); s.add(m); const legs = new THREE.Group();
        if (i >= 8) for (const z of [-1, 1]) legs.add(tube([[0, -0.06, z * 0.03], [0.012, -0.09, z * 0.045], [0.03, -0.103, z * 0.045]], 0.008, black, 8)); // three pairs of true legs
        else if ((i >= 2 && i <= 5) || i === 0) for (const z of [-1, 1]) legs.add(ball(0.021, black, 0, -0.082, z * 0.036, 1, 1, 1)); // five pairs of soft gripping legs
        if (i === N - 1 || i === 1) for (const z of [-1, 1]) { const L = i === 1 ? 0.6 : 1; legs.add(tube([[0, 0.065, z * 0.035], [(i === 1 ? -0.03 : 0.05) * L, 0.065 + 0.075 * L, z * 0.06], [(i === 1 ? -0.07 : 0.1) * L, 0.065 + 0.11 * L, z * 0.08]], 0.0075, black, 12)); }
        if (legs.children.length) s.add(bakeAll(legs)); if (i === N - 1) { const h = new THREE.Group(); h.add(ball(0.062, black, 0.078, -0.012, 0, 0.85, 1, 1)); for (const z of [-1, 1]) { h.add(tube([[0.1, 0.045, z * 0.012], [0.133, 0, z * 0.02], [0.12, -0.05, z * 0.03]], 0.005, matte('#ffd21c', 0.5), 10), ball(0.008, milk, 0.125, -0.022, z * 0.036)); } s.add(bakeAll(h)); } g.add(s); segs.push(s);
      }
      const stick = twig(); g.add(stick); const flat = V(0, 0, 0), hang = V(0, 0, 0); // when it is ready it hangs from its tail in the shape of a J
      return { g, move: (t, big, change = 0) => { const k = S(change, 0, 0.45); stick.visible = k > 0.01; stick.scale.setScalar(Math.max(0.01, k)); segs.forEach((s, i) => { const w = Math.max(0, Math.sin(t * 3.4 + i * 0.62)) * (1 - k), u = i / (N - 1), curl = S(u, 0.55, 1) * 2.1; flat.set((i - (N - 1) / 2) * 0.098, 0.105 + w * 0.045, 0); hang.set(0.02 + 0.16 * (1 - Math.cos(curl)) * 0.75, 0.79 - Math.min(u, 0.62) * 0.98 - 0.11 * Math.sin(curl) + (curl > 1.57 ? 0.03 * (curl - 1.57) : 0), 0); s.position.lerpVectors(flat, hang, k); s.rotation.z = k * (-Math.PI / 2 + curl); s.rotation.x = Math.sin(t * 20) * 0.05 * k; }); } };
    },
    () => {
      const g = new THREE.Group(), sway = new THREE.Group(); sway.position.y = 0.85; g.add(twig(), sway);
      const pts = [[0.001, 0], [0.014, -0.012], [0.016, -0.045], [0.045, -0.07], [0.1, -0.125], [0.126, -0.19], [0.13, -0.225], [0.122, -0.26], [0.112, -0.34], [0.078, -0.44], [0.03, -0.505], [0.001, -0.515]].map(([x, y]) => new THREE.Vector2(x, y)), jade = matte('#86cf9a', 0.35), gold = metal('#f3c437', 0.2), marks = new THREE.Group();
      sway.add(mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(60).map((v) => v.setX(Math.max(0, v.x))).reverse(), 48), jade), mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.055, 14), black, 0, -0.02, 0)); const band = mesh(new THREE.TorusGeometry(0.1285, 0.0065, 8, 48).rotateX(Math.PI / 2), black, 0, -0.2, 0); sway.add(band);
      for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; marks.add(ball(0.0085, gold, Math.cos(a) * 0.131, -0.212, Math.sin(a) * 0.131)); } for (const [a, y, r] of [[0.5, -0.42, 0.088], [1.4, -0.45, 0.072], [2.3, -0.42, 0.088], [0.9, -0.34, 0.112], [2, -0.34, 0.112], [3.6, -0.42, 0.088], [4.9, -0.42, 0.088]]) marks.add(ball(0.009, gold, Math.cos(a) * r, y, Math.sin(a) * r)); sway.add(bakeAll(marks));
      const ripe = new THREE.Color('#3a2220'), fresh = jade.color.clone(); return { g, move: (t, big, change = 0) => { sway.rotation.z = Math.sin(t * 7) * 0.07 * Math.max(0, Math.sin(t * 0.9)) + Math.sin(t * 26) * 0.05 * change; jade.color.lerpColors(fresh, ripe, S(change, 0, 0.8)); } }; // just before it opens, the dark wings show through
    },
    () => {
      const g = new THREE.Group(), fly = new THREE.Group(), core = new THREE.Group(), art = wings(); g.add(fly); core.add(ball(0.036, black, 0.05, 0, 0, 1.7, 1.05, 1), ball(0.026, black, -0.09, -0.008, 0, 4, 1, 1), ball(0.031, black, 0.135, 0.008, 0)); for (const z of [-1, 1]) { core.add(ball(0.014, shine, 0.15, 0.014, z * 0.02), tube([[0.15, 0.03, z * 0.012], [0.21, 0.09, z * 0.04], [0.27, 0.13, z * 0.06]], 0.0042, black, 14), ball(0.009, black, 0.274, 0.133, z * 0.061)); for (let k = 0; k < 6; k++) core.add(ball(0.0055, milk, 0.03 + (k % 3) * 0.03, 0.012 - Math.floor(k / 3) * 0.02, z * 0.034)); for (let k = 0; k < 2; k++) core.add(tube([[0.06 - k * 0.04, -0.02, z * 0.02], [0.07 - k * 0.05, -0.06, z * 0.05], [0.09 - k * 0.07, -0.1, z * 0.055]], 0.0042, black, 10)); } fly.add(bakeAll(core));
      const geo = (w) => new THREE.PlaneGeometry(w, w, 6, 6).translate(w * 0.42, w * 0.44, 0), flaps = [-1, 1].map((s) => { const w = new THREE.Group(), a = mesh(geo(0.52), art.fore, 0.05, 0.02, s * 0.004), b = mesh(geo(0.44), art.hind, 0.03, 0.02, 0); a.rotation.y = 0; a.rotation.z = 0.32; b.scale.x = -1; b.rotation.z = -0.02; b.geometry.translate(0, -0.25, 0); w.add(a, b); w.position.z = s * 0.012; w.rotation.order = 'YXZ'; fly.add(w); return { w, s }; });
      return { g, move: (t, big, change, age = 9) => { const open = big ? S(age, 0.4, 2.6) : 1, away = big ? S(age, 2.8, 4) : 0, f = 0.85 + Math.sin(t * (away ? 8 : 1.8)) * 0.6 * (0.3 + 0.7 * open); flaps.forEach(({ w, s }) => { w.rotation.x = s * f; w.scale.set(0.45 + 0.55 * open, 0.3 + 0.7 * open, 1); }); // new wings come out small and crumpled, then fill and dry
        fly.rotation.set(0, away * (Math.cos(t * 0.8) > 0 ? 0.5 : -0.5), 0.2 + (big ? 0.1 : 0)); fly.position.set(Math.sin(t * 0.8) * 0.42 * away, (big ? 0.24 : 0.16) + away * (0.42 + Math.sin(t * 1.7) * 0.12), Math.cos(t * 0.8) * 0.12 * away); } };
    },
  ],
  frog: [
    () => { const g = new THREE.Group(), jelly = glass('#e6f8ff', 0.3), top = new THREE.Group(), seen = new THREE.Group(); for (let i = 0; i < 19; i++) { const a = i * 2.4, q = 0.062 * Math.sqrt(i), y = 0.12 + (i % 3) * 0.055; seen.add(ball(0.072, jelly, Math.cos(a) * q, y, Math.sin(a) * q)); top.add(ball(0.027, black, Math.cos(a) * q, y + 0.004, Math.sin(a) * q), ball(0.026, milk, Math.cos(a) * q, y - 0.004, Math.sin(a) * q)); } const clear = bakeAll(seen); clear.children.forEach((m) => (m.castShadow = false)); g.add(bakeAll(top), clear); return { g, move: (t, big, change = 0) => { g.rotation.z = Math.sin(t * 1.4) * 0.03 + Math.sin(t * 30) * 0.03 * change; } }; },
    () => tadpole(0), () => tadpole(1), () => froggy(true), () => froggy(false),
  ],
};
function tadpole(legs) {
  const g = new THREE.Group(), f = new THREE.Group(), tail = new THREE.Group(), dark = legs ? '#5f6a35' : '#4a4a35', pale = legs ? '#c9c48a' : '#a79f72', flecks = (x, y, z) => bumps(x * 6 + 2, y * 6, z * 6, 2); g.add(f); f.add(tail);
  f.add(body((x, y, z, q) => { q[0] = 0.05 + x * (x > 0 ? 0.17 : 0.2); q[1] = y * 0.13 * (1 - 0.25 * Math.max(0, -x)); q[2] = z * 0.15 * (1 - 0.45 * Math.max(0, -x) ** 2); }, (x, y, z) => lerpHex(lerpHex(dark, '#23251b', flecks(x, y, z) * 2.2), pale, S(-y, 0.15, 0.6)), 0.4));
  const parts = new THREE.Group(); for (const s of [-1, 1]) parts.add(ball(0.027, matte('#d9a93a', 0.2), 0.135, 0.062, s * 0.092), ball(0.018, shine, 0.145, 0.07, s * 0.106)); parts.add(tube([[0.208, -0.028, -0.035], [0.219, -0.034, 0], [0.208, -0.028, 0.035]], 0.007, matte('#2b2a20', 0.6), 10));
  if (legs) { const skin = matte('#6b7639', 0.45); for (const s of [-1, 1]) { parts.add(tube([[-0.1, -0.05, s * 0.06], [-0.17, -0.07, s * 0.15], [-0.08, -0.12, s * 0.2], [-0.15, -0.16, s * 0.2]], 0.02, skin, 26)); for (const k of [-1, 0, 1]) parts.add(tube([[-0.15, -0.16, s * 0.2], [-0.2 - Math.abs(k) * -0.01, -0.175, s * 0.2 + k * 0.035]], 0.0085, skin, 6)); } } f.add(bakeAll(parts));
  const L = legs ? 0.46 : 0.54, fin = surface(new THREE.MeshPhysicalMaterial({ color: legs ? '#9aa066' : '#8b8763', transparent: true, opacity: 0.62, side: THREE.DoubleSide, roughness: 0.3, clearcoat: 0.6 }), 'skin'), blade2 = cutout([[0.02, 0.03], [-L * 0.3, 0.115], [-L * 0.68, 0.09], [-L, 0], [-L * 0.68, -0.09], [-L * 0.3, -0.1], [0.02, -0.03]], 0.002, fin); blade2.castShadow = false; tail.position.x = -0.11; tail.add(blade2, body((x, y, z, q) => { q[0] = -L * 0.42 + x * L * 0.5; const k = 0.5 + 0.5 * x; q[1] = y * (0.008 + 0.045 * k); q[2] = z * (0.006 + 0.036 * k); }, (x, y, z) => lerpHex(dark, '#23251b', flecks(x * 2, y, z) * 2), 0.4));
  return { g, move: (t, big, change = 0) => { tail.rotation.y = Math.sin(t * (big ? 9 : 3)) * 0.5; f.position.set(Math.sin(t * 0.7) * (big ? 0.1 : 0), 0.25 + Math.sin(t * 2) * 0.02, 0); f.rotation.y = Math.sin(t * (big ? 9 : 3) + 1) * 0.07 + Math.sin(t * 40) * 0.05 * change; } };
}
function froggy(young) {
  const g = new THREE.Group(), f = new THREE.Group(), top = young ? '#6f8f3c' : '#4fa336', spot = young ? '#48602a' : '#2c6b26', skin = matte(top, 0.4), parts = new THREE.Group(), tail = new THREE.Group(); g.add(f);
  const trunk = body((x, y, z, q) => { const nose = Math.max(0, x); q[0] = 0.02 + x * 0.27; q[1] = 0.185 + x * 0.105 + y * (0.135 - 0.045 * nose) * (y < 0 ? 0.95 : 1); q[2] = z * (0.185 - 0.05 * nose * nose - 0.02 * Math.max(0, -x)); }, (x, y, z) => lerpHex(lerpHex(top, spot, S(bumps(x * 4.5 + 5, y * 3, z * 4.5, 2), 0.12, 0.3) * 0.85), '#f1edc6', S(-y - 0.25 * Math.max(0, x), 0.05, 0.3)), 0.35); f.add(trunk);
  for (const s of [-1, 1]) {
    parts.add(ball(0.056, skin, 0.165, 0.315, s * 0.098), ball(0.047, matte('#e2ab32', 0.15), 0.178, 0.325, s * 0.115), ball(0.026, shine, 0.194, 0.33, s * 0.146, 1.35, 0.72, 0.6), ball(0.027, matte(spot, 0.5), 0.085, 0.262, s * 0.158, 1, 1, 0.3), ball(0.006, shine, 0.282, 0.262, s * 0.028));
    parts.add(ball(0.088, skin, -0.13, 0.115, s * 0.165, 1.55, 0.95, 0.62), tube([[-0.01, 0.12, s * 0.2], [-0.12, 0.045, s * 0.225], [-0.21, 0.035, s * 0.215]], 0.03, skin, 18), tube([[-0.21, 0.03, s * 0.22], [-0.08, 0.018, s * 0.245], [0.02, 0.014, s * 0.26]], 0.019, skin, 18));
    for (const k of [-1, 0, 1, 2]) parts.add(tube([[0, 0.015, s * 0.258], [0.1 - Math.abs(k) * 0.008, 0.009, s * (0.27 + k * 0.034)]], 0.008, skin, 6)); const web = cutout([[0, 0.012], [0.095, 0.075], [0.1, 0], [0.09, -0.032], [0, -0.012]], 0.001, matte('#8fbf62', 0.5), false); web.rotation.x = -Math.PI / 2 * -s; web.position.set(0, 0.008, s * 0.264); parts.add(web); // webbed back feet
    parts.add(tube([[0.12, 0.17, s * 0.12], [0.11, 0.09, s * 0.185], [0.17, 0.02, s * 0.16]], 0.025, skin, 18)); for (const k of [-1, 0, 1]) parts.add(tube([[0.17, 0.014, s * 0.16], [0.235 - Math.abs(k) * 0.012, 0.009, s * 0.16 + k * 0.034]], 0.0085, skin, 6), ball(0.012, skin, 0.238 - Math.abs(k) * 0.012, 0.011, s * 0.16 + k * 0.035));
  }
  parts.add(tube([[0.12, 0.222, -0.158], [0.24, 0.236, -0.105], [0.291, 0.243, 0], [0.24, 0.236, 0.105], [0.12, 0.222, 0.158]], 0.0055, matte('#2b4d1f', 0.6), 36)); f.add(bakeAll(parts));
  if (young) { tail.position.set(-0.2, 0.12, 0); tail.add(body((x, y, z, q) => { const k = 0.5 + 0.5 * x; q[0] = -0.12 + x * 0.16; q[1] = y * (0.012 + 0.06 * k); q[2] = z * (0.008 + 0.045 * k); }, () => '#6d7c3a', 0.4)); f.add(tail); }
  return { g, move: (t, big, change = 0) => { const k = (t * 0.4) % 1, h = big && !young ? S(k, 0.72, 0.82) - S(k, 0.82, 0.93) : 0; f.position.y = h * 0.45; f.scale.set(1, 1 + 0.022 * Math.sin(t * 5), 1); f.rotation.z = h * 0.25; if (young) { tail.scale.setScalar(Math.max(0.02, 1 - change)); tail.rotation.y = Math.sin(t * 3) * 0.25; } } };
}

export function createGrow({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.4, 2, TOP, 0.1), box(3.2, 0.06, 0.5, matte('#ffd84a', 0.5), 0, TOP + 0.02, 0.78, 0.03));
  const oak = wood('#c98f4e'), ground = mesh(new THREE.CylinderGeometry(0.72, 0.76, 0.08, 64), oak, 0, TOP + 0.04, -0.2); root.add(ground);
  /* the frog's pond is a wide glass bowl with pebbles, water plants and a rock to climb out on */
  const pond = new THREE.Group(), wet = mesh(new THREE.CylinderGeometry(0.69, 0.6, 0.4, 64), water('#62bfe0', 0.26), 0, 0.23, 0), bowl = mesh(new THREE.LatheGeometry([[0.001, 0], [0.56, 0], [0.62, 0.03], [0.72, 0.5], [0.735, 0.52], [0.72, 0.535], [0.7, 0.51]].map(([a, b]) => new THREE.Vector2(a, b)), 72), glass('#e8f8ff', 0.16)), bits = new THREE.Group(); wet.material.depthWrite = false; wet.castShadow = bowl.castShadow = false; wet.renderOrder = 2; bowl.renderOrder = 3;
  const peb = ['#a08c70', '#8b929b', '#c3b190'].map((c) => matte(c, 0.85, 'stone')); for (let i = 0; i < 46; i++) { const a = i * 2.4, q = 0.082 * Math.sqrt(i); bits.add(ball(0.045 + (i % 4) * 0.008, peb[i % 3], Math.cos(a) * q, 0.03, Math.sin(a) * q, 1.2, 0.6, 1)); }
  const weed = matte('#4d9440', 0.6); for (const [x, z, n] of [[-0.46, -0.16, 5], [-0.36, -0.36, 4], [0.05, -0.5, 4]]) for (let k = 0; k < n; k++) bits.add(tube([[x, 0.03, z], [x + (k - 2) * 0.03, 0.18, z + 0.02], [x + (k - 2) * 0.055, 0.3 + (k % 3) * 0.05, z + 0.03]], 0.009, weed, 12)); pond.add(bakeAll(bits), wet, bowl); const perch = rock(0.27, '#8f959c', 4); perch.scale.set(1.15, 0.85, 1); perch.position.set(0.36, 0.23, -0.2); pond.add(perch); pond.position.set(0, TOP + 0.02, -0.2); root.add(pond);
  const kinds = Object.fromEntries(Object.keys(LIVES).map((kind) => [kind, BUILD[kind].map((make, i, all) => {
    const main = make(), small = make(), x = (i - (all.length - 1) / 2) * (all.length === 4 ? 0.78 : 0.62); main.g.visible = small.g.visible = false; main.g.position.copy(STAGE); if (kind === 'frog') main.g.position.y = TOP + (i > 2 ? 0.43 : 0.1); main.g.rotation.y = -0.45; small.g.position.set(x, TOP + 0.05, 0.78); small.g.rotation.y = -0.45; root.add(main.g, small.g); return { main, small, x, pop: 0, left: 0, age: 0 };
  })]));
  const arrows = [0, 1, 2, 3].map(() => { const m = cutout([[-0.05, -0.05], [0.05, 0], [-0.05, 0.05]], 0.01, matte('#1d2142'), false); m.rotation.x = -Math.PI / 2; m.position.set(0, TOP + 0.06, 0.78); root.add(m); return m; });
  const lunch = new THREE.Group(), leaves = new THREE.Group(), algae = new THREE.Group(), slime = matte('#3f9a3a', 0.5, 'leaf'); for (let i = 0; i < 3; i++) { const l = blade(0.34, 0.16, GREEN); l.rotation.set(-0.2, i * 1.1, 0.1); l.position.set((i - 1) * 0.05, i * 0.03, 0); leaves.add(l); const w = ball(0.055, slime, (i - 1) * 0.07, (i % 2) * 0.03, 0, 1.1, 0.7, 1); algae.add(w, tube([[(i - 1) * 0.07, 0, 0], [(i - 1) * 0.09, 0.05, 0.05], [(i - 1) * 0.12, 0.04, 0.1]], 0.008, slime, 10)); } lunch.add(leaves, algae); lunch.visible = false; root.add(lunch);
  const hit = touchBox(1.7, 1.5, 1.2, 0, TOP + 0.65, -0.2); root.add(hit);
  let kind = 'butterfly', stage = 0, eaten = 0, plump = 0, meal = null, wait = null; const spot = new THREE.Vector3(), tag = new THREE.Vector3();
  const life = () => LIVES[kind], last = () => life().names.length - 1, needsFood = () => stage === 1 && eaten < MEALS, slow = () => (kind === 'butterfly' && stage > 0 ? 2.4 : 1.4);
  function show(k, s, hush) { kinds[kind].forEach((o) => { o.main.g.visible = o.small.g.visible = false; if (k !== kind) o.left = 0; }); kind = k; stage = s; eaten = plump = 0; meal = wait = null; kinds[k].forEach((o, i) => { o.pop = o.age = 0; if (i > s) o.left = 0; }); talk.reset(); if (!hush) talk.speak(life().say[s]); }
  function feed() {
    if (meal || wait) return; if (stage === 1) { if (eaten >= MEALS) return talk.speak('It is full and big! Now it needs time.'); meal = { t: 0 }; sound.pop(1.2); }
    else talk.speak(stage === 0 ? 'An egg does not eat. It needs time.' : stage === last() ? `The ${life().names[stage]} is all grown up!` : kind === 'butterfly' ? 'It does not eat in there. It needs time.' : stage === 3 ? 'It is not hungry now. It needs time.' : 'Now it needs time.');
  }
  function time() { if (meal || wait) return; if (needsFood()) { sound.click(); return talk.speak(life().hungry); } if (stage === last()) return talk.speak('All grown up! One day there may be new eggs. Then it all starts again!'); wait = { t: 0 }; sound.chime(); }
  return {
    root, name: 'Growing up', color: '#f7a9c4', hello: 'A tiny egg on a leaf! What will come out? Press Wait a while!',
    ask: ['What do you think will come out?', 'What did the butterfly look like before?', 'What did you look like when you were a baby?'],
    home: 'Look for eggs and caterpillars under leaves in spring, and look without touching. Then look at your child’s baby pictures together. What changed? What stayed the same?',
    science: 'Changing body shape while growing up is called metamorphosis. This is a monarch: its caterpillars eat only milkweed, for about two weeks, and then hang upside down and shed their skin to become a chrysalis, which opens after about 8 to 14 days. The butterfly comes out with small, crumpled wings and pumps fluid into them until they are flat and dry. Tadpoles breathe with gills and mostly eat algae; back legs show first, then front legs, and the tail is taken back into the body as food for the last changes. In real life each step takes days or weeks, and the figures here are much bigger than life: a monarch egg is about as big as the head of a pin.',
    show: () => [STAGE.clone().setY(TOP + 0.35)],
    names: Object.keys(LIVES).flatMap((k) => LIVES[k].tags.map((text, i) => [text, () => (k !== kind || i !== stage || wait ? null : tag.set(i > 2 ? 1 : 0.92, TOP + (i > 2 ? 0.62 : 0.3), 0.1))])),
    next: () => (wait || meal ? null : needsFood() ? 'feed' : stage === last() ? 'other' : 'time'),
    view: { at: [0, TOP + 0.62, 0.15], w: 3.3, h: 2.05, pitch: 0.36 },
    facts: ['A caterpillar and a butterfly are the same animal! It changes as it grows up.', 'Monarch caterpillars eat only one kind of plant. It is called milkweed.', 'A tadpole breathes in the water. A grown frog breathes air, and it can hop out!', 'Puppies and people change too. We get bigger, but we do not grow wings!'],
    story: [
      { say: 'This is the true story of a monarch butterfly.', do() { show('butterfly', 0, true); }, hold: 1.5, see: null },
      { say: 'It starts as an egg on a milkweed leaf. A real one is as small as the head of a pin!', hold: 3, see: { at: [0, TOP + 0.3, -0.1], w: 1.5, h: 1, pitch: 0.4 } },
      { say: 'Out comes a hungry caterpillar. It eats milkweed leaves, and nothing else.', do() { show('butterfly', 1, true); meal = { t: 0 }; }, hold: 3.5, see: { at: [0, TOP + 0.35, 0], w: 2.1, h: 1.3, pitch: 0.36 } },
      { say: 'Munch, munch, munch! It grows so fast that its skin gets too tight. So it wriggles out, with a new skin underneath!', do() { eaten = Math.max(eaten, 2); meal = { t: 0 }; }, hold: 4 },
      { say: 'When it is big enough, it hangs upside down, like the letter J.', do() { eaten = MEALS; meal = null; wait = { t: 0, hold: true }; }, hold: 4, see: { at: [0, TOP + 0.6, -0.1], w: 1.9, h: 1.45, pitch: 0.25 } },
      { say: 'Its skin splits one last time. Now it is a green chrysalis, with shiny gold dots.', do() { show('butterfly', 2, true); }, hold: 3 },
      { say: 'It looks asleep. But inside, almost everything is changing!', hold: 3 },
      { say: 'Then it opens! The new wings are soft and crumpled. The butterfly fills them up and lets them dry.', do() { show('butterfly', 3, true); }, hold: 4 },
      { say: 'In fall, many monarchs fly more than a thousand miles, all the way to Mexico!', hold: 4, see: null },
      { say: 'Frogs change too. First eggs, then tadpoles, then legs. How have you changed?', do() { show('frog', 4, true); }, hold: 4 },
    ],
    actions: [
      { id: 'time', label: 'Wait a while', icon: '<path d="M10 4h20M10 36h20M12 4c0 9 6 11 6 16s-6 7-6 16M28 4c0 9-6 11-6 16s6 7 6 16" stroke-width="3.500"/><path d="M14 34c1-5 11-5 12 0z" fill="#ffc62e"/>', run: time },
      { id: 'feed', label: 'Feed it', icon: '<path d="M6 34C4 16 14 6 34 6c1 19-9 29-28 28z" fill="#5da53c"/><path d="M6 34 24 16"/>', run: feed },
      { id: 'other', label: 'Other animal', icon: '<path d="M20 5c7 0 12 10 12 18a12 12 0 0 1-24 0C8 15 13 5 20 5z" fill="#fff6cf"/><path d="M14 20h.1M23 15h.1M24 26h.1" stroke-width="4"/>', run() { sound.pop(); show(kind === 'butterfly' ? 'frog' : 'butterfly', 0); } },
      { id: 'again', label: 'Start over', icon: '<path d="M8 20a12 12 0 1 0 4-9" stroke-width="5"/><path d="M11 3v9h9" stroke-width="4"/>', run() { sound.pop(0.8); show(kind, 0); } },
    ],
    get state() { return { kind, stage, eaten }; },
    leave() { if (wait?.hold) wait = null; },
    tap(ray) { if (ray.intersectObject(hit)[0]) needsFood() ? feed() : time(); },
    update(dt, t, active) {
      talk.tick(dt); const frog = kind === 'frog', telling = document.body.classList.contains('telling'); pond.visible = frog; ground.visible = !frog; if (wait?.hold && !telling) wait.hold = false;
      if (wait) { wait.t += dt; if (wait.hold) wait.t = Math.min(wait.t, slow() * 0.8); if (wait.t > slow()) { wait = null; kinds[kind][stage].main.g.visible = false; stage++; kinds[kind][stage].pop = kinds[kind][stage].age = 0; talk.hurry(); talk.remark(kind + stage, life().say[stage]); sound.pop(0.8); } }
      if (meal) { meal.t += dt; if (meal.t > 0.75 && !meal.bit) { meal.bit = true; sound.click(); } if (meal.t > 1.25) { meal = null; eaten = Math.min(MEALS, eaten + 1); talk.remark('eat' + eaten, eaten < MEALS ? (eaten === 1 ? life().food : 'More, please!') : life().full); } }
      plump += (eaten / MEALS - plump) * (1 - Math.exp(-4 * dt)); const change = wait ? Math.min(1, wait.t / slow()) : 0;
      kinds[kind].forEach((o, i) => {
        const here = i === stage, out = frog && i > 2; o.main.g.visible = here;
        if (here) { o.pop = Math.min(1, o.pop + dt * 1.8); o.age += dt; const size = (i === 1 ? 0.6 + (frog ? 0.5 : 0.45) * plump : 1.15) * (0.2 + 0.8 * S(o.pop, 0, 1) + 0.12 * Math.sin(o.pop * Math.PI)); o.main.g.scale.setScalar(size * (1 + (wait && !stage ? 0.1 * Math.abs(Math.sin(wait.t * 9)) : 0))); o.main.g.position.x = out ? 0.34 : 0; o.main.g.position.z = STAGE.z - (out ? 0.16 : frog ? -0.12 : 0); o.main.move(t, true, change, o.age); }
        const past = i <= stage; o.left += ((past ? 1 : 0) - o.left) * (1 - Math.exp(-5 * dt)); o.small.g.visible = o.left > 0.03; o.small.g.scale.setScalar(Math.max(0.01, (frog ? 0.6 : i === 1 ? 0.5 : i === 2 ? 0.46 : 0.62) * o.left)); if (o.small.g.visible) o.small.move(t * 0.5, false, 0, 9);
      });
      arrows.forEach((a, i) => { a.visible = stage > i; if (a.visible) a.position.x = (kinds[kind][i].x + kinds[kind][i + 1].x) / 2; });
      lunch.visible = !!meal; leaves.visible = !frog; algae.visible = frog; if (meal) { const s = S(meal.t, 0, 0.7), eat = S(meal.t, 0.7, 1.2); spot.set(0.5, TOP + (frog ? 0.34 : 0.2), 0.1); lunch.position.set(1.3, TOP + 0.6, 0.5).lerp(spot, s); lunch.position.y += Math.sin(s * Math.PI) * 0.3; lunch.scale.setScalar(1 - eat * 0.98); }
    },
  };
}
