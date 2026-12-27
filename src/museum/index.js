/*
 * The science museum. Each exhibit is one file that returns
 *
 *   root            THREE.Group standing on y = 0, facing +Z
 *   name color      color fills the whole room while the exhibit is being visited (it may change; then give a rugColor too)
 *   hello           asked on arrival: a question first, the thing to do last
 *   facts           said only when a child presses "Why?"
 *   ask home science   for the grown-ups' card: questions to ask, the same thing with real objects, and what is really going on
 *   story           [{ say, do, hold, see }] told aloud while the exhibit acts it out: `do` runs as the sentence starts, the next
 *                   beat waits for the voice and for `hold` seconds, `see` is a view to move the camera to
 *   names           [[text, at]] name tags pinned to things; `at` is [x, y, z] or a function giving a local point (or null)
 *   next()          the id of the button to press next, which glows; null for none
 *   view            { at, w, h, pitch }: the part that must always fit on the screen
 *   show()          [from] to demonstrate a tap, [from, to] to demonstrate a drag (local points)
 *   actions         [{ id, label, icon, run }] for the big buttons; setActions(list) swaps them, setActions(null) restores
 *   tap(ray) down(ray) move(ray) up() leave()      all optional
 *   update(dt, time, active, dim)
 *   dark            turns the room lights down
 *
 * To add one: write the file, then give it a room and a spot in SPOTS below.
 */
import '@fontsource-variable/fredoka';
import './style.css';
import * as THREE from 'three';
import { backdrop, createPicture, studio } from './picture.js';
import { sound, unlock, setMuted } from './sound.js';
import { again, finished, hush, interrupt, listen, quietFor, say, show, touched, utter } from './voice.js';
import { touchBox } from './things.js';
import { createFloat } from './float.js';
import { createMagnet } from './magnet.js';
import { createColors } from './colors.js';
import { createShadows } from './shadows.js';
import { createRamp } from './ramp.js';
import { createSeed } from './seed.js';
import { createBalance } from './balance.js';
import { createIce } from './ice.js';
import { createGears } from './gears.js';
import { createBounce } from './bounce.js';
import { createWind } from './wind.js';
import { createBubbles } from './bubbles.js';
import { createFizz } from './fizz.js';
import { createLamp } from './lamp.js';
import { createMirror } from './mirror.js';
import { createDay } from './day.js';
import { createChimes } from './chimes.js';
import { createGrow } from './grow.js';
import { createDig } from './dig.js';
import { createMoon } from './moon.js';
import { createRain } from './rain.js';
import { createHeart } from './heart.js';
import { createBridge } from './bridge.js';
import { createBoat } from './boat.js';
import { createBees } from './bees.js';
import { createBeaks } from './beaks.js';
import { createHide } from './hide.js';
import { createOcean } from './ocean.js';
import { createTracks } from './tracks.js';
import { createRot } from './rot.js';
import { createSeasons } from './seasons.js';
import { createRoots } from './roots.js';
import { createFilter } from './filter.js';
import { createPower } from './power.js';
import { createQuake } from './quake.js';
import { createSort } from './sort.js';
import { createRainbow } from './rainbow.js';
import { createPlanets } from './planets.js';
import { createTide } from './tide.js';
import { createSnow } from './snow.js';
import { createBat } from './bat.js';
import { createBeaver } from './beaver.js';
import { createWeb } from './web.js';
import { createAnts } from './ants.js';
import { createRiver } from './river.js';
import { createFly } from './fly.js';
import { createHuddle } from './huddle.js';
import { createLens } from './lens.js';

