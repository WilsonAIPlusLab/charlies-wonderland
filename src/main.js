import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HOMES, homeAt, homeList } from './homes.js';
import { createToys } from './toys.js';
import { createWorld } from './world.js';
import { animals } from './animals/index.js';
import { createKeeper } from './keeper.js';
import { sculptAll, sendFor, serve } from './sculptor.js';
import { sound, unlock, setMuted } from './sound.js';

// In the finished page this same file also runs inside the background workers, where there is no document.
const inPage = typeof document !== 'undefined';
const $ = (s) => (inPage ? document.querySelector(s) : null);
const canvas = $('#stage'), loading = $('#loading');

// Who comes first: the chosen one, then the big ones people look for.
const order = () => [location.hash.slice(1), 'elephant', 'lion', 'hippo', 'crocodile', 'giraffe', ...Object.keys(animals)].filter((id, i, all) => animals[id] && all.indexOf(id) === i);

if (!inPage) serve();
// Let the title and buttons paint first.
else setTimeout(() => {
  sendFor(order().slice(0, 4));
  try { start(); } catch (e) {
    console.error(e);
    loading.querySelector('p').textContent = 'The zoo needs a browser with 3D graphics (WebGL). Please try another browser or device.';
  }
}, 30);

function start() {
  const small = Math.min(innerWidth, innerHeight) < 600 || matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const sharp = Math.min(devicePixelRatio, small ? 1.6 : 2);
  renderer.setPixelRatio(Math.min(sharp, 1)); // a lighter picture while everyone arrives
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // asking for error reports makes the page wait for the graphics chip
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 600);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, enablePan: false, minPolarAngle: 0.7, maxPolarAngle: 1.53 });

  const t0 = performance.now();
  const world = createWorld(scene, { small }), { homes, trees } = world;
  world.tank.viewer = camera.position;
  for (const h of Object.values(homes)) h.herd = []; // neighbours only mind each other
  const toys = createToys(scene, homes, { sound });
  scene.traverse((o) => o.isLight && o.layers.enable(1)); toys.reflect(...world.scenery); world.gather();

  /* floating hearts */
  const hc = document.createElement('canvas'); hc.width = hc.height = 64;
  const hx = hc.getContext('2d'); hx.fillStyle = '#ff4f7b';
  hx.beginPath(); hx.moveTo(32, 56); hx.bezierCurveTo(-14, 24, 14, -4, 32, 18); hx.bezierCurveTo(50, -4, 78, 24, 32, 56); hx.fill();
  const heartMap = new THREE.CanvasTexture(hc); heartMap.colorSpace = THREE.SRGBColorSpace;
  const hearts = Array.from({ length: 27 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartMap, transparent: true, depthWrite: false }));
    s.visible = false; scene.add(s); return s;
  });
  let nextHeart = 0;
  const onHearts = (p) => Array.from({ length: 9 }, () => hearts[nextHeart++ % hearts.length]).forEach((h, i) => {
    h.visible = true; h.position.copy(p); h.userData = { t: -i * 0.09, vx: (Math.random() - 0.5) * 0.8, vz: (Math.random() - 0.5) * 0.8 };
  });

  /* every family lives in its own home; `chosen` are the ones being played with */
  const herd = [], grownups = [], ids = Object.keys(animals), picked = location.hash.slice(1);
  let level = 0, furMax = 7, chosen = [], wanted = '';
  // Each family joins as soon as it is sculpted, and grows into view.
  const arriving = [];
  function arrive(id) {
    const home = homes[animals[id].lives], shared = { sound, onHearts, herd: home.herd, home, small, viewer: camera.position, pond: home.pond, trees: home.things ?? [] };
    const a = animals[id].create({ ...shared, toy: toys.of(id)?.[0] }), [x, z, heading] = animals[id].home;
    Object.assign(a, { id, home, info: animals[id] });
    a.enter(home.x + x, home.z + z, heading);
    a.child = a.info.createBaby({ ...shared, parent: a, toy: toys.of(id)?.[1] });
    a.child.enter();
    const join = () => {
      for (const b of [a, a.child]) { herd.push(b); home.herd.push(b); scene.add(b.root); arriving.push({ b, size: b.root.scale.x, t: 0 }); b.root.scale.setScalar(0.01); }
      grownups.push(a); if (id === 'flamingo') toys.reflect(a.root, a.child.root);
      document.querySelector(`#picker [data-animal=${id}]`).classList.remove('waiting');
      choose(wanted);
      if (grownups.length === ids.length) { built = performance.now() - t0; renderer.setPixelRatio(sharp); resize(); if (wanted === 'everyone') $('#hint').textContent = HINT; }
    };
    // prepare the coats without stopping the picture
    return Promise.all([a, a.child].map((b) => renderer.compileAsync(b.root, camera, scene))).then(join, join);
  }
  const family = (list) => list.flatMap((a) => [a, a.child]);
  const nameOf = (a) => a.info.name.toLowerCase();
  const HINT = 'Which home shall we visit?', TIP = 'Tap an animal, the grass or the water', SEA_TIP = 'Tap someone, or the water, and they will come';
  // the buttons come in two kinds: the aquarium's animals are in water, all the others (the pond's too) on land
  const kindOf = (id) => animals[id] && (animals[id].lives === 'aquarium' ? 'water' : 'land');
  function sortBy(kind) {
    document.querySelectorAll('#types button').forEach((b) => (b.ariaPressed = b.dataset.type === kind));
    document.querySelectorAll('#picker [data-animal]').forEach((b) => (b.hidden = !!animals[b.dataset.animal] && kindOf(b.dataset.animal) !== kind));
  }
  function choose(id) {
    wanted = animals[id] || homes[id] ? id : 'everyone';
    const one = herd.find((a) => a.id === wanted), all = wanted === 'everyone';
    chosen = one ? [one] : all ? grownups : grownups.filter((a) => a.home.id === wanted);
    document.body.dataset.animal = animals[wanted] ? wanted : 'everyone';
    document.body.classList.toggle('map', all); const wetOnes = (one?.home ?? homes[animals[wanted]?.lives ?? wanted])?.tank;
    document.body.classList.toggle('sea', !!wetOnes); $('[data-do=gallop] span').textContent = wetOnes ? 'Zoom' : 'Run';
    $('#hint').textContent = one ? `Tap the ${nameOf(one)}${wetOnes ? ' or the water' : ', the grass or the water'}` : all && grownups.length < ids.length ? 'The animals are coming!' : all ? HINT : wetOnes ? SEA_TIP : TIP;
    document.querySelectorAll('#picker [data-animal]').forEach((b) => (b.ariaPressed = b.dataset.animal === wanted));
    if (!all) sortBy(kindOf(one?.id ?? wanted) ?? (wanted === 'aquarium' ? 'water' : 'land'));
  }
  let built = 0;
  document.querySelectorAll('#picker [data-animal]').forEach((b) => animals[b.dataset.animal] && b.classList.add('waiting'));
  sortBy('land'); choose(picked);
  canvas.ariaLabel = `A zoo with a savanna, a wetland, lion rocks and an aquarium: ${ids.map((id) => animals[id].name.toLowerCase()).join(', ')} and their babies`;

  const focus = new THREE.Vector3(), want = new THREE.Vector3();
  let column = 0, room = 0.8, navTop = 0; // navTop: height of the space the bottom buttons take
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    layout();
  }
  function layout() { // make room for the buttons
    const w = innerWidth, h = innerHeight;
    camera.aspect = w / h;
    camera.fov = w < h ? 52 : 38;
    // shift the picture up a little so the buttons never cover the hooves
    // and sideways, clear of the column of animal buttons
    navTop = h - $('[data-do=feed]').getBoundingClientRect().top;
    column = w > 700 && h > 520 ? $('#picker').offsetWidth + 28 : 0;
    // on phones, centre the picture in the space between the two groups of buttons
    if (column) { room = 0.8; camera.setViewOffset(w, h, column / 2, h * 0.06, w, h); } else {
      const top = $('#picker').getBoundingClientRect().bottom / h, bottom = $('[data-do=feed]').getBoundingClientRect().top / h;
      room = bottom - top; camera.setViewOffset(w, h, 0, h * (0.5 - (top + bottom) / 2), w, h);
    }
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  // The camera follows whoever is chosen, and backs away as a group spreads out.
  const at = new THREE.Vector3(), right = new THREE.Vector3(), mid = new THREE.Vector3();
  let reach = 0, glide = 9, turning = null;
  const slopeX = () => Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * (1 - column / innerWidth);
  // A new place: set off gently, and look from the visitors' side, from higher up when there is more to see.
  function setOff() {
    glide = 0;
    turning = { front: !animals[wanted], tilt: wanted === 'everyone' ? 0.6 : homes[wanted]?.tank ? 0.1 : homes[wanted] ? 0.3 : 0.16 };
  }
  controls.addEventListener('start', () => (turning = null)); // a finger always wins
  const round = new THREE.Spherical();
  function turnView(dt) {
    if (!turning || glide > 4) return;
    const k = (1 - Math.exp(-2.4 * dt)) * Math.min(1, glide * 1.5);
    round.setFromVector3(camera.position.sub(focus));
    round.phi += (Math.PI / 2 - turning.tilt - round.phi) * k;
    if (turning.front) round.theta -= round.theta * k;
    camera.position.setFromSpherical(round).add(focus);
  }
  const tankView = () => Math.min(48, Math.max(23, 11 / slopeX() + 6)); // back far enough to see the whole tank
  function aimCamera() {
    want.set(0, 0, 0); mid.set(0, 0, 0);
    if (wanted === 'everyone') { // the whole zoo, like a map
      want.set(6.4, 0, 11); mid.copy(want);
      return Math.min(112, Math.max(30.5 / slopeX() + 5, 18.5 / (room * Math.tan((camera.fov * Math.PI) / 360))));
    }
    if (!chosen.length) { // still on their way
      const h = homes[wanted] ?? homes[animals[wanted].lives];
      want.set(h.x, h.tank ? 4.2 : 1.4, h.z); mid.copy(want); if (h.tank) return tankView(); return camera.aspect < 1 ? 26 : 20;
    }
    if (homes[wanted]?.tank) { const h = homes[wanted]; want.set(h.x, 4.2, h.z); mid.copy(want); return tankView(); }
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    let lo = Infinity, hi = -Infinity, dist = 0, tall = 0;
    for (const a of chosen) {
      const { focus: f, distance, height } = a.info.view;
      at.set(f[0], f[1], 0).applyAxisAngle(THREE.Object3D.DEFAULT_UP, a.root.rotation.y).add(a.root.position);
      const s = at.dot(right);
      lo = Math.min(lo, s - a.radius); hi = Math.max(hi, s + a.radius);
      const c = a.child.root.position.dot(right);
      lo = Math.min(lo, c - a.child.radius); hi = Math.max(hi, c + a.child.radius);
      dist = Math.max(dist, distance); tall = Math.max(tall, height);
      want.add(at); mid.add(a.root.position);
    }
    want.divideScalar(chosen.length); mid.divideScalar(chosen.length);
    want.y = tall * (chosen.length > 1 ? 0.4 : 0.48) + (chosen.length > 1 ? 0 : chosen[0].root.position.y);
    if (chosen.length === 1 && !homes[wanted]) {
      // look mostly at the grown-up, a little towards its baby, and back off until both fit
      if (chosen[0].info.view.leaps?.includes(chosen[0].state.mode)) { // stand back and look up at the top of the water, not to miss a leap
        const { x, z, level } = world.tank; want.x = (want.x + x) / 2; want.z = (want.z + z) / 2; want.y = level - 1; mid.copy(want); return Math.max(17, 8 / slopeX());
      }
      const [a] = chosen, { child: b } = a, slope = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * (1 - column / innerWidth) * 0.92;
      at.copy(b.root.position).sub(a.root.position).setY(0);
      const loose = a.home.tank && at.length() > 2.6; if (loose) at.setLength(2.6); // a pup far off may leave the picture
      want.addScaledVector(at, 0.25);
      at.copy(b.root.position).sub(want); if (loose) at.setLength(Math.min(at.length(), 2.2));
      const nearer = at.x * -right.z + at.z * right.x, base = Math.max(dist * (camera.aspect < 1 ? 1.32 : 1), (tall * 1.15) / (room * 2 * Math.tan((camera.fov * Math.PI) / 360)));
      return Math.min(base * (a.home.tank ? 1.35 : 1.6), Math.max(base, (Math.abs(at.dot(right)) + b.radius) / slope + nearer));
    }
    // aim at the middle of the group as seen from here
    want.addScaledVector(right, (lo + hi) / 2 - want.dot(right));
    // far enough back that everyone fits, counting that nearer animals look bigger
    const slope = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * (1 - column / innerWidth) * 0.95, middle = want.dot(right);
    let need = Math.max(dist * 1.12, homes[wanted] ? homes[wanted].r * 1.45 : 0);
    for (const a of chosen) for (const b of [a, a.child]) {
      at.copy(b.root.position).sub(want);
      const nearer = at.x * -right.z + at.z * right.x;
      need = Math.max(need, (Math.abs(b.root.position.dot(right) - middle) + b.radius * 1.1) / slope + nearer);
    }
    return Math.min(camera.aspect < 1 ? 32 : 27, need);
  }
  if (animals[wanted]) camera.position.set(1.7, 0.85, 5.4); else camera.position.set(0, wanted === 'everyone' ? 0.68 : homes[wanted]?.tank ? 0.1 : 0.31, 1);
  camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  reach = aimCamera();
  focus.copy(want);
  camera.position.setLength(reach).add(focus);

  // Friends who wander between the camera and the chosen animal step aside.
  const view = new THREE.Frustum(), sight4 = new THREE.Matrix4(), ball = new THREE.Sphere();
  const sight = new THREE.Vector3(), off = new THREE.Vector3();
  function clearView(dt) {
    const [star] = chosen;
    [star, star?.child].forEach((b, i) => { if (b && !homes[wanted] && wanted !== 'everyone') world.peek[i].set(b.root.position.x, b.root.position.y + b.radius * 0.7, b.root.position.z, b.radius * 1.25); else world.peek[i].w = 0; });
    // a tree between the camera and its focus steps out of the picture, unless someone is eating from it
    view.setFromProjectionMatrix(sight4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (wanted === 'everyone') { for (const a of herd) a.root.visible = true; for (const k of [...world.far, ...trees.map((q) => q.root)]) k.visible = true; world.tank.show(true); return; }
    // the big tank must not stand between the visitor and another home
    const { x: tx, z: tz, r: tr } = world.tank, sea = chosen[0]?.home.tank || homes[animals[wanted]?.lives ?? wanted]?.tank;
    sight.copy(focus).sub(camera.position).setY(0); off.set(tx, 0, tz).sub(camera.position).setY(0);
    const inFront = off.dot(sight) / sight.length(), beside = Math.abs(off.x * sight.z - off.z * sight.x) / sight.length(), tankSeen = sea || !(off.length() < tr + 1.5 || (inFront > 0 && inFront < sight.length() && beside < tr + 1));
    world.tank.show(tankSeen);
    for (const k of world.far) k.visible = k.position.distanceTo(camera.position) > 13 && !(sea && k.position.z > tz + tr && Math.abs(k.position.x - tx) < tr + 6 && k.position.z < camera.position.z + 4);
    for (const k of trees) {
      sight.copy(focus).sub(camera.position).setY(0); off.copy(k.root.position).sub(camera.position).setY(0);
      const len = sight.length(), along = off.dot(sight) / len, side = Math.abs(off.x * sight.z - off.z * sight.x) / len;
      k.root.visible = !(along > -2 && along < len - 1.5 && side < (sea ? tr + 4 : 1.5 + Math.max(0, 6 - along) * 0.3)) || chosen.some((a) => a.state.eat?.tree === k && along > 3);
    }
    if (chosen.length) for (const a of herd) {
      off.copy(a.root.position).sub(camera.position).setY(0);
      if (chosen.includes(a.parent ?? a)) { a.root.visible = true; a.inWay = 0; continue; }
      sight.copy(focus).sub(camera.position).setY(0);
      const len = sight.length();
      sight.divideScalar(len);
      const along = off.dot(sight), side = -off.x * sight.z + off.z * sight.x;
      const inWay = (sea && off.length() < a.radius + 3 && along < len - 0.5) || along > 0 && along < len - Math.min(0.8, chosen[0].radius * 0.6) && Math.abs(side) < a.radius + Math.max(0, 4 - along) * 0.5; // close ones loom large
      // if stepping aside takes too long, vanish until the view is clear
      a.inWay = inWay ? Math.min(2.5, (a.inWay ?? 0) + dt) : Math.max(0, (a.inWay ?? 0) - dt * 2);
      a.root.visible = off.length() > a.radius + 0.5 && a.inWay < (a.root.visible ? 2 : 0.8);
      // animals in another home, out of the picture, need not be drawn
      ball.center.copy(a.root.position); ball.radius = a.radius + 7;
      if (!view.intersectsSphere(ball) || (!tankSeen && (a.home ?? a.parent.home).tank)) a.root.visible = false;
      if (a.parent || a.home.tank || !['idle', 'graze'].includes(a.state.mode)) continue;
      if (along < 0 || along > len || Math.abs(side) > a.radius + along * 0.25) continue;
      const s = side < 0 ? -1 : 1;
      a.walkTo(at.copy(focus).setY(0).addScaledVector(sight, 3).add(off.set(-sight.z, 0, sight.x).multiplyScalar(s * (chosen[0].radius + a.radius + 1.2))));
    }
  }

  // Water lovers go in together; the others find their own places round the edge.
  function toWater(home) {
    const { pond } = home;
    const inside = chosen.filter((a) => a.loves), drinkers = chosen.filter((a) => !a.loves);
    pond.splash(spot.x, spot.z, 0.35); sound.wade();
    if (inside.length === 1) {
      const x = spot.x - pond.x, z = spot.z - pond.z, l = Math.hypot(x, z), far = pond.r * 0.55, k = l > far ? far / l : 1;
      inside[0].play(pond.x + x * k, pond.z + z * k);
    } else {
      inside.filter((a) => a.radius > 1).sort((a, b) => a.root.position.x - b.root.position.x).forEach((a, i) => a.play(pond.x + (i ? 1.6 : -1.6), pond.z + (i ? 1.1 : -0.9)));
      inside.filter((a) => a.radius <= 1).forEach((a) => a.play(pond.x + pond.r * 0.55, pond.z + pond.r * 0.55));
    }
    const ring = drinkers.map((a) => ({ a, at: Math.atan2(a.root.position.z - pond.z, a.root.position.x - pond.x) })).sort((p, q) => p.at - q.at);
    for (let n = 0; n < 30 && ring.length > 1; n++) ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length], gap = q.at - p.at + (i === ring.length - 1 ? Math.PI * 2 : 0);
      if (gap < 0.8) { p.at -= (0.8 - gap) / 2; q.at += (0.8 - gap) / 2; }
    });
    ring.forEach(({ a, at: t }) => a.play(pond.x + Math.cos(t), pond.z + Math.sin(t)));
  }

  /* tapping */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), spot = new THREE.Vector3(), view3 = new THREE.Plane();
  const aim = (e) => { ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(ndc, camera); };
  const toyAt = () => toys.at(ray) ?? (chosen[0]?.home.tank && world.tank.toys.find((t) => ray.intersectObject(t.root, true).length)) ?? null;
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { unlock(); down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 10) return;
    down = null;
    if (keeper.bathing()) return;
    hideHint(); aim(e);
    const seen = herd.filter((a) => a.root.visible);
    const touching = ray.intersectObjects(seen.map((a) => a.hit)).map((h) => seen.find((a) => a.hit === h.object));
    const touched = touching.find((a) => a.parent) ?? touching[0]; // little ones are harder to hit, so they win
    if (!chosen.length) return;
    keeper.away();
    if (touched) { wake(); touched.hop(); }
    else if (wanted !== 'everyone' && toyAt()) {
      // touch a toy and its owner comes to play
      const { id } = toyAt(), owner = grownups.find((a) => a.id === id);
      if (!chosen.some((a) => a.id === id)) visit(id, true);
      if (owner) { wake(); keeper.play(owner); } // or it is still on its way
    } else if (chosen[0].home.tank && wanted !== 'everyone' && world.tank.sees(ray)) {
      // everyone chosen swims to where the water was touched
      wake(); view3.setFromNormalAndCoplanarPoint(camera.getWorldDirection(at), focus);
      if (ray.ray.intersectPlane(view3, spot)) { sound.wade(); world.tank.bubble(spot, 8, 0.07, 0.3); chosen.forEach((a, i) => a.walkTo(at.copy(spot).add(off.set(Math.sin(i * 2.4) * 1.6, Math.cos(i * 2.4) * 1.1, i % 2 ? 1 : -1).multiplyScalar(chosen.length > 1 ? 1 : 0)))); }
    } else if (wanted === 'everyone' && world.tank.sees(ray)) visit('aquarium');
    else if (ray.ray.intersectPlane(plane, spot) && spot.length() < 90) {
      const there = homeAt(spot.x, spot.z), here = chosen[0].home;
      if (there && (wanted === 'everyone' || there.id !== here.id)) return visit(there.id); // off to another home
      if (wanted === 'everyone') return;
      wake();
      if (here.pond.dist(spot.x, spot.z) < 0) return toWater(here);
      // a group lines up around the spot instead of squeezing onto it
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      at.set(here.x, 0, here.z); spot.sub(at).clampLength(0, here.r - (chosen.length > 1 ? 7.5 : 3)).add(at);
      const many = chosen.length > 2, gap = many ? 13 / (chosen.length - 1) : 4, back = many ? 1.9 : 0, depth = new THREE.Vector3(-right.z, 0, right.x);
      const order = [...chosen].sort((a, b) => a.root.position.dot(right) - b.root.position.dot(right));
      order.forEach((a, i) => a.walkTo(at.copy(spot).addScaledVector(right, (i - (order.length - 1) / 2) * gap).addScaledVector(depth, i % 2 ? -back : back)));
    }
  });

  /* buttons */
  const btn = (n) => $(`[data-do=${n}]`);
  const hideHint = () => $('#hint').classList.add('gone');
  const state = { night: false, fact: {}, turn: 0 };
  const say = (text) => {
    if (!('speechSynthesis' in window) || $('#mute').ariaPressed === 'true') return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.9; u.pitch = 1.15;
    speechSynthesis.speak(u);
  };
  const setNight = (on) => {
    state.night = on; world.setNight(on); herd.forEach((a) => a.night(on));
    btn('night').ariaPressed = on; btn('night').querySelector('span').textContent = on ? 'Wake up' : 'Bedtime';
  };
  const wake = () => state.night && setNight(false);
  const showFact = () => {
    if (!chosen.length) return;
    const { info } = chosen[state.turn++ % chosen.length]; // a group takes turns
    const n = state.fact[info.name] = ((state.fact[info.name] ?? -1) + 1) % info.facts.length;
    $('#fact').hidden = false; $('#fact h2').textContent = info.name + ' fact'; $('#fact p').textContent = info.facts[n];
    say(info.facts[n]);
  };
  const closeFact = () => { $('#fact').hidden = true; window.speechSynthesis?.cancel(); };
  const allMagic = () => chosen.length > 0 && chosen.every((a) => a.state.magic);
  const showMagic = () => (btn('magic').ariaPressed = allMagic());
  function visit(id, silent = false) {
    if (id === wanted) return;
    keeper.away(); closeFact();
    if (animals[id]) crew.first(id); choose(id); layout(); setOff(); state.turn = 0; showMagic();
    history.replaceState(null, '', '#' + id);
    if (!silent) say(animals[id] ? animals[id].name + '!' : homes[id] ? HOMES[id].hello : 'The whole zoo!');
  }
  addEventListener('hashchange', () => { const id = location.hash.slice(1); if (animals[id] || homes[id] || id === 'everyone') visit(id, true); }); // a bookmark opened while the zoo is already here
  document.querySelectorAll('#types button').forEach((b) => (b.onclick = () => {
    unlock(); sound.pop(); sortBy(b.dataset.type); layout();
    say(b.dataset.type === 'water' ? 'These animals live in the aquarium.' : 'These are the land animals.');
  }));
  document.querySelectorAll('#picker [data-animal]').forEach((b) => (b.onclick = () => { unlock(); hideHint(); visit(b.dataset.animal); }));
  const keeper = createKeeper({
    animals, grownups, chosen: () => chosen, group: () => HOMES[wanted]?.name ?? 'Our zoo', visit, camera, canvas, controls, scene, renderer, sound, say, wake, isNight: () => state.night,
    hint: (text) => { $('#hint').textContent = text || HINT; $('#hint').classList.toggle('gone', !text); },
  });
  const crew = sculptAll(order(), arrive);
  const actions = {
    feed: () => { closeFact(); keeper.feed(); }, play: () => { closeFact(); keeper.play(); }, bath: () => { closeFact(); keeper.bath(); }, photo: () => { closeFact(); keeper.photo(); },
    gallop: () => { wake(); chosen.forEach((a) => a.gallop()); },
    hello: () => { wake(); chosen.forEach((a, i) => [a, a.child].forEach((b, j) => setTimeout(() => state.night || b.hello(), i * 900 + j * 450))); if (chosen.length === 1 && chosen[0].info.quiet) say(chosen[0].info.quiet); },
    magic: () => { const on = !allMagic(); family(chosen).forEach((a) => a.magic(on)); showMagic(); if (on) sound.sparkle(); },
    night: () => setNight(!state.night),
    fact: showFact,
  };
  for (const [k, f] of Object.entries(actions)) btn(k).onclick = () => { unlock(); hideHint(); if (!chosen.length) return; if (!['feed', 'play', 'bath', 'photo'].includes(k)) keeper.away(); f(); };
  $('#more').onclick = showFact;
  $('#close').onclick = closeFact;
  $('#mute').onclick = () => {
    const m = $('#mute').ariaPressed !== 'true';
    $('#mute').ariaPressed = m; $('#mute').ariaLabel = m ? 'Turn sounds on' : 'Mute sounds'; setMuted(m);
    if (m) window.speechSynthesis?.cancel();
  };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#album').open) { keeper.away(); closeFact(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) window.speechSynthesis?.cancel(); });
  setTimeout(hideHint, 12000);

  /* in the whole-zoo view, a big button floats over each home */
  const labels = homeList.map((h) => {
    const b = document.createElement('button');
    b.innerHTML = `<svg viewBox="0 0 48 48"><use href="#face-${h.face}"/></svg><span>${h.name}</span>`;
    b.onclick = () => { unlock(); visit(h.id); };
    $('#homes').append(b);
    return { b, h };
  });
  function placeSigns() {
    if (wanted !== 'everyone') return;
    const floorY = innerHeight - navTop;
    for (const { b, h } of labels) {
      at.set(h.x, 0, h.z + h.r * 0.8).project(camera);
      const w = b.offsetWidth, tall = b.offsetHeight, end = innerWidth - (column || 8);
      const x = Math.min(end - w - 4, Math.max(8, ((at.x + 1) / 2) * innerWidth - w / 2)), y = Math.min(floorY - tall - 10, ((1 - at.y) / 2) * innerHeight - tall / 2);
      b.style.translate = `${x}px ${y}px`;
    }
  }

  /* loop */
  // If the picture is choppy, trade a little detail for smoothness.
  let looks = 0, time = 0, frames = 0, spent = 0;
  const watchSpeed = (dt) => {
    if (document.hidden || dt > 0.25 || time < 1.5 || (built ? shy.size < herd.length : time < 15) || level > 2) return;
    frames++; spent += dt;
    if (frames < 50) return;
    if (spent / frames > 1 / 26) {
      level++;
      if (level === 1) { furMax = 2; world.lighten(); }
      else { renderer.setPixelRatio(renderer.getPixelRatio() * 0.8); resize(); }
    }
    frames = spent = 0;
  };
  function step(dt) {
    time += dt;
    herd.forEach((a) => a.update(dt, time));
    for (let i = arriving.length - 1; i >= 0; i--) {
      const q = arriving[i], k = Math.min(1, (q.t += dt) / 0.7), c = k - 1;
      q.b.root.scale.setScalar(q.size * Math.max(0.01, 1 + 2.2 * c ** 3 + 1.2 * c * c)); // a small bounce at the end
      if (k === 1) arriving.splice(i, 1);
    }
    glide += dt;
    const need = aimCamera(), ease = 1 - Math.exp(-(chosen.length === 1 && chosen[0].home.tank ? (chosen[0].state.mode === 'run' ? 7 : 4.2) : 2.6) * dt * Math.min(1, 0.15 + glide * 0.9));
    world.update(dt, time, herd, mid, reach); toys.update(dt, time);
    const zoom = reach;
    reach += (need - reach) * ease;
    // glide along and zoom by the same factor, so a child's own zoom is kept
    camera.position.sub(focus).multiplyScalar(reach / zoom);
    focus.lerp(want, ease);
    camera.position.add(focus);
    turnView(dt);
    controls.minDistance = reach * 0.42; controls.maxDistance = Math.min(Math.max(32, reach * 1.15), reach * 1.8);
    controls.target.copy(focus);
    controls.update();
    clearView(dt); keeper.update(dt); placeSigns();
    const dots = innerHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
    if (looks++ % 20 === 0) world.leaveOut(camera.position, dots);
    for (const a of herd) a.detail(camera.position.distanceTo(a.root.position), furMax, dots);
    for (const h of hearts) if (h.visible) {
      const d = h.userData; d.t += dt; const k = d.t / 1.6;
      h.material.opacity = k < 0 ? 0 : 1 - k * k; h.scale.setScalar(0.2 * Math.min(1, Math.max(0.01, k * 5)));
      if (k > 0) { h.position.x += d.vx * dt; h.position.z += d.vz * dt; h.position.y += 0.7 * dt; }
      if (k > 1) h.visible = false;
    }
    renderer.render(scene, camera);
  }
  // The graphics chip needs a moment for every coat it sees close up for the first time. While the map is showing, draw
  // each of them once, behind the next picture, so that nobody has to wait on a first visit.
  const WINGS = 3, stage = new THREE.PerspectiveCamera(), shy = new Set(); let pause = 0;
  scene.traverse((o) => o.isLight && o.layers.enable(WINGS)); stage.layers.set(WINGS);
  function rehearse(dt) {
    if (!built || (pause -= dt) > 0) return;
    const a = herd.find((b) => !shy.has(b)); if (!a) return;
    shy.add(a); pause = 0.35;
    const undo = a.rehearse(WINGS), { autoUpdate } = renderer.shadowMap;
    stage.position.copy(a.root.position).add(at.set(3, 2, 3)); stage.lookAt(a.root.position);
    renderer.shadowMap.autoUpdate = false; renderer.render(scene, stage); renderer.shadowMap.autoUpdate = autoUpdate;
    undo();
  }
  const clock = new THREE.Timer();
  const open = () => {
    renderer.setAnimationLoop(() => { clock.update(); watchSpeed(clock.getDelta()); rehearse(clock.getDelta()); step(Math.min(clock.getDelta(), 0.05)); });
    step(0.016);
    loading.classList.add('gone');
  };
  // prepare all the materials side by side, while the animals are being unpacked
  aimCamera(); renderer.compileAsync(scene, camera).then(open, open);
  if (import.meta.env.DEV) window.__zoo = { get built() { return built; }, keeper, visit, step, herd, homes, toys, get chosen() { return chosen; }, camera, controls, renderer, scene, stop: () => renderer.setAnimationLoop(null) };
}
