import * as THREE from 'three';
import { box, matte, mesh, metal, narrator, table, touchBox, wood } from './things.js';

// Singing bars. A bar's note follows from its length (four times as high when it is half as long), and it can be seen
// bending for as long as it can be heard, in the shape a free bar really takes: the ends go one way while the middle goes the other.
// Each hangs from the still place in that shape, 22% from its end. "Mix up" breaks the habit of "the one on the left is low".
const TOP = 0.65, HANG = TOP + 1.76, NODE = 0.224, LONG = 1.5, LOW = 262, NOTES = [262, 392, 523, 784, 1047], TINTS = ['#ea3a46', '#ff9126', '#f5c21f', '#35b364', '#2f86ee'], GAPX = 0.54;
const bend = (u) => { const b = 4.73004 * u, s = 0.982502; return (Math.cosh(b) + Math.cos(b) - s * (Math.sinh(b) + Math.sin(b))) / 2; }; // 1 at the ends, -0.61 in the middle

export function createChimes({ sound, say, setActions }) {
  const root = new THREE.Group(), talk = narrator(say), oak = wood('#c98f4e'), steel = metal('#d4dae0'); root.add(table(3.3, 1.1, TOP));
  for (const s of [-1, 1]) { root.add(box(0.1, 2.2, 0.12, oak, s * 1.45, TOP + 1.1, -0.05, 0.03), box(0.18, 0.08, 0.74, oak, s * 1.45, TOP + 0.04, -0.05, 0.03), mesh(new THREE.SphereGeometry(0.07, 28, 20), oak, s * 1.45, TOP + 2.29, -0.05)); const b = box(0.06, 0.42, 0.06, oak, s * 1.33, TOP + 2.02, -0.05, 0.02); b.rotation.z = s * -0.75; root.add(b); }
  root.add(box(3.06, 0.12, 0.13, oak, 0, TOP + 2.18, -0.05, 0.03));
  const cord = matte('#f3ead7', 0.9, 'cloth'), eye = new THREE.TorusGeometry(0.022, 0.006, 8, 20);
  const bars = NOTES.map((f, i) => {
    const len = LONG * Math.sqrt(LOW / f), g = new THREE.Group(), R = 0.082, pts = [[0.001, 0], [R - 0.014, 0], [R - 0.004, 0.004], [R, 0.014]]; for (let k = 1; k < 44; k++) pts.push([R, 0.014 + ((len - 0.028) * k) / 44]); pts.push([R, len - 0.014], [R - 0.004, len - 0.004], [R - 0.014, len], [0.001, len]);
    const geo = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 40), p = geo.attributes.position, to = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) to[k * 3] = bend(THREE.MathUtils.clamp(p.getY(k) / len, 0, 1)); geo.morphAttributes.position = [new THREE.BufferAttribute(to, 3)]; geo.morphTargetsRelative = true;
    const bar = mesh(geo, metal(TINTS[i], 0.28), 0, -len * (1 - NODE), 0), hit = touchBox(0.52, 2.1, 0.6, 0, -0.75, 0), drop = TOP + 2.12 - HANG;
    for (const s of [-1, 1]) { const c = mesh(new THREE.CylinderGeometry(0.009, 0.009, Math.hypot(drop, 0.1), 8), cord, s * (R + 0.012) * 0.5, drop / 2, 0.05); c.rotation.z = s * -0.24 * 0.5; c.rotation.x = -0.16; g.add(c); }
    const pin = mesh(new THREE.CylinderGeometry(0.014, 0.014, R * 2 + 0.05, 14).rotateX(Math.PI / 2), steel), hook = mesh(eye, steel, 0, drop + 0.01, 0); g.add(bar, hit, pin, hook); g.position.set((i - 2) * GAPX, HANG, -0.05); root.add(g); return { f, i, len, g, bar, hit, spot: i, amp: 0, swing: 0, sv: 0, knock: 1 };
  });
  /* a mallet that knocks whichever bar is played */
  const mallet = new THREE.Group(), head = mesh(new THREE.SphereGeometry(0.062, 32, 22), matte('#8b3fb0', 0.45)); mallet.add(head, mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.62, 16).rotateX(Math.PI / 2), wood('#e3bf86'), 0, 0, 0.33)); mallet.visible = false; root.add(mallet); let knock = 1, target = null;
  /* rings of shaking air */
  const air = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 72), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); m.raycast = () => {}; root.add(m); return { m, a: 1 }; }); let airWait = 0;
  /* bronze bells for the story: the same idea, a very long time ago */
  const bells = new THREE.Group(), bronze = metal('#b98a45', 0.34); bells.add(box(2.1, 0.1, 0.12, wood('#8c3b2a'), 0, 0.42, 0, 0.03), box(2.5, 1.35, 0.05, matte('#efe3c8', 0.9, 'cloth'), 0, 0, -0.27, 0.02), box(2.62, 0.09, 0.1, wood('#8c3b2a'), 0, 0.69, -0.27, 0.03), box(2.62, 0.09, 0.1, wood('#8c3b2a'), 0, -0.69, -0.27, 0.03));
  const chimesOf = [0.42, 0.33, 0.26, 0.2].map((r, i) => { const b = new THREE.Group(), h = r * 1.55, geo = new THREE.LatheGeometry([[0.001, 0], [r * 0.62, 0], [r * 0.68, -0.03], [r * 0.74, -h * 0.35], [r * 0.86, -h * 0.8], [r * 0.9, -h], [r * 0.82, -h], [r * 0.7, -h * 0.6], [r * 0.6, -0.06]].reverse().map(([a, c]) => new THREE.Vector2(a, c)), 56).scale(0.62, 1, 0.45); b.add(mesh(geo, bronze, 0, -0.1, 0), mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.14, 16), bronze, 0, -0.04, 0)); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) b.add(mesh(new THREE.SphereGeometry(r * 0.05, 14, 10), bronze, s * r * (0.14 + k * 0.11), -0.1 - h * (0.17 + j * 0.16), r * (0.325 - k * 0.055))); b.position.set([-0.74, -0.16, 0.34, 0.76][i], 0.38, 0); bells.add(b); return b; });
  bells.position.set(0, TOP + 1.15, 0.62); bells.visible = false; root.add(bells); let bellGoal = 0, bellNow = 0, bellAt = 9;

  let misses = 0, tune = null, asked = null, wait = 0, struck = [], heard = false, stopped = false; const p = new THREE.Vector3(), loud = () => bars.some((b) => b.amp > 0.05);
  function hit(b, quiet) { sound.ring(b.f); b.amp = 1; b.sv += 0.55; target = b; knock = 0; if (!quiet) { struck.push(b.i); if (struck.length > 6) struck.shift(); wait = 0; } }
  const quiet = () => { sound.hush(); bars.forEach((b) => (b.amp = 0)); };
  function answer(b) {
    const want = asked === 'low' ? 0 : 4, right = b.i === want; talk.hurry();
    if (right) { asked = null; say(want ? 'Yes! The shortest one sings the highest!' : 'Yes! The longest one sings the lowest!'); }
    else if (++misses > 1) say(want ? 'Here is a clue. Look for the shortest bar!' : 'Here is a clue. Look for the longest bar!');
    else say(want ? 'Good listening! Can you find one that sings even higher?' : 'Good listening! Can you find one that sings even lower?');
  }
  const mixUp = () => { const o = [0, 1, 2, 3, 4]; do o.sort(() => Math.random() - 0.5); while (o.every((v, i) => v === i)); bars.forEach((b, i) => (b.spot = o[i])); sound.pop(); };
  const all = () => { asked = null; tune = { t: 0, n: 0, list: [...bars].sort((a, b) => a.spot - b.spot) }; };
  const empty = () => { asked = tune = null; heard = stopped = false; struck = []; quiet(); bars.forEach((b, i) => (b.spot = i)); talk.reset(); bellGoal = 0; };
  return {
    root, name: 'Singing bars', color: '#bba6f5', hello: 'Five metal bars, long and short. Press Play all, or tap one!',
    ask: ['Which one sings the lowest?', 'What do you see when it sings?', 'What happens to the sound when we stop it?'],
    home: 'Hold a ruler so half of it sticks out over a table edge, and flick it. Make the loose part longer, then shorter. How does the sound change?',
    science: 'Sound begins with something shaking. The longest bar here shakes about 262 times each second and the shortest about 1,047 times; the picture is slowed down so that you can see it. For bars of the same metal and thickness, one that is half as long shakes four times as fast, and these lengths follow that rule. The ends and the middle swing opposite ways, so each bar hangs from a spot that stays still, 22 percent from its end. The shaking pushes on the air and travels to our ears as a sound wave. A set of more than sixty bronze bells made in China about 2,400 years ago can still be played.',
    show: () => { const b = bars[asked && misses > 1 ? (asked === 'low' ? 0 : 4) : 2]; return [new THREE.Vector3(b.g.position.x, HANG - 0.4, 0.1)]; },
    names: [['Long bar', () => bellNow > 0.2 ? null : p.set(bars[0].g.position.x, HANG - bars[0].len * (1 - NODE) - 0.16, 0.05)], ['Short bar', () => bellNow > 0.2 ? null : p.set(bars[4].g.position.x, HANG - bars[4].len * (1 - NODE) - 0.16, 0.05)]],
    next: () => (asked || tune ? null : !heard ? 'all' : loud() && !stopped ? 'stop' : loud() ? null : 'mix'),
    view: { at: [0, TOP + 1.12, 0], w: 3.2, h: 2.3, pitch: 0.12 },
    facts: ['When you hit a bar, it shakes very fast. The shaking makes the sound!', 'Long bars shake slowly and sing low. Short bars shake fast and sing high.', 'The bar shakes the air, and the shaking air reaches your ears.', 'When the shaking stops, the sound stops too.'],
    story: [
      { say: 'Shh, listen. This is the story of sound.', do: empty, hold: 1.5, see: null },
      { say: 'Ding! We tap a metal bar, and it sings.', do() { hit(bars[0], true); }, hold: 3 },
      { say: 'Look very closely. It is wobbling, this way and that way! Every sound starts with something shaking.', do() { hit(bars[0], true); }, hold: 3.5, see: { at: [-0.6, TOP + 1.25, 0], w: 1.6, h: 1.8, pitch: 0.08 } },
      { say: 'The bar shakes the air around it. The shaking air travels all the way into your ears.', do() { hit(bars[1], true); }, hold: 3.5, see: null },
      { say: 'A long bar shakes slowly, so it sings low.', do() { hit(bars[0], true); }, hold: 3 },
      { say: 'A short bar shakes much faster, so it sings high!', do() { hit(bars[4], true); }, hold: 3 },
      { say: 'More than two thousand years ago, people in China made big and small bells from bronze metal.', do() { quiet(); bellGoal = 1; }, hold: 3.5, see: { at: [0, TOP + 1.22, 0.62], w: 2.4, h: 1.3, pitch: 0.12 } },
      { say: 'The big bells sing low and the small bells sing high. And they can still ring today!', do() { bellAt = 0; }, hold: 4 },
      { say: 'Stop the shaking, and the sound stops too. Shh!', do() { bellGoal = 0; sound.hush(); }, hold: 2.5, see: null },
      { say: 'Now put your hand on your throat and hum. Can you feel your own sound shaking?', do: all, hold: 3 },
    ],
    actions: [
      { id: 'all', label: 'Play all', icon: '<path d="M8 6v28M16 6v22M24 6v16M32 6v11" stroke-width="5"/>', run: all },
      { id: 'stop', label: 'Stop sound', icon: '<path d="M12 22V10a3 3 0 0 1 6 0v8V7a3 3 0 0 1 6 0v11V9a3 3 0 0 1 6 0v15c0 8-4 12-10 12-5 0-8-3-11-8l-3-6c0-3 4-3 6 0z" fill="#ffd9b8"/>', run() { tune = null; const any = loud(); quiet(); stopped = true; say(any ? 'They stopped shaking. Shh, no sound!' : 'Shh. Nothing is shaking, so there is no sound.'); } },
      { id: 'mix', label: 'Mix up', icon: '<path d="M5 12h6c8 0 10 16 18 16h5M5 28h6c8 0 10-16 18-16h5M30 7l5 5-5 5M30 23l5 5-5 5" stroke-width="3.500"/>', run() { tune = null; misses = 0; quiet(); mixUp(); asked = asked === 'low' ? 'high' : asked === 'high' ? 'low' : Math.random() < 0.5 ? 'low' : 'high'; say(asked === 'low' ? 'All mixed up! Which one sings the lowest? Tap it!' : 'All mixed up! Which one sings the highest? Tap it!'); } },
      { id: 'again', label: 'Start over', icon: '<path d="M8 20a12 12 0 1 0 4-9" stroke-width="5"/><path d="M11 3v9h9" stroke-width="4"/>', run() { empty(); sound.pop(0.8); say('Back in order, long to short. Tap one!'); } },
    ],
    bars, get asked() { return asked; },
    tap(ray) { const h = ray.intersectObjects(bars.map((b) => b.hit))[0]; if (!h) return; const b = bars.find((o) => o.hit === h.object); hit(b, !!asked); if (asked) answer(b); },
    leave() { asked = tune = null; bellGoal = 0; sound.hush(); },
    update(dt, t, active) {
      talk.tick(dt); if (!document.body.classList.contains('telling')) bellGoal = 0;
      if (tune && (tune.t -= dt) <= 0) { hit(tune.list[tune.n], true); tune.t = 0.42; if (++tune.n === 5) { tune = null; heard = true; } }
      for (const b of bars) {
        b.g.position.x += ((b.spot - 2) * GAPX - b.g.position.x) * (1 - Math.exp(-6 * dt)); b.amp *= Math.exp(-1.3 * dt);
        b.sv += (-26 * b.swing - 1.8 * b.sv) * dt; b.swing += b.sv * dt; b.g.rotation.x = b.swing * 0.35;
        // far slower than the real thing (hundreds of times a second), but long bars do shake slower than short ones
        const w = 20 * Math.sqrt(b.f / LOW), a = b.amp < 0.02 ? 0 : b.amp; b.bar.morphTargetInfluences[0] = Math.sin(t * w) * 0.05 * a;
      }
      if (target) { knock = Math.min(1, knock + dt * 2.6); mallet.visible = knock < 1; const b = target, back = THREE.MathUtils.smoothstep(knock, 0, 0.8); mallet.position.set(b.g.position.x, HANG - b.len * (0.5 - NODE), 0.1 + back * 0.4); mallet.rotation.x = 0.25 + back * 0.3; mallet.scale.setScalar(1 - THREE.MathUtils.smoothstep(knock, 0.7, 1) * 0.95); }
      const top = bars.reduce((a, b) => (b.amp > a.amp ? b : a)); airWait -= dt; if (top.amp > 0.15 && airWait < 0) { airWait = 0.42; const r = air.find((o) => o.a >= 1); if (r) { r.a = 0; r.amp = top.amp; r.m.position.set(top.g.position.x, HANG - top.len * (0.5 - NODE), -0.16); } }
      for (const r of air) { r.a = Math.min(1, r.a + dt * 0.75); r.m.visible = r.a < 1; r.m.scale.set(0.15 + r.a * 0.95, 0.15 + r.a * 0.95, 1); r.m.material.opacity = 0.6 * (1 - r.a) * (r.amp ?? 0); }
      bellNow += (bellGoal - bellNow) * (1 - Math.exp(-5 * dt)); bells.visible = bellNow > 0.01; bells.scale.setScalar(Math.max(0.001, bellNow));
      if (bellAt < 9) { const was = bellAt; bellAt += dt; [165, 247, 330, 494].forEach((f, i) => { const at = 0.3 + i * 0.75; if (was < at && bellAt >= at && bellGoal) sound.ring(f); chimesOf[i].rotation.x = bellAt > at ? 0.16 * Math.exp(-1.6 * (bellAt - at)) * Math.sin((bellAt - at) * 6) : 0; }); }
      wait += dt; if (!active || asked || wait < 1.2) return;
      const set = new Set(struck); if (set.has(0) && set.has(4)) { if (talk.remark('both', 'The long one sings low. The short one sings high!')) struck = []; } else if (struck.length) talk.remark('shake', 'Look closely. It shakes when it sings!');
    },
  };
}