// rooms of six: few enough to choose from, big enough to tap. The first room is built at once, the others while the hall stands idle (or when first opened)
const ROOMS = [
  { id: 'move', label: 'Move', hello: 'Things that move! What do you want to try?', icon: '<path d="M3 34h34L3 14z" fill="#f2a51d"/><g transform="rotate(30 20 15)"><path d="M9 17v-5h5l3-5h8l3 5h4v5z" fill="#e0323c"/><circle cx="14" cy="18" r="3" fill="#2b2528"/><circle cx="27" cy="18" r="3" fill="#2b2528"/></g>' },
  { id: 'splash', label: 'Splash', hello: 'Splash and mix! What do you want to try?', icon: '<path d="M20 4c7 9 11 14 11 20a11 11 0 0 1-22 0C9 18 13 13 20 4z" fill="#49b4ee"/><path d="M14 24c0 4 2 6 5 6"/>' },
  { id: 'look', label: 'Look', hello: 'Look and listen! What do you want to try?', icon: '<path d="M3 20c8-13 26-13 34 0-8 13-26 13-34 0z" fill="#fff"/><circle cx="20" cy="20" r="7" fill="#5a5fd0"/><circle cx="20" cy="20" r="2.500" fill="#1d2142"/>' },
  { id: 'explore', label: 'Explore', hello: 'Let us explore! What do you want to try?', icon: '<path d="M11 24L24 11c-2-6 5-9 7-3 6 2 3 9-3 7L15 28c2 6-5 9-7 3-6-2-3-9 3-7z" fill="#fff1cf"/>' },
  { id: 'nature', label: 'Nature', hello: 'Animals and plants! What do you want to try?', icon: '<path d="M6 34C2 15 15 5 35 6c1 19-9 31-25 25" fill="#5da53c"/><path d="M5 36C12 26 18 19 27 14"/>' },
  { id: 'earth', label: 'Our Earth', hello: 'Our Earth! What do you want to try?', icon: '<circle cx="20" cy="20" r="16" fill="#49a8ee"/><path d="M10 9c5-3 10 0 9 4-1 3-5 2-5 6s-4 4-6 1c-2-4-1-9 2-11zM23 20c4-3 10-1 11 2-1 6-5 10-9 11-3-3 1-6-2-8-1-2-1-4 0-5z" fill="#5da53c" stroke-width="2"/>' },
  { id: 'wonders', label: 'Wonders', hello: 'Wonders of the world! What do you want to try?', icon: '<path d="M3 32a17 17 0 0 1 34 0" stroke="#e5383b" stroke-width="5"/><path d="M8 32a12 12 0 0 1 24 0" stroke="#ffc81f" stroke-width="5"/><path d="M13 32a7 7 0 0 1 14 0" stroke="#2f8be0" stroke-width="5"/>' },
  { id: 'discover', label: 'Discover', hello: 'Look closely! What do you want to try?', icon: '<path d="M25 25l10 10" stroke-width="6"/><circle cx="17" cy="17" r="12" fill="#bfe6fb"/><path d="M10 16c1-4 3-6 7-6" stroke="#fff" stroke-width="3"/>' },
];
// [make, room, x and z in a wide room, x and z on an upright phone]; low things stand in front of tall ones
const SPOTS = {
  ramp: [createRamp, 0, -0.35, 4.9, -1.75, 6.6],
  magnet: [createMagnet, 0, -4.7, 4.8, 2.5, 6.6],
  balance: [createBalance, 0, -4.4, 0, -2.05, -2.6],
  gears: [createGears, 0, 0, 0, 2.05, -2.6],
  bounce: [createBounce, 0, 4.3, 0, 2.3, 2],
  wind: [createWind, 0, 4.45, 4.7, -1.9, 2],
  float: [createFloat, 1, -4.4, 4.8, -2.05, 2],
  ice: [createIce, 1, 0, 0, 2.05, -2.6],
  colors: [createColors, 1, 4.3, 4.7, 2.05, 6.6],
  fizz: [createFizz, 1, 0, 4.8, -2.05, 6.6],
  bubbles: [createBubbles, 1, -4.4, 0, 2.05, 2],
  seed: [createSeed, 1, 4.3, 0, -2.05, -2.6],
  shadow: [createShadows, 2, -4.4, -0.2, -2.05, -2.6],
  mirror: [createMirror, 2, 4.3, 4.7, 2.05, 6.6],
  lamp: [createLamp, 2, -4.3, 4.8, -2.05, 6.6],
  day: [createDay, 2, 0, 0, 2.2, -2.6],
  chimes: [createChimes, 2, 4.4, 0, 2.2, 2],
  grow: [createGrow, 2, 0, 4.8, -2.05, 2],
  dig: [createDig, 3, -4.5, 0, -2.1, -2.6],
  heart: [createHeart, 3, 0, 0, -2.1, 6.6],
  moon: [createMoon, 3, 4.5, 0, 2.15, -2.6],
  rain: [createRain, 3, 0, 4.8, 2.15, 2],
  boat: [createBoat, 3, -4.6, 4.8, -2.1, 2],
  bridge: [createBridge, 3, 4.6, 4.8, 2.15, 6.6],
  beaks: [createBeaks, 4, -4.5, 0, -2.1, -2.6],
  ocean: [createOcean, 4, 0, 0, 2.15, -2.6],
  hide: [createHide, 4, 4.5, 0, -2.1, 2],
  bees: [createBees, 4, -4.6, 4.8, 2.15, 2],
  tracks: [createTracks, 4, 0, 4.8, -2.1, 6.6],
  rot: [createRot, 4, 4.6, 4.8, 2.15, 6.6],
  seasons: [createSeasons, 5, -4.5, 0, -2.1, -2.6],
  filter: [createFilter, 5, 0, 0, 2.15, -2.6],
  quake: [createQuake, 5, 4.5, 0, -2.1, 2],
  roots: [createRoots, 5, -4.6, 4.8, 2.15, 2],
  power: [createPower, 5, 0, 4.8, -2.1, 6.6],
  sort: [createSort, 5, 4.6, 4.8, 2.15, 6.6],
  rainbow: [createRainbow, 6, -4.5, 0, -2.1, -2.6],
  planets: [createPlanets, 6, 0, 4.8, -2.1, 6.6],
  bat: [createBat, 6, 4.5, 0, -2.1, 2],
  tide: [createTide, 6, -4.6, 4.8, 2.15, 2],
  beaver: [createBeaver, 6, 0, 0, 2.15, -2.6],
  snow: [createSnow, 6, 4.6, 4.8, 2.15, 6.6],
  web: [createWeb, 7, -4.5, 0, -2.1, -2.6],
  huddle: [createHuddle, 7, 0, 0, 2.15, -2.6],
  fly: [createFly, 7, 4.5, 0, -2.1, 2],
  ants: [createAnts, 7, -4.6, 4.8, 2.15, 2],
  river: [createRiver, 7, 0, 4.8, -2.1, 6.6],
  lens: [createLens, 7, 4.6, 4.8, 2.15, 6.6],
};
const WIDE_VIEW = { at: [0, 1.1, 2.1], w: 14.6, h: 5.8, pitch: 0.48 }, TALL_VIEW = { at: [0, 0.4, 2.6], w: 8.6, h: 11, pitch: 0.8 };
const HALL = { view: WIDE_VIEW, color: '#f4f3ef', hello: 'What do you want to try? Tap it!', actions: [] };
const MINE = { id: 'mine', label: 'My turn!', icon: '<path d="M15 5c2.500 0 3.500 1.800 3.500 3.800V18c1-1.500 5-1.500 5.300.7 1-1.400 4.700-1 5 1 1.500-1 4.700-.3 4.700 2.500v6c0 6.500-4.500 10.500-11 10.500-5.500 0-8-2-10.500-6.500L6 24c-2-3.200 1.800-6 4.300-3.500l1.700 1.700V8.800C12 6.800 13 5 15 5z" fill="#fff"/>' };
const $ = (s) => document.querySelector(s);

