import * as THREE from 'three';
import { box, bumps, matte, mesh, narrator, table, things, touchBox, wood } from './things.js';

// Drop things and see which ones bounce. All fall at the same speed; what differs is how much of the
// speed each one gives back (`spring`). A pillow gives almost nothing back to anything.
const GOODS = [
  { id: 'rubberBall', name: 'rubber ball', spring: 0.86, half: 0.15, size: 1.65, squash: 0.3, pitch: 1.2 },
  { id: 'beachBall', name: 'beach ball', spring: 0.68, half: 0.21, size: 1, squash: 0.25, pitch: 0.8 },
  { id: 'stone', name: 'stone', spring: 0.16, half: 0.14, size: 1.15, squash: 0 },
  { id: 'clay', name: 'clay', spring: 0, half: 0.14, size: 1.05, squash: 0, splat: 0.5 },
];
const TOP = 0.7, G = 5.2, HIGH = [0.95, 1.6], BACK = -0.42;

export function createBounce({ sound, say }) {
  const root = new THREE.Group(), talk = narrator(say); root.add(table(3.2, 1.5, TOP));
  const oak = wood('#c98f55', 0.6); root.add(box(3, 2.1, 0.05, '#ffffff', 0, TOP + 1.05, BACK - 0.06, 0.02), ...[-1, 1].map((s) => box(0.07, 2.16, 0.12, oak, s * 1.5, TOP + 1.08, BACK - 0.05, 0.02)), box(3.12, 0.07, 0.13, oak, 0, TOP + 2.115, BACK - 0.05, 0.02));
  ['#ffe3a3', '#ffd0b0', '#ffc0cf', '#d9ccf8', '#bfe2fb'].forEach((c, i) => root.add(box(2.9, 0.38, 0.02, c, 0, TOP + 0.22 + i * 0.4, BACK - 0.03, 0.005))); // stripes to compare heights with
  // a real pillow: square corners, plump middle, a few soft folds and piping round the edge
  const puffy = new THREE.SphereGeometry(1, 72, 36), pp = puffy.attributes.position, sq = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i), q = Math.hypot(x, z) || 1, c = Math.max(Math.abs(x / q), Math.abs(z / q)) ** 0.8, k = q / c; pp.setXYZ(i, (x / q) * k, sq(y, 1.15) * (1 + 0.1 * bumps(x * 3, 2, z * 3, 2)), (z / q) * k); } puffy.computeVertexNormals();
  const pillow = mesh(puffy, matte('#6f8ee8', 0.95, 'cloth'), 0, TOP, 0.05); root.add(pillow);
  const rail = box(2.9, 0.045, 0.3, oak, 0, 0, -0.24, 0.015); root.add(rail);

  /* for the story: a rubber tree with cuts in its bark and a clay cup, and a pot of morning glory */
  const props = new THREE.Group(), tree = new THREE.Group(), vine = new THREE.Group(), trunk = new THREE.CylinderGeometry(0.165, 0.25, 2.1, 60, 50), tp = trunk.attributes.position; props.add(tree, vine); props.visible = false; root.add(props);
  for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i), a = Math.atan2(z, x), q = Math.hypot(x, z); if (q > 0.05) { const k = 1 + 0.07 * bumps(Math.cos(a) * 5, y * 2, Math.sin(a) * 5, 3); tp.setX(i, x * k); tp.setZ(i, z * k); } } trunk.computeVertexNormals();
  const milk = matte('#fffdf2', 0.25), leafy = matte('#3f8f3a', 0.7, 'leaf'), clayPot = matte('#b5653a', 0.85, 'stone'); leafy.side = THREE.DoubleSide; tree.position.set(-0.75, TOP, 0.1); tree.add(mesh(trunk, matte('#8b7560', 0.95, 'soil'), 0, 1.05, 0));
  const curve = (pts, rad, m, n = 30) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), n, rad, 8), m);
  for (let i = 0; i < 3; i++) tree.add(curve([-0.7, -0.35, 0, 0.35, 0.7].map((a) => { const y = 0.72 + i * 0.2 + Math.abs(a) * 0.12, q = 0.256 - y * 0.04; return [Math.sin(a) * q, y, Math.cos(a) * q]; }), 0.013, milk)); // sap cuts, running down to the middle
  tree.add(curve([[0, 1.12, 0.212], [0.004, 0.9, 0.221], [0, 0.55, 0.236], [0, 0.4, 0.3]], 0.011, milk)); const lathe = (pts, m, x, y, z) => mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 36), m, x, y, z); clayPot.side = THREE.DoubleSide;
  const cup = [[0.001, 0], [0.09, 0], [0.13, 0.08], [0.12, 0.19], [0.108, 0.19], [0.115, 0.08], [0.08, 0.02], [0.001, 0.02]]; tree.add(lathe(cup, clayPot, 0, 0, 0.36), mesh(new THREE.CylinderGeometry(0.108, 0.1, 0.012, 32), milk, 0, 0.14, 0.36)); const drip = mesh(new THREE.SphereGeometry(0.017, 16, 12).scale(1, 1.35, 1), milk, 0, 0.4, 0.33); tree.add(drip);
  // the crown: a few boughs, and long drooping leaves in two rows along each one
  const bark = matte('#8b7560', 0.95, 'soil'), blade = new THREE.SphereGeometry(1, 14, 8).scale(0.05, 0.007, 0.15).translate(0, 0, 0.13), BOUGHS = 9, EACH = 14, crown = new THREE.InstancedMesh(blade, leafy, BOUGHS * EACH), put = new THREE.Object3D(); crown.castShadow = true; put.rotation.order = 'YXZ';
  for (let b = 0; b < BOUGHS; b++) {
    const a = b * 2.4, len = 0.62 - (b % 3) * 0.12, y0 = 1.62 + b * 0.055, at = (k) => new THREE.Vector3(Math.sin(a) * len * k, y0 + 0.34 * k - 0.2 * k * k, Math.cos(a) * len * k * 0.75);
    tree.add(curve([0, 0.35, 0.7, 1].map((k) => at(k).toArray()), 0.022, bark, 10));
    for (let i = 0; i < EACH; i++) { put.position.copy(at(0.25 + (i / EACH) * 0.78)); put.rotation.set(0.45 + (i % 3) * 0.12, a + (i % 2 ? 1 : -1) * (1.15 - (i / EACH) * 0.9), 0); put.scale.setScalar(0.9 + (i % 4) * 0.12); put.updateMatrix(); crown.setMatrixAt(b * EACH + i, put.matrix); }
  } tree.add(crown);
  vine.position.set(0.75, TOP, 0.15); vine.add(lathe([[0.001, 0], [0.15, 0], [0.21, 0.26], [0.23, 0.26], [0.23, 0.3], [0.195, 0.3], [0.18, 0.24], [0.001, 0.24]], clayPot, 0, 0, 0), mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 32), matte('#4a3326', 1, 'soil'), 0, 0.25, 0), mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.1, 12), oak, 0, 0.8, 0));
  vine.add(curve(Array.from({ length: 22 }, (_, i) => [Math.cos(i * 0.9) * 0.045, 0.26 + i * 0.05, Math.sin(i * 0.9) * 0.045]), 0.011, leafy, 90)); const petal = matte('#fbf8ff', 0.6), heart = new THREE.Shape(); petal.side = THREE.DoubleSide; heart.moveTo(0, -0.13); heart.bezierCurveTo(0.12, -0.03, 0.12, 0.09, 0.05, 0.08); heart.quadraticCurveTo(0.01, 0.075, 0, 0.04); heart.quadraticCurveTo(-0.01, 0.075, -0.05, 0.08); heart.bezierCurveTo(-0.12, 0.09, -0.12, -0.03, 0, -0.13);
  const leafGeo = new THREE.ShapeGeometry(heart, 10), bloom = new THREE.LatheGeometry(new THREE.SplineCurve([[0.008, 0], [0.014, 0.08], [0.03, 0.13], [0.1, 0.165]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(16), 30).rotateX(Math.PI / 2); // white trumpets, as on the kind used for rubber
  for (let i = 0; i < 9; i++) { const a = i * 2.1 - 0.4, y = 0.42 + i * 0.1, l = mesh(leafGeo, leafy, Math.sin(a) * 0.13, y, Math.cos(a) * 0.1 + 0.03); l.rotation.set(-0.35, a * 0.4, a); vine.add(l); if (i % 2 === 0) { const b = mesh(bloom, petal, Math.sin(a + 1) * 0.09, y + 0.05, 0.08); b.rotation.set(-0.2, Math.sin(a + 1) * 0.7, 0); vine.add(b); } }
  const show = { tree: 0, vine: 0 }, ease = { tree: 0, vine: 0 };
  let again = 0, soft = 0, level = 1, dropped = 0, lowSeen = false, softSeen = false, seen = {}; const tag = new THREE.Vector3();
  const items = GOODS.map((spec, i) => {
    const x = (i - 1.5) * 0.72, body = new THREE.Group(), look = things[spec.id](); look.scale.setScalar(spec.size); body.add(look); root.add(body); if (spec.id === 'clay') { const m = matte('#c4683f', 0.92, 'stone'); look.traverse((o) => { if (o.isMesh) o.material = m; }); } // red potter's clay, not to be mixed up with the purple rubber
    const hit = touchBox(0.7, 2.2, 0.8, x, TOP + 1.05, 0.05); root.add(hit);
    // a peg stays where the first bounce reached, so the four can be compared after everything lies still
    const peg = mesh(new THREE.SphereGeometry(0.05, 20, 14), matte('#1d2142'), x, 0, BACK + 0.02); peg.visible = false; root.add(peg);
    return { ...spec, x, body, hit, peg, mode: 'up', y: TOP + HIGH[1] + spec.half, v: 0, hits: 0, squeeze: 0, rest: 0 };
  });
  const hold = (it) => TOP + HIGH[level] + it.half, floor = (it) => TOP + it.half + soft * 0.13;
  function drop(it) { if (it.mode === 'up') { it.mode = 'fall'; it.v = 0; it.hits = 0; it.flat = 0; it.peg.visible = false; dropped++; } else if (it.mode !== 'lift' && it.mode !== 'fall') { it.mode = 'lift'; } }
  const key = () => `${level}${all.soft ? 's' : 'h'}`;
  function fresh() { all.soft = false; all.again = false; level = 1; dropped = 0; seen = {}; lowSeen = softSeen = false; items.forEach((i) => (i.mode = 'lift')); talk.reset(); }
  function all() {
    if (items.some((i) => i.mode === 'fall')) { items.forEach((i) => i.mode === 'up' && drop(i)); sound.pop(0.7); return; } // still bouncing: let them finish
    talk.reset(); const ready = items.every((i) => i.mode === 'up');
    if (!ready) { items.forEach((i) => (i.mode = 'lift')); all.again = true; sound.pop(); return; }
    items.forEach(drop); sound.pop(0.7);
  }
  return {
    root, name: 'Bounce', color: '#a48cf5', hello: 'Two balls, a stone and some clay! Which will bounce the highest? Press Drop!',
    ask: ['Which one do you think will bounce the highest?', 'Why did the clay stay down?', 'What does the pillow change?'],
    home: 'Drop a ball, a sock and a spoon on the floor, then on a pillow. Which ones jump back up?',
    science: 'When a ball lands it is squashed for a moment, and its springy material stores some of the energy, like a spring, then gives it back and throws the ball up. Rubber returns most of it, a stone on wood very little, and soft clay stays squashed and returns almost none. Some energy always goes into sound and a little warmth, so each bounce is lower. A pillow soaks up energy as it squashes. People in ancient Mexico made rubber balls by about 1600 BC. Researchers at MIT showed that mixing tree latex with morning glory juice makes it bouncier.',
    names: items.map((it) => [{ rubberBall: 'Rubber', beachBall: 'Beach ball', stone: 'Stone', clay: 'Clay' }[it.id], () => (props.visible ? null : tag.set(it.x, TOP + 0.02, 0.62))]),
    next: () => (items.some((i) => i.mode === 'fall' || i.mode === 'lift') || all.again ? null : !seen[key()] ? 'drop' : !softSeen ? 'pillow' : !lowSeen ? 'high' : 'drop'),
    story: [
      { say: 'Where did the first bouncy balls come from? The story starts with a tree.', do() { fresh(); show.tree = 1; }, hold: 2 },
      { say: 'This tree grows in the warm forests of Mexico. Under its bark is a white, milky juice called latex.', hold: 2, see: { at: [-0.65, 1.45, 0.1], w: 1.7, h: 1.5, pitch: 0.15 } },
      { say: 'People made small cuts in the bark. Drip, drip, drip, the latex ran into a cup.', hold: 3 },
      { say: 'But when latex dries by itself, it gets stiff, and it can crack. That is no good for a ball!', hold: 2 },
      { say: 'So they mixed in juice from a flower that climbs, the morning glory. Now it was springy! It was rubber.', do() { show.vine = 1; sound.pop(); }, hold: 3, see: { at: [0.65, 1.35, 0.1], w: 1.7, h: 1.5, pitch: 0.15 } },
      { say: 'They made rubber balls more than three thousand years ago, and they played games with them!', do() { show.tree = show.vine = 0; drop(items[0]); }, hold: 4.5, see: null },
      { say: 'Watch the ball land. It gets squeezed, and then it springs back. Up it goes!', do() { items[0].mode = 'lift'; again = 0.9; }, hold: 5, see: { at: [-0.8, 1.35, 0], w: 1.9, h: 1.5, pitch: 0.12 } },
      { say: 'Clay gets squeezed too, but it stays flat. It has no spring, so it does not bounce.', do() { drop(items[3]); }, hold: 2.5, see: { at: [0.8, 1.35, 0], w: 1.9, h: 1.5, pitch: 0.12 } },
      { say: 'So the oldest bouncy balls we know began with a tree and a flower!', do() { items.forEach((i) => (i.mode = 'lift')); }, hold: 2, see: null },
    ],
    show: () => { const it = items[0]; return [new THREE.Vector3(it.x, it.y, 0.1)]; },
    view: { at: [0, 1.68, 0], w: 3.2, h: 2.25, pitch: 0.16 },
    facts: ['The rubber ball gets squeezed when it lands. Then it springs back, and that pushes it up!', 'Clay gets squeezed too, but it stays flat. No spring, no bounce!', 'Each bounce is a little lower. The boing sound takes some of the bounce away!'],
    actions: [
      { id: 'drop', label: 'Drop', icon: '<path d="M8 5v15M20 5v15M32 5v15" stroke-width="3"/><circle cx="8" cy="28" r="6" fill="#ff5a5f"/><circle cx="20" cy="28" r="6" fill="#ffc91f"/><circle cx="32" cy="28" r="6" fill="#2f8fe0"/>', run: all },
      { id: 'high', get label() { return level ? 'Go low' : 'Go high'; }, icon: '<path d="M20 4v32M12 12l8-8 8 8M12 28l8 8 8-8" stroke-width="4"/>', run() { level = 1 - level; lowSeen = true; items.forEach((i) => (i.mode = 'lift')); talk.reset(); sound.pop(level ? 1.3 : 0.8); talk.speak(level ? 'Up high! Will they bounce more?' : 'Down low. Will they bounce less?'); } },
      { id: 'pillow', label: 'Pillow', icon: '<path d="M6 12c9 3 19 3 28 0-3 6-3 12 0 18-9-3-19-3-28 0 3-6 3-12 0-18z" fill="#7f9cf0"/>', run() { softSeen = true; const on = !(soft > 0.5 || all.soft); all.soft = on; items.forEach((i) => (i.mode = 'lift')); talk.reset(); sound.pop(0.7); talk.speak(on ? 'A soft pillow! Will they still bounce?' : 'No more pillow. A hard wooden table!'); } },
      { id: 'again', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run() { fresh(); sound.pop(0.8); talk.speak('Everything is back up. Which one will bounce the highest?'); } },
    ],
    items, leave() { show.tree = show.vine = 0; fresh(); },
    tap(ray) { const h = ray.intersectObjects(items.map((i) => i.hit))[0]; if (h) { talk.reset(); drop(items.find((i) => i.hit === h.object)); } },
    update(dt, t, active) {
      talk.tick(dt);
      if ((show.tree || show.vine) && !document.body.classList.contains('telling')) show.tree = show.vine = 0;
      for (const [k, g] of [['tree', tree], ['vine', vine]]) { ease[k] += (show[k] - ease[k]) * (1 - Math.exp(-6 * dt)); g.visible = ease[k] > 0.01; g.scale.setScalar(Math.max(0.001, ease[k])); } props.visible = tree.visible || vine.visible;
      if (tree.visible) { const k = (t * 1.1) % 1; drip.position.y = 0.4 - 0.25 * k * k; drip.scale.setScalar(Math.min(1, k * 5)); }
      if (again > 0 && (again -= dt) <= 0) drop(items[0]);
      soft += ((all.soft ? 1 : 0) - soft) * (1 - Math.exp(-7 * dt)); pillow.scale.set(1.5, 0.02 + 0.15 * soft, 0.52); pillow.visible = soft > 0.02;
      rail.visible = !props.visible; rail.position.y += ((TOP + HIGH[level] - 0.03) - rail.position.y) * (rail.position.y ? 1 - Math.exp(-7 * dt) : 1);
      for (const it of items) {
        if (it.mode === 'up') it.y = hold(it);
        else if (it.mode === 'lift') { it.flat = 0; it.peg.visible = false; it.y += (hold(it) - it.y) * (1 - Math.exp(-7 * dt)); if (Math.abs(it.y - hold(it)) < 0.01) it.mode = 'up'; }
        else if (it.mode === 'fall') {
          const n = 4, h = dt / n, spring = it.spring * (1 - 0.72 * soft);
          for (let i = 0; i < n; i++) {
            it.v -= G * h; it.y += it.v * h;
            if (it.hits === 1 && it.v < 0 && !it.peg.visible) { it.peg.visible = true; it.peg.position.y = Math.max(it.y, TOP + 0.05); }
            if (it.y < floor(it)) {
              it.y = floor(it); it.squeeze = Math.min(1, -it.v / 3.5); it.hits++;
              if (active && -it.v > 0.25) spring > 0.4 ? sound.boing((it.pitch ?? 1) * (1 + it.squeeze * 0.2)) : sound.thud();
              it.v *= -spring; if (it.splat) it.flat = 1 - 0.6 * soft;
              if (it.v < 0.22) { it.v = 0; it.mode = 'down'; if (it.hits === 1) { it.peg.visible = true; it.peg.position.y = TOP + 0.05; } break; }
            }
          }
        } else it.y = floor(it);
        it.squeeze *= Math.exp(-14 * dt);
        it.body.visible = !props.visible;
        const low = 1 - it.squash * it.squeeze - (it.splat ?? 0) * (it.flat ?? 0), wide = 1 / Math.sqrt(low);
        it.body.scale.set(wide, low, wide); it.body.position.set(it.x, it.y - it.half * (1 - low), 0.05);
      }
      if (items.every((i) => i.mode === 'down')) seen[key()] = 1;
      if (all.again && items.every((i) => i.mode === 'up')) { all.again = false; items.forEach(drop); }
      if (!active) return;
      const down = items.filter((i) => i.mode === 'down');
      if (all.soft && down.length === 4) talk.remark('soft', 'The pillow is soft. It soaks up the bounce!');
      else if (!all.soft && down.length === 4) talk.remark('all', 'The rubber ball bounced the highest! The dots show how high.');
      else if (!all.soft && dropped && items.filter((i) => i.mode !== 'up').length === 1 && down.length === 1) { const d = down[0]; talk.remark(d.id, d.spring > 0.5 ? `Boing! The ${d.name} bounces!` : `Thud! The ${d.name} does not bounce.`); }
    },
  };
}
