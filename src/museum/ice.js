import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { box, bumps, glass, matte, mesh, metal, print, surface, table, things, touchBox, water as wetLook } from './things.js';

// Ice and water: the same stuff, back and forth as often as a child likes.
// Heat flows in or out of the dish. At 0 degrees it goes into melting or freezing, so the thermometer waits there.
// The ice floats once there is enough water, and no water is ever lost: `frozen` only says how much of it is ice.
const TOP = 0.8, W = 1.15, D = 0.84, H = 0.86, FLOOR = TOP + 0.05, VOLUME = 0.33, LIGHT = 0.92; // ice weighs 0.92 of water
const telling = () => document.body.classList.contains('telling');
const ROOM = 20, HOT = 60, COLD = -45;

export function createIce({ sound, say, spray }) {
  const root = new THREE.Group(); root.add(table(3.2, 1.7, TOP, 0.1));
  const pane = glass(); pane.opacity = 0.1;
  const frost = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0, roughness: 1, depthWrite: false });
  for (const [w, d, x, z] of [[W, 0.03, 0, D / 2], [W, 0.03, 0, -D / 2], [0.03, D, -W / 2, 0], [0.03, D, W / 2, 0]]) {
    for (const mat of [pane, frost]) { const m = mesh(new THREE.BoxGeometry(w, mat === frost ? 0.3 : H, d), mat, x, TOP + (mat === frost ? 0.15 : H / 2), z); m.castShadow = false; m.renderOrder = 6; root.add(m); }
  }
  root.add(box(W + 0.06, 0.05, D + 0.06, '#2f7fe0', 0, TOP + 0.025, 0, 0.02));
  const wetMat = wetLook('#2b9ae4', 0.45); wetMat.depthWrite = false; const water = mesh(new THREE.BoxGeometry(W - 0.04, 1, D - 0.04), wetMat); water.castShadow = false; water.renderOrder = 3; root.add(water);
  const block = new RoundedBoxGeometry(1, 1, 1, 14, 0.1), bp = block.attributes.position; for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), k = 1 - 0.035 * (1 + bumps(x * 4, y * 4, z * 4, 3)); bp.setXYZ(i, x * k, y * k, z * k); } block.computeVertexNormals();
  const iceMat = surface(new THREE.MeshPhysicalMaterial({ color: '#a4d8f5', transparent: true, opacity: 0.55, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.7, depthWrite: false }), 'skin'), ice = mesh(block, iceMat);
  const air = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, roughness: 0.2 }), 46), am = new THREE.Matrix4(); // little bubbles of air caught in the ice
  for (let i = 0; i < 46; i++) { const s = 0.004 + Math.random() * 0.008; air.setMatrixAt(i, am.makeScale(s, s * 2, s).setPosition((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.75, (Math.random() - 0.5) * 0.8)); } air.renderOrder = 3; ice.add(air);
 ice.renderOrder = 2; root.add(ice);
  const duck = things.duck(); duck.rotation.y = -0.45; root.add(duck);

  /* a heat lamp */
  const steel = metal('#cfd5dc', 0.32), enamel = matte('#e4572e', 0.4), glow = new THREE.MeshStandardMaterial({ color: '#ffe9d0', emissive: '#000000', roughness: 0.4 });
  const pole = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.95, 24), steel, 0, TOP + 0.97, -0.62), arm = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 24).rotateX(Math.PI / 2), steel, 0, TOP + 1.93, -0.32);
  root.add(pole, arm, mesh(new THREE.SphereGeometry(0.05, 24, 16), steel, 0, TOP + 1.93, -0.62), mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.05, 40), steel, 0, TOP + 0.025, -0.62));
  enamel.side = THREE.DoubleSide;
  const shade = mesh(new THREE.LatheGeometry([[0.06, 0.17], [0.1, 0.16], [0.16, 0.12], [0.26, 0.04], [0.4, -0.08], [0.45, -0.14], [0.46, -0.15]].map(([x, y]) => new THREE.Vector2(x, y)), 64), enamel, 0, TOP + 1.76, 0);
  root.add(shade, mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.12, 32), steel, 0, TOP + 1.95, 0));
  const bulb = mesh(new THREE.SphereGeometry(0.17, 36, 24), glow, 0, TOP + 1.67, 0); bulb.castShadow = false; root.add(bulb);
  const beam = mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.0, 48, 1, true), new THREE.MeshBasicMaterial({ color: '#ffb35c', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), 0, TOP + 1.11, 0); beam.castShadow = beam.receiveShadow = false; beam.renderOrder = 7; root.add(beam);
  const lamp = new THREE.PointLight('#ff9a3d', 0, 0, 0); lamp.position.set(0, TOP + 1.5, 0.7); root.add(lamp);

  /* a freezer that blows cold air over the dish */
  const freezer = new THREE.Group(), white = matte('#eef4f8', 0.4), dark = matte('#1f3f66', 0.7); freezer.position.set(-1.16, TOP, -0.12); freezer.rotation.y = 0.75; root.add(freezer);
  freezer.add(box(0.56, 1.12, 0.46, white, 0, 0.6, 0, 0.05), box(0.6, 0.06, 0.5, dark, 0, 0.03, 0, 0.02), mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 48).rotateX(Math.PI / 2), dark, 0, 0.8, 0.228));
  for (const q of [0.05, 0.1, 0.15, 0.2]) freezer.add(mesh(new THREE.TorusGeometry(q, 0.006, 8, 48), steel, 0, 0.8, 0.262));
  const fan = new THREE.Group(); fan.position.set(0, 0.8, 0.245); freezer.add(fan); for (let i = 0; i < 5; i++) { const g = new THREE.Group(), b = mesh(new THREE.SphereGeometry(1, 18, 12), white, 0, 0.095, 0); b.scale.set(0.045, 0.085, 0.006); b.rotation.y = 0.5; g.rotation.z = (i / 5) * Math.PI * 2; g.add(b); fan.add(g); }
  const plate = print(0.42, 0.17, '#ffffff', [['FREEZER', 0.52, 0.5, '#2277c4']]); plate.position.set(0, 0.36, 0.235); freezer.add(plate);
  const lampOn = matte('#7fa7c4', 0.3); freezer.add(mesh(new THREE.SphereGeometry(0.022, 18, 12), lampOn, 0.2, 1.08, 0.23));
  const puffMap = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#ffffffff'); r.addColorStop(0.5, '#ffffff66'); r.addColorStop(1, '#ffffff00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const mist = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffMap, color: '#eaf6ff', transparent: true, opacity: 0, depthWrite: false })); m.renderOrder = 8; m.raycast = () => {}; m.userData.k = i / 16; root.add(m); return m; });

  /* two little fish, for the story of the pond */
  const fishes = ['#ff8a3d', '#f2b632'].map((c, i) => {
    const g = new THREE.Group(), skin = matte(c, 0.45, 'skin'), fin = matte('#ffd9a0', 0.6), body = mesh(new THREE.SphereGeometry(0.075, 32, 22), skin); body.scale.set(1.25, 0.62, 0.42);
    const tail = new THREE.Group(); tail.position.x = -0.085; for (const s of [-1, 1]) { const m = mesh(new THREE.SphereGeometry(0.04, 18, 12), fin, -0.03, s * 0.02, 0); m.scale.set(1, 0.5, 0.12); m.rotation.z = -s * 0.7; tail.add(m); }
    const back = mesh(new THREE.SphereGeometry(0.035, 18, 12), fin, -0.01, 0.045, 0); back.scale.set(1.2, 0.6, 0.12); g.add(body, tail, back);
    for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.011, 12, 10), matte('#ffffff', 0.2), 0.057, 0.012, s * 0.022), mesh(new THREE.SphereGeometry(0.007, 12, 10), matte('#16121a', 0.2), 0.062, 0.013, s * 0.028));
    g.visible = false; root.add(g); return { g, tail, i };
  });

  /* a thermometer without numbers: blue is cold, red is hot, and the white line is where ice melts */
  const TX = 1.12, TY = TOP + 0.2, TALL = 1.1, red = matte('#f0353f', 0.35), zero = TY + TALL * 0.3;
  root.add(box(0.34, 1.62, 0.07, '#ffffff', TX, TOP + 0.81, -0.12, 0.06), box(0.12, TALL * 0.3, 0.02, '#8fd0ff', TX, TY + TALL * 0.15, -0.08, 0.005), box(0.12, TALL * 0.7, 0.02, '#ffd9c2', TX, TY + TALL * 0.65, -0.08, 0.005), box(0.26, 0.022, 0.03, '#1d2142', TX, zero, -0.08, 0.005));
  const column = mesh(new THREE.CylinderGeometry(0.032, 0.032, 1, 20).translate(0, 0.5, 0), red, TX, TY, -0.05); root.add(column, mesh(new THREE.SphereGeometry(0.085, 28, 20), red, TX, TY - 0.03, -0.05));

  const hit = touchBox(1.4, 2.2, 1.1, 0, TOP + 1.05, 0); root.add(hit); const coldHit = touchBox(0.75, 1.3, 0.8, -1.2, TOP + 0.6, -0.05); root.add(coldHit);
  const tint = new THREE.Color(), p = new THREE.Vector3();
  let cap = 1, wasTold = false, pond = false, mode = 0, frozen = 1, temp = -8, wide = 0.72, loose = false, warm = 0, cold = 0, drip = 0, iceX = 0, clock = 0, quietUntil = 0, news = {};
  const speak = (text) => { quietUntil = clock + 1.2 + text.length * 0.07; say(text); };
  const remark = (key, text) => { if (!news[key] && !pond && clock > quietUntil) { news[key] = 1; speak(text); } };
  function pondStart() { mode = 0; frozen = 0; temp = 8; wide = 0.5; loose = true; iceX = 0; cap = 0.3; pond = true; news = {}; }
  const puff = () => sound.whoosh(0.4);
  function set(m) {
    mode = mode === m ? 0 : m; news = {}; mode === 1 ? sound.chime() : mode ? puff() : sound.click();
    speak(mode === 1 ? 'The heat lamp is on. What will happen to the ice and water?' : mode ? 'Brr! The freezer blows cold air. What will happen?' : 'All off.');
  }
  function fresh(quietly) { cap = 1; pond = false; mode = 0; frozen = 1; temp = -8; wide = 0.72; loose = false; iceX = 0; news = {}; if (quietly === true) return; sound.clink(0.8); speak('New ice! How can we get the duck out?'); }

  function shapeAll(dt, t) {
    // the ice: `wide` is its share of the dish, its height follows from how much of it there is
    const vol = (frozen * VOLUME) / LIGHT, w = Math.max(0.02, wide * (W - 0.06)), d = Math.max(0.02, wide * (D - 0.06)), h = vol / (w * d), base = (W - 0.04) * (D - 0.04);
    ice.visible = frozen > 0.004;
    let level = ((1 - frozen) * VOLUME) / Math.max(0.05, base - (ice.visible ? w * d : 0)); // resting on the bottom
    let lift = 0;
    if (!ice.visible || level > h * LIGHT) { level = VOLUME / base; lift = Math.max(0, level - h * LIGHT); } // afloat
    const solid = wide > 0.97; if (solid) lift = VOLUME / base > h * LIGHT ? VOLUME / base - h * LIGHT : 0;
    iceX += ((loose && !solid ? -(W / 2 - w / 2 - 0.05) : 0) - iceX) * (1 - Math.exp(-2 * dt));
    const bob = frozen < 0.98 && !solid ? Math.sin(t * 1.9) * 0.006 : 0;
    ice.scale.set(w, h, d); ice.position.set(iceX, FLOOR + lift + h / 2 + (lift > 0 ? bob : 0), 0);
    const wet = solid ? Math.min(level, lift + 0.001) : level; water.visible = wet > 0.004; water.scale.y = Math.max(0.001, wet); water.position.set(0, FLOOR + wet / 2, 0);
    if (!loose) duck.position.lerp(p.set(0, ice.position.y - 0.02, 0), 1);
    else {
      const stuck = solid && frozen > 0.3, k = 1 - Math.exp(-4 * dt);
      if (!stuck) { duck.position.x += (Math.min(0.24, w * 0.6) * (ice.visible && !solid ? 1 : 0) - duck.position.x) * k * 0.6; duck.position.y += (FLOOR + Math.max(0.14, VOLUME / base + 0.07) + Math.sin(t * 1.9) * 0.012 - duck.position.y) * k; duck.rotation.z = Math.sin(t * 1.5) * 0.06; }
    }
  }
  shapeAll(1, 0);

  return {
    root, name: 'Ice and water', rugColor: '#8fdcf2', hello: 'Oh no, a toy duck is stuck in the ice! Turn on the heat lamp!',
    get color() { return mode === 1 ? '#ffb066' : mode === 2 ? '#7da6ee' : '#7fc9e2'; },
    ask: ['How could we get the duck out?', 'Where did the ice go?', 'How could we turn the water back into ice?'],
    home: 'Freeze a small toy in a tub of water overnight. Let your child find ways to free it: warm hands, warm water, a sunny spot. Keep small ice cubes away from little mouths.',
    show: () => [frozen === 0 ? new THREE.Vector3(-1.05, TOP + 0.8, 0.2) : new THREE.Vector3(0, TOP + 1.68, 0.2)],
    view: { at: [0, 1.75, 0], w: 3.3, h: 2.25, pitch: 0.24 },
    facts: ['Ice is water that froze. When water gets cold enough, it turns hard.', 'Heat makes ice melt into water. Cold makes water freeze into ice. You can go back and forth!', 'Ice is a little lighter than the same amount of water. That is why it floats!', 'See the red line stop at the black mark? Ice stays that cold until it has all melted.'],
    science: 'Ice and liquid water are the same stuff, H2O. Ice melts, and water freezes, at 0 °C (32 °F), which is the black mark on the thermometer. While both are there, heat goes into melting the ice, not into making it warmer, so the thermometer waits. Water takes up about 9 percent more room when it freezes, so ice is lighter for its size and floats with most of it under water. Water is heaviest at about 4 °C, so in a pond the coldest water stays on top and freezes first, and the ice then slows further freezing. The real thing takes hours, not seconds.',
    names: [['Heat lamp', () => (pond ? null : p.set(0.72, TOP + 1.72, 0))], ['Freezer', () => (pond ? null : p.set(-1.2, TOP + 1.32, 0))], ['Thermometer', () => pond ? null : p.set(TX - 0.02, TOP - 0.06, 0.5)], ['Ice', () => (ice.visible && (!pond || cap < 1) && frozen > 0.12 ? p.set(ice.position.x - ice.scale.x * 0.28, ice.position.y + Math.min(0.1, ice.scale.y * 0.2), D / 2) : null)], ['Water', () => (water.visible && water.scale.y > 0.12 ? p.set(0.33, FLOOR + 0.07, D / 2) : null)]],
    next: () => (telling() ? null : frozen > 0 && mode !== 1 && !(mode === 2 && frozen < 1) ? 'warm' : frozen === 0 && mode !== 2 ? 'cold' : null),
    story: [
      { say: 'This is the story of a pond in winter. Two little fish live here.', do: pondStart, hold: 2, see: { at: [0, 1.25, 0], w: 2, h: 1.3, pitch: 0.22 } },
      { say: 'The days get shorter. A cold wind blows, and the water gets colder and colder.', do() { mode = 2; cap = 0; puff(); }, hold: 3, see: null },
      { say: 'When water gets cold enough, it freezes. Look! The top is turning into ice.', do() { cap = 0.3; }, hold: 4, see: { at: [0, 1.2, 0], w: 1.8, h: 1.1, pitch: 0.18 } },
      { say: 'Ice is a little lighter than water. So it floats on top, like a lid.', hold: 2.5 },
      { say: 'The lid keeps the cold wind away. Down below, the water is still water.', hold: 2.5, see: { at: [0, 1.05, 0], w: 1.3, h: 0.8, pitch: 0.12 } },
      { say: 'The fish move very slowly and rest. They wait there all winter long.', hold: 3 },
      { say: 'Then spring comes, and the sun gets warm again. Our lamp can be the sun!', do() { mode = 1; sound.chime(); }, hold: 2.5, see: null },
      { say: 'Drip, drip, drip. The ice melts, and it turns back into water.', hold: 3.5, see: { at: [0, 1.25, 0], w: 2, h: 1.3, pitch: 0.22 } },
      { say: 'It is the very same water! It can freeze and melt again and again, every single year.', hold: 2 },
    ],
    actions: [
      { id: 'warm', label: 'Heat lamp', icon: '<path d="M20 4c2 7 10 10 10 20a10 10 0 0 1-20 0c0-5 3-7 4-11 2 1 3 3 3 5 3-4 4-9 3-14z" fill="#ff8a2b"/>', run: () => set(1) },
      { id: 'cold', label: 'Freezer', icon: '<path d="M20 4v32M6 12l28 16M34 12 6 28" stroke="#2f9be0" stroke-width="4"/><path d="M15 6l5 5 5-5M15 34l5-5 5 5" stroke="#2f9be0"/>', run: () => set(2) },
      { id: 'fresh', label: 'Start over', icon: '<path d="M9 13a14 14 0 1 1-3 9" stroke-width="4"/><path d="M8 4v10h10" stroke-width="4"/>', run: () => fresh() },
    ],
    tap(ray) { if (ray.intersectObject(coldHit)[0]) set(2); else if (ray.intersectObject(hit)[0]) set(mode !== 1 && frozen > 0 ? 1 : 2); },
    get state() { return { mode, frozen, temp, wide, loose }; },
    update(dt, t, active) {
      const e = 1 - Math.exp(-5 * dt);
      warm += ((mode === 1 && active ? 1 : 0) - warm) * e; cold += ((mode === 2 && active ? 1 : 0) - cold) * e;
      glow.emissive.set('#ff8a2a').multiplyScalar(warm); glow.emissiveIntensity = 1.1; beam.material.opacity = 0.13 * warm; lamp.intensity = 1.1 * warm; lampOn.color.set('#7fa7c4').lerp(tint.set('#39d07a'), cold);
      fan.rotation.z -= cold * 14 * dt;
      mist.forEach((m) => { const k = (m.userData.k + t * 0.34) % 1, w = m.userData.k * 40; m.position.set(-0.98 + k * 1.35, TOP + 0.82 - 0.1 * k + Math.sin(w + t) * 0.09, 0.12 + Math.cos(w * 1.7) * 0.16 * k); m.scale.setScalar(0.16 + k * 0.42); m.material.opacity = 0.42 * cold * Math.sin(k * Math.PI); m.visible = cold > 0.02; });
      const tell = telling(); if (wasTold && !tell && pond) fresh(true); wasTold = tell; duck.visible = !pond; wetMat.opacity = pond ? 0.26 : 0.45;
      fishes.forEach((f, i) => { f.g.visible = pond; if (!pond) return; const s = t * (0.55 - 0.38 * cold) + i * 3.1, dir = Math.cos(s) > 0 ? 0 : Math.PI; f.g.position.set(Math.sin(s) * 0.34, FLOOR + 0.07 + i * 0.07 + Math.sin(t * 1.3 + i) * 0.008, i ? -0.12 : 0.16); f.g.rotation.y += (dir - f.g.rotation.y) * (1 - Math.exp(-4 * dt)); f.tail.rotation.y = Math.sin(t * (7 - 5 * cold) + i) * 0.5; });
      if (active) {
        clock += dt;
        const air = mode === 1 ? HOT : mode === 2 ? COLD : ROOM, before = frozen;
        // heat changes the temperature, except at 0 degrees, where it all goes into melting or freezing
        if (temp < 0 && air > 0 && frozen > 0) temp = Math.min(0, temp + (air + 10) * 0.12 * dt);
        else if (temp > 0 && air < 0) temp = Math.max(cap ? 0 : 1, temp + (air - temp) * 0.14 * dt);
        else if (frozen > 0 && air > 0) { temp = 0; frozen = Math.max(0, frozen - air * 0.0016 * dt); }
        else if (frozen < 1 && air < 0) { temp = 0; frozen = Math.max(frozen, Math.min(cap, frozen - air * 0.0021 * dt)); }
        else temp += (Math.max(-20, Math.min(45, air)) - temp) * 0.16 * dt;
        if (frozen < before) {
          wide *= Math.cbrt(frozen / before);
          if ((drip += dt * (mode === 1 ? 3 : 1)) > 1.1 && frozen > 0.3) { drip = 0; spray(p.set(ice.position.x + (Math.random() - 0.5) * ice.scale.x, ice.position.y + ice.scale.y * 0.3, ice.scale.z / 2 + 0.02).add(root.position), { n: 1, color: '#6cc6f5', up: 0, out: 0.05 }); sound.plop(1.6); }
          if (!loose && frozen < 0.2) { loose = true; sound.plop(0.9); quietUntil = 0; remark('free', 'The duck is free! Hello, duck!'); }
        } else if (frozen > before) { wide += (1 - wide) * (1 - Math.exp(-0.9 * dt)); if (wide > 0.97) wide = 1; }
        if (mode !== 2 && frozen < 0.75 && frozen > 0.3) remark('melt', 'Drip, drip! The heat melts the ice. It is turning into water.');
        if (mode !== 2 && frozen === 0) remark('gone', 'All the ice is water now! Can you make it ice again?');
        if (mode === 2 && frozen > 0.35 && frozen < 0.8) remark('freeze', 'Look, the cold air freezes the water. It is turning into ice!');
        if (mode === 2 && frozen === 1) remark('hard', loose ? 'Hard ice again! Now the duck is stuck.' : 'The ice stays hard when it is cold.');
      }
      frost.opacity += ((temp <= 0 && frozen > 0.9 ? 0.22 : cold * 0.12) - frost.opacity) * (1 - Math.exp(-1.5 * dt));
      column.scale.y = TALL * THREE.MathUtils.clamp(0.3 + (temp / 50) * 0.7, 0.05, 0.97);
      shapeAll(dt, t);
    },
  };
}