$('#mute').onclick = () => {
  const m = $('#mute').ariaPressed !== 'true';
  $('#mute').ariaPressed = m; setMuted(m);
  if (m) hush();
};
$('#caption').onclick = () => { unlock(); again(); };

document.fonts.load('700 64px "Fredoka Variable"').catch(() => {}).then(() => setTimeout(() => {
  try { start(); } catch (e) {
    console.error(e);
    $('#loading p').textContent = 'The museum needs a browser with 3D graphics (WebGL). Please try another browser or device.';
  }
}, 60));

function start() {
  const canvas = $('#stage'), small = Math.min(innerWidth, innerHeight) < 600 || matchMedia('(pointer: coarse)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  // the graphics chip inside an ordinary laptop or tablet starts with a picture it can move smoothly, rather than finding it by stuttering
  const chip = (() => { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); })();
  const most = /intel|uhd|iris|mali|adreno|powervr|swiftshader|basic render/i.test(chip) ? 1.6e6 : 4.5e6; let sharp = 1;
  const sharpness = () => renderer.setPixelRatio(Math.max(0.6, Math.min(devicePixelRatio, small ? 1.6 : 2, Math.max(0.9, Math.sqrt(most / (innerWidth * innerHeight)))) * sharp)); sharpness();
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;

  /* the room: one seamless color, so the exhibit is the only thing to look at */
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
  scene.environment = studio(renderer); const wall = backdrop(); scene.add(wall.mesh);
  const paint = new THREE.Color(HALL.color), dusk = new THREE.Color('#15173a'), tint = new THREE.Color();
  const picture = createPicture(renderer, scene, camera, !small);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.2, color: '#1d2142' })); floor.receiveShadow = true; scene.add(floor);
  const hemi = new THREE.HemisphereLight('#f3f8ff', '#e6dccb', 1.6), sun = new THREE.DirectionalLight('#fff3e0', 2.3);
  sun.position.set(-5, 12, 9); sun.target.position.set(0, 0, 1.5); sun.castShadow = true; 
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 36 }); sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
  const rim = new THREE.DirectionalLight('#dce9ff', 0.9); rim.position.set(7, 6, -8); // a cool light from behind picks out the edges
  scene.add(hemi, sun, sun.target, rim);

  /* drops of water */
  const N = 90, bits = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshStandardMaterial({ roughness: 0.4 }), N), drops = Array.from({ length: N }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
  const m4 = new THREE.Matrix4(); let turn = 0;
  bits.frustumCulled = false; scene.add(bits);
  for (let i = 0; i < N; i++) bits.setColorAt(i, tint.set('#fff'));
  function spray(p, { n, color, up, out }) {
    for (let i = 0; i < n; i++) {
      const k = turn++ % N, d = drops[k], a = Math.random() * 6.28, r = Math.random() * out;
      d.life = 0.9; d.p.copy(p); d.v.set(Math.cos(a) * r, up * (0.5 + Math.random() * 0.6), Math.sin(a) * r * 0.5); bits.setColorAt(k, tint.set(color));
    }
    bits.instanceColor.needsUpdate = true;
  }

  const exhibits = [], built = new Set(), first = location.hash.slice(1);
  let now = HALL, room = SPOTS[first]?.[1] ?? 0, open = false;
  const make = ([id, [create, where, ...spots]], i) => {
    const hushed = (text) => now.id === id && !tale && say(text); // only the exhibit being visited talks, and not during a story
    const e = create({ sound, say: hushed, spray, small, setActions: (list) => showActions(list) }), { at, w, h } = e.view;
    e.id = id; e.root.position.set(spots[0], 0, spots[1]); e.room = where; e.size = open || (SPOTS[first] && first !== id) ? 0 : 1; e.turn = 0; e.nth = i;
    e.door = touchBox(w, h + 0.6, 1.8, at[0], at[1], 0.2); e.root.add(e.door);
    e.rug = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: e.rugColor ?? e.color, roughness: 1, transparent: true, opacity: e.size }));
    e.rug.scale.set(w * 0.56, 1, 1.7); e.rug.receiveShadow = true;
    e.root.visible = e.rug.visible = e.size > 0; scene.add(e.root, e.rug); return e;
  };
  const add = (entry) => { if (!built.has(entry[0])) { built.add(entry[0]); exhibits.push(make(entry, exhibits.length)); } };
  const build = (r) => Object.entries(SPOTS).filter(([, s]) => s[1] === r).forEach(add);
  // while the hall stands still and nobody is touching it, the other rooms are made ready, one thing at a time
  const prepare = () => { const e = Object.entries(SPOTS).find(([id]) => !built.has(id)); if (e) add(e); };
  const here = () => exhibits.filter((e) => e.room === room);
  HALL.actions = ROOMS.map((r, i) => ({ ...r, run() { sound.pop(0.8 + i * 0.2); room = i; HALL.hello = r.hello; build(i); visit(); } }));

  /* buttons */
  const nav = $('nav'), order = Object.keys(SPOTS);
  let lastTap = -999; const twice = () => { const t = performance.now(), again = t - lastTap < 400; if (!again) lastTap = t; return again; }; // small hands often tap twice: the second tap is not a new wish
  function showActions(list) {
    const asking = !!list && !tale, all = tale ? [{ ...MINE, run: () => endStory() }] : list ?? now.actions; glowing = null;
    const had = nav.contains(document.activeElement) && document.activeElement.matches(':focus-visible') && document.activeElement.dataset.do;
    nav.replaceChildren(...all.map((a) => {
      const b = document.createElement('button'); b.dataset.do = a.id; b.className = asking || (now === HALL && a.id === ROOMS[room].id) ? 'pick' : '';
      b.innerHTML = `<i><svg viewBox="0 0 40 40" aria-hidden="true">${a.icon}</svg></i><span>${a.label}</span>`; b.act = a;
      if (now === HALL && !tale) b.ariaPressed = a.id === ROOMS[room].id;
      b.onclick = () => { if (twice()) return; unlock(); busy(); a.run(); }; return b;
    }));
    if (had) (nav.querySelector(`[data-do="${had}"]`) ?? nav.firstChild)?.focus(); // someone using the keyboard keeps their place
  }
  let glowing = null, tried = false, look4 = 0;
  function glow(dt) { // the button worth pressing next
    if ((look4 -= dt) > 0) return; look4 = 0.25;
    for (const b of nav.children) { const t = b.lastChild; if (b.act && t.textContent !== b.act.label) t.textContent = b.act.label; } // some buttons say what they will do next
    const id = now === HALL || tale ? null : now.next ? now.next() : tried ? null : now.actions[0]?.id;
    if (id !== glowing) { glowing = id; nav.querySelectorAll('button').forEach((b) => b.classList.toggle('glow', b.dataset.do === id)); }
  }

  /* story time: the voice tells it, the exhibit acts it out */
  let tale = null;
  function tell() {
    if (tale) return endStory();
    if (!now.story) return; hand.style.opacity = 0; lesson = null; now.up?.(); held = false;
    tale = { i: -1, t: 0, see: null }; document.body.classList.add('telling');
    $('#pages').replaceChildren(...now.story.map(() => document.createElement('i'))); showActions(null); turnPage();
  }
  function turnPage() {
    const b = now.story[++tale.i]; if (!b) return endStory(true);
    tale.t = 0; if (b.see !== undefined) tale.see = b.see; b.do?.(); interrupt(); utter(b.say, { rate: 0.86, pitch: 1.04 });
    [...$('#pages').children].forEach((d, i) => d.classList.toggle('on', i <= tale.i)); resize();
  }
  function endStory(whole = false) {
    if (!tale) return; tale = null; document.body.classList.remove('telling'); hush(); touched(); showActions(null); resize(); idle = 0; patience = 3; tried = false;
    if (whole) utter('Now it is your turn!');
  }
  $('#story').onclick = () => { unlock(); sound.pop(); tell(); };
  $('#why').onclick = () => { unlock(); if (tale) endStory(); busy(); utter(now.facts[now.turn++ % now.facts.length]); };

  /* name tags: on the things in an exhibit, and on every exhibit in the hall */
  const tags = $('#names'), pin = new THREE.Vector3(); let pinned = [];
  function hangTags() {
    pinned = now === HALL ? here().map((e) => [e.name, [e.view.at[0], 0.2, 1.35], e.root]) : (now.names ?? []).map(([t, at]) => [t, at, now.root]);
    // in the hall every name is also a button, for keyboards, switches and screen readers
    tags.ariaHidden = now !== HALL; tags.replaceChildren(...pinned.map(([t], i) => { const el = Object.assign(document.createElement(now === HALL ? 'button' : 'b'), { textContent: t }); if (now === HALL) { const { id } = here()[i]; el.dataset.game = id; el.onclick = () => { unlock(); sound.pop(); visit(id); }; } return el; }));
  }
  let solid = [], beat = 0; // where the caption and the buttons are, measured now and then: a tag never lies under them or runs off the screen
  function moveTags() {
    const hall = now === HALL; if (beat-- <= 0) { beat = 12; solid = hall ? [] : [...document.querySelectorAll('#caption, nav button')].map((o) => o.getBoundingClientRect()).filter((r) => r.width); for (const el of tags.children) el.half = [el.offsetWidth / 2, el.offsetHeight / 2]; }
    const shown = []; pinned.forEach(([, at, root], i) => {
      const p = typeof at === 'function' ? at() : pin.set(...at), el = tags.children[i]; if (!p) { el.style.opacity = 0; return; }
      pin.copy(p).add(root.position).project(camera); const x = ((pin.x + 1) / 2) * innerWidth, y = ((1 - pin.y) / 2) * innerHeight, [w, h] = el.half ??= [el.offsetWidth / 2, el.offsetHeight / 2];
      const hid = !hall && (x < w || x > innerWidth - w || y < h || y > innerHeight - h || solid.some((r) => x + w > r.left && x - w < r.right && y + h > r.top && y - h < r.bottom) || shown.some(([a, b, c, d]) => Math.abs(x - a) < w + c - 3 && Math.abs(y - b) < h + d - 3)); if (!hid) shown.push([x, y, w, h]);
      el.style.opacity = hid ? 0 : 1; el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    });
  }
  function visit(id, speak = true) {
    build(SPOTS[id]?.[1] ?? room);
    const e = exhibits.find((o) => o.id === id) ?? HALL, hall = e === HALL;
    const eyes = document.activeElement, keys = eyes !== canvas && eyes !== document.body && eyes.matches(':focus-visible') && !nav.contains(eyes) && eyes.id !== 'next', from = now.id;
    if (tale) endStory(); if (now !== e) now.leave?.();
    now = e; held = false; if (!hall) { room = e.room; HALL.hello = ROOMS[room].hello; } showActions(null);
    const c = tint.set(e.color); document.body.classList.toggle('dark', !!e.dark || 0.21 * c.r + 0.72 * c.g + 0.07 * c.b < 0.17); document.body.classList.toggle('hall', hall);
    $('h1').hidden = !hall; for (const s of ['#home', '#next', '#adults', '#helpers']) $(s).hidden = hall; $('#story').hidden = !e.story; tried = false; hangTags();
    history.replaceState(null, '', hall ? location.pathname : '#' + id);
    touched(); if (speak) { interrupt(); say(e.hello); }
    idle = 0; patience = 3.5; shown = 0; came = time; resize(); $('#lead').hidden = !hall; keyHand = null;
    canvas.tabIndex = hall ? -1 : 0; canvas.setAttribute('role', hall ? 'img' : 'application'); canvas.ariaLabel = hall ? 'A science museum with eight rooms of things to try' : `${e.name}. Arrow keys move the hand. Space taps. Hold Space and use the arrows to drag.`;
    if (keys) (hall ? tags.querySelector(`[data-game="${from}"]`) : nav.firstChild)?.focus();
  }
  $('#home').onclick = () => { if (twice()) return; unlock(); sound.pop(0.8); visit(); };
  $('#next').onclick = () => { if (twice()) return; unlock(); sound.pop(); visit(order[(order.indexOf(now.id) + 1) % order.length]); };
  $('#adults').onclick = () => {
    const c = $('#card'); $('#card-title').textContent = now.name; $('#card-home').textContent = now.home; $('#card-science').textContent = now.science ?? now.facts.join(' ');
    c.querySelector('ul').replaceChildren(...now.ask.map((q) => Object.assign(document.createElement('li'), { textContent: q })));
    c.showModal();
  };
  $('#close').onclick = () => $('#card').close();

  /* a hand that shows what to do when nobody has done anything for a while */
  const hand = $('#hand'), spot = new THREE.Vector3(), spot2 = new THREE.Vector3();
  let idle = 0, patience = 3.5, lesson = null, shown = 0, came = 0, keyHand = null;
  const quiet = () => document.hidden || now === HALL;
  const busy = () => { touched(); tried = true; idle = 0; patience = 9; lesson = null; hand.style.opacity = 0; };
  function teach(dt) {
    if (held || tale || $('#card').open) return;
    if (!lesson) {
      if ((idle += dt) < patience) return;
      const e = now === HALL ? here()[Math.floor(Math.random() * 6)] : now;
      const path = now === HALL ? [new THREE.Vector3(...e.view.at)] : e.show();
      if (++shown === 2 && !tried && !quiet()) again(); // still nothing: say what to do once more
      keyHand = null; lesson = { t: 0, path: path.map((v) => v.clone().add(e.root.position)) };
    }
    lesson.t += dt;
    const { t, path: [a, b] } = lesson, long = b ? 2.8 : 2.2, S = THREE.MathUtils.smoothstep;
    if (t > long) { lesson = null; idle = 0; patience = 6; hand.style.opacity = 0; return; }
    const press = b ? S(t, 0.4, 0.6) - S(t, 2.2, 2.4) : (S(t, 0.5, 0.65) - S(t, 0.75, 0.95)) + (S(t, 1.25, 1.4) - S(t, 1.5, 1.7));
    const at = b ? spot.lerpVectors(a, b, S(t, 0.7, 2.1)) : spot.copy(a);
    spot2.copy(at).project(camera);
    hand.style.opacity = S(t, 0, 0.3) - S(t, long - 0.3, long);
    hand.style.transform = `translate(${((spot2.x + 1) / 2) * innerWidth}px, ${((1 - spot2.y) / 2) * innerHeight}px) scale(${1.15 - 0.27 * press})`;
  }

  /* camera: whatever is being visited always fits between the buttons */
  const look = new THREE.Vector3(), eye = new THREE.Vector3(), lookNow = new THREE.Vector3(), eyeNow = new THREE.Vector3();
  const shift = new THREE.Vector2(), shiftNow = new THREE.Vector2();
  function resize() { sharpness();
    const w = innerWidth, h = innerHeight, hall = now === HALL, narrow = w <= 700 && h > 520;
    const tall = w / h < 0.8; HALL.view = tall ? TALL_VIEW : WIDE_VIEW;
    exhibits.forEach((e) => { const [x, z] = SPOTS[e.id].slice(tall ? 4 : 2); e.root.position.set(x, 0, z); e.rug.position.set(x, 0.004 + e.nth * 0.003, z + 0.3); });
    renderer.setSize(w, h, false); picture.size(); sun.shadow.needsUpdate = true;
    camera.aspect = w / h; camera.fov = w < h ? 46 : 36;
    const next = hall ? null : $('#next').getBoundingClientRect(), home = hall ? null : $('#home').getBoundingClientRect();
    const right = hall || narrow ? 0 : w - next.left + 6, top = hall ? 80 : narrow ? home.bottom + 70 : Math.min(home.bottom * 0.75, 90), bottom = h - nav.getBoundingClientRect().top + 14 + (narrow && !hall ? next.height + 8 : 0);
    shift.set((right - (hall || narrow ? 0 : $('#helpers').getBoundingClientRect().right * 0.6)) / 2, (bottom - top) / 2);
    const { at, w: vw, h: vh, pitch } = { ...now.view, ...tale?.see }, left = hall || narrow ? 0 : $('#helpers').getBoundingClientRect().right * 0.6, k = 2 * Math.tan((camera.fov * Math.PI) / 360) / h;
    const dist = Math.max(vw / (k * (w - right - left)), vh / (k * Math.max(120, h - top - bottom))) + (hall ? 2.2 : 0.9);
    const reach = hall ? 11 : Math.max(vw, vh) * 0.62 + 1.2, sc = sun.shadow.camera, mid = now.root?.position; // the shadows are drawn just for what is seen, so they are fine and soft
    sun.target.position.set(mid?.x ?? 0, hall ? 0 : at[1] * 0.6, mid?.z ?? 1.5); sun.position.set(-5, 12, 7.5).add(sun.target.position);
    if (sc.right !== reach) { Object.assign(sc, { left: -reach, right: reach, top: reach, bottom: -reach }); sc.updateProjectionMatrix(); sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.mapSize.setScalar(hall && !small ? 4096 : 2048); sun.shadow.normalBias = 0.0018 * reach; sun.shadow.radius = hall ? 3 : 5; }
    look.set(...at).add(now.root?.position ?? new THREE.Vector3());
    eye.set(0, Math.sin(pitch), Math.cos(pitch)).multiplyScalar(dist).add(look);
  }
  addEventListener('resize', resize);

  /* fingers */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const aim = (x, y) => { ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2); ray.setFromCamera(ndc, camera); return ray; };
  let held = false, down = null, finger = null;
  canvas.addEventListener('pointerdown', (e) => {
    unlock(); busy();
    if (tale) { nav.firstChild.classList.remove('nudge'); void nav.offsetWidth; nav.firstChild.classList.add('nudge'); return; } // a story is on: show how to stop it
    if (time - came < 0.35) return; // the second half of a double tap that opened this
    if (finger !== null) return; // one finger plays; a resting palm is ignored
    finger = e.pointerId; canvas.setPointerCapture(finger); down = [e.clientX, e.clientY]; held = true; now.down?.(aim(...down));
  });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerId === finger && held) now.move?.(aim(e.clientX, e.clientY)); });
  // in the hall: the exhibit actually seen under the finger, or its rug, or failing that the space around it
  const seen = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return o.material.visible; };
  function pointedAt() {
    const all = here(), h = ray.intersectObjects(all.flatMap((o) => [o.root, o.rug])).find((k) => seen(k.object)) ?? ray.intersectObjects(all.map((o) => o.door))[0];
    return h && all.find((o) => { for (let p = h.object; p; p = p.parent) if (p === o.root || p === o.rug) return true; return false; });
  }
  const release = (e) => {
    if (e.pointerId !== finger) return;
    finger = null; if (!held) return;
    held = false; busy(); now.up?.();
    // small children often slide while tapping, so a slide counts as a tap wherever dragging means nothing
    if (e.type === 'pointercancel' || (now.move && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 24)) return;
    aim(...down);
    if (now === HALL) { const e = pointedAt(); if (e) { sound.pop(); visit(e.id); } }
    else now.tap?.(ray);
  };
  // the keyboard has a hand too: arrows move it, Space or Enter taps, and Space held down while moving drags
  const showHand = (press) => { hand.style.opacity = 1; hand.style.transform = `translate(${keyHand[0]}px, ${keyHand[1]}px) scale(${press ? 0.9 : 1.15})`; };
  canvas.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], press = e.key === ' ' || e.key === 'Enter'; if (now === HALL || !(step || press)) return;
    e.preventDefault(); if (tale || (press && e.repeat)) return; const wasHeld = held; busy();
    if (!keyHand) { spot2.copy(now.show()[0]).add(now.root.position).project(camera); keyHand = [((spot2.x + 1) / 2) * innerWidth, ((1 - spot2.y) / 2) * innerHeight]; }
    else if (step) { const far = e.shiftKey ? 6 : 22; keyHand = [Math.max(4, Math.min(innerWidth - 4, keyHand[0] + step[0] * far)), Math.max(4, Math.min(innerHeight - 4, keyHand[1] + step[1] * far))]; }
    if (press) { unlock(); finger = 'keys'; down = [...keyHand]; held = true; now.down?.(aim(...down)); } else if (wasHeld) now.move?.(aim(...keyHand));
    showHand(held);
  });
  const letGo = (e) => { if (finger !== 'keys' || (e.key && e.key !== ' ' && e.key !== 'Enter')) return; release({ type: e.key ? 'pointerup' : 'pointercancel', pointerId: 'keys', clientX: keyHand?.[0] ?? 0, clientY: keyHand?.[1] ?? 0 }); if (keyHand) showHand(false); };
  canvas.addEventListener('keyup', letGo); canvas.addEventListener('blur', letGo);
  addEventListener('keydown', (e) => { if (e.key !== 'Escape' || $('#card').open) return; if (tale) endStory(); else if (now !== HALL) { sound.pop(0.8); const back = now.id; visit(); tags.querySelector(`[data-game="${back}"]`)?.focus(); } });
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);

  /* loop */
  let time = 0, dim = 0, rest = 0, preparing = false, frames = 0, spent = 0, cuts = 0, crawl = 0;
  function watchSpeed(dt) { // if the picture is choppy, trade a little sharpness for smoothness
    if (preparing) { preparing = false; return; } // that pause was ours, not a slow machine
    if (document.hidden || dt > 0.9 || time < 1 || cuts > 4) return;
    crawl = dt > 1 / 15 ? crawl + 1 : 0; if (dt < 0.25) { frames++; spent += dt; } if (frames < 50 && crawl < 7) return; // a real crawl is put right at once
    if (crawl >= 7 || (cuts < 3 && spent / frames > 1 / 29)) { cuts++; if (picture.rich) picture.simple(); else sharp *= 0.8; resize(); }
    frames = spent = crawl = 0;
  }
  function step(dt) {
    time += dt; listen(dt);
    const ease = calm ? 1 : 1 - Math.exp((tale ? -1.9 : -3.4) * dt), soft = 1 - Math.exp(-3.5 * dt);
    lookNow.lerp(look, ease); eyeNow.lerp(eye, ease); shiftNow.lerp(shift, ease);
    camera.position.copy(eyeNow); camera.lookAt(lookNow);
    camera.setViewOffset(innerWidth, innerHeight, shiftNow.x, shiftNow.y, innerWidth, innerHeight);
    camera.updateMatrixWorld(); moveTags(); glow(dt);
    if (tale && (tale.t += dt) > (now.story[tale.i].hold ?? 1) && finished()) { if ((tale.gap = (tale.gap ?? 0) + dt) > 0.5) { tale.gap = 0; turnPage(); } }
    dim += ((now.dark ? 1 : 0) - dim) * soft;
    paint.lerp(tint.set(now.color), soft); wall.color.lerpColors(paint, dusk, dim); wall.glow.value = now === HALL ? 0.25 : 1 - 0.75 * dim;
    hemi.intensity = 0.75 - 0.6 * dim; sun.intensity = 2.5 - 2.4 * dim; rim.intensity = 0.9 - 0.8 * dim; scene.environmentIntensity = 0.62 - 0.54 * dim;
    let moving = now !== HALL;
    for (const e of exhibits) {
      // while one is being visited the others are put away
      const goal = now === e || (now === HALL && e.room === room) ? 1 : 0;
      if (Math.abs(goal - e.size) > 0.002) moving = true;
      e.size += (goal - e.size) * (1 - Math.exp(-9 * dt)); e.root.scale.setScalar(Math.max(0.001, e.size)); e.root.visible = e.size > 0.02;
      e.rug.material.opacity += ((now === HALL && e.room === room ? 1 : 0) - e.rug.material.opacity) * soft; e.rug.visible = e.rug.material.opacity > 0.01;
      if (e.root.visible) e.update(dt, time, e === now, dim);
    }
    drops.forEach((d, i) => { if (d.life > 0) { d.life -= dt; d.v.y -= 7 * dt; d.p.addScaledVector(d.v, dt); } const s = Math.max(0, Math.min(1, d.life * 3)); bits.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(d.p)); });
    bits.instanceMatrix.needsUpdate = true;
    rest = moving || quietFor() < 1.2 ? 0 : rest + dt; if (rest > 0.35) { rest = 0; preparing = true; prepare(); }
    sun.shadow.autoUpdate = moving; // the hall stands still, so its shadows are drawn once and kept
    teach(dt);
    picture.render();
  }
  visit(first, false); if (now !== HALL) show(now.hello); open = true;
  lookNow.copy(look); eyeNow.copy(eye); shiftNow.copy(shift); dim = now.dark ? 1 : 0; paint.set(now.color);
  const clock = new THREE.Timer();
  renderer.setAnimationLoop(() => { clock.update(); watchSpeed(clock.getDelta()); step(Math.min(clock.getDelta(), 0.05)); });
  if (import.meta.env.DEV) window.__museum = { step, exhibits, visit, camera, renderer, scene, picture, resize, get now() { return now; }, stop: () => renderer.setAnimationLoop(null) };
  $('#loading').classList.add('gone');
}
