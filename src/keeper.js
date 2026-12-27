import * as THREE from 'three';

// Being the zoo keeper: choosing the right food, washing off mud, taking pictures, noticing what an animal
// wants, and the zoo book that remembers it all (only on this device). Nothing is ever lost or timed.

// What each animal eats, what else might be offered, and the keeper's talk while it eats.
// The wrong choices are things that animal really never eats.
const CARE = {
  zebra: { many: 'Zebras', food: 'grass', not: ['meat', 'shrimps'], talk: 'Look! The zebra bites the grass with its front teeth, and chews with its back teeth.', toy: 'a scratching post', fun: 'Look! The zebra has an itch, and the bristly post feels so good. Scratch, scratch!' },
  giraffe: { many: 'Giraffes', food: 'leaves', not: ['meat', 'shrimps'], talk: 'Look! The giraffe pulls off the leaves with its long, dark tongue.', toy: 'a leaf ball', fun: 'Look! The giraffe bumps the leaf ball with its nose, and licks it with its long tongue.' },
  lion: { many: 'Lions', food: 'meat', not: ['hay', 'pumpkin', 'watermelon', 'leaves'], talk: 'Look! The lion holds its food with its big paws.', toy: 'a cardboard box', fun: 'Shh! The lion creeps up low, and then it pounces on the box!' },
  elephant: { many: 'Elephants', food: 'watermelon', not: ['meat', 'shrimps'], talk: 'Look! The elephant picks up its food with its trunk, and puts it in its mouth.', toy: 'a big ball', fun: 'Look! The elephant kicks the ball with its big foot, and runs after it.' },
  hippo: { many: 'Hippos', food: 'pumpkin', not: ['meat', 'shrimps'], talk: 'Look how wide the hippo opens its mouth! Crunch!', toy: 'a floating barrel', fun: 'Look! The hippo pushes the barrel with its nose, and holds it in its big mouth.' },
  rhino: { many: 'Rhinos', food: 'hay', not: ['meat', 'shrimps'], talk: 'Look! The rhino has wide lips, like a lawn mower.', toy: 'a tractor tyre', fun: 'Look! The rhino pushes the heavy tyre with its strong horn.' },
  gazelle: { many: 'Gazelles', food: 'berries', not: ['meat', 'shrimps'], talk: 'Look! The gazelle keeps looking up, to stay safe.', toy: 'a log to jump', fun: 'Look! The gazelle springs right over the log, with all four feet in the air!' },
  flamingo: { many: 'Flamingos', food: 'shrimps', not: ['hay', 'pumpkin', 'watermelon', 'meat'], talk: 'Look! The flamingo eats with its head upside down.', toy: 'a mirror', fun: 'Look! The flamingo sees itself in the mirror, and starts to dance!' },
  ostrich: { many: 'Ostriches', food: 'seeds', not: ['meat', 'shrimps'], talk: 'Watch its long neck! You can see the food slide down.', toy: 'shiny discs', fun: 'Look! Ostriches love shiny things. Peck, peck, and the discs spin!' },
  warthog: { many: 'Warthogs', food: 'carrots', not: ['shrimps', 'fish'], talk: 'Look! The warthog kneels down, and digs up the carrots with its nose.', toy: 'a mud bath', fun: 'Squelch! The warthog rolls in the cool mud. What a happy, muddy warthog!' },
  meerkat: { many: 'Meerkats', food: 'beetles', not: ['hay', 'pumpkin', 'grass', 'leaves'], talk: 'Dig, dig, dig! The meerkat finds a beetle, and stands up to eat it.', toy: 'a tunnel', fun: 'Where did the meerkats go? Down one hole, and up the other! Peekaboo!' },
  crocodile: { many: 'Crocodiles', food: 'fish', not: ['hay', 'grass', 'leaves', 'berries'], talk: 'Snap! The crocodile cannot chew, so it lifts its head and swallows the fish whole.', toy: 'a ring of pink flowers', fun: 'Look! The crocodile gives the pink flowers a ride on its nose.' },
  orca: { many: 'Orcas', food: 'fish', not: ['hay', 'pumpkin', 'carrots', 'leaves'], talk: 'Watch! The orca slaps the fish with its big tail. Then it eats them up!', toy: 'some long kelp', fun: 'Look! The orca and her baby rub the kelp between them. It is like a nice back scratch!' },
  beluga: { many: 'White whales', food: 'squid', not: ['hay', 'pumpkin', 'grass', 'berries'], talk: 'Whoosh! The white whale blows on the sand, and sucks up the squid like a vacuum cleaner.', toy: 'bubble rings', fun: 'Look! The white whale blows a big bubble ring, and swims after it!' },
  dolphin: { many: 'Dolphins', food: 'fish', not: ['hay', 'watermelon', 'grass', 'carrots'], talk: 'Quick! The dolphin chases the fish, and swallows it whole.', toy: 'a beach ball', fun: 'Up it goes! The dolphin bumps the ball with its nose, and jumps out of the water!' },
  reefshark: { many: 'Reef sharks', food: 'fish', not: ['hay', 'pumpkin', 'leaves', 'berries'], talk: 'The shark swims round and round. And then, snap!', toy: 'a bubble shower', fun: 'Look! The shark swims right through the bubbles.' },
  hammerhead: { many: 'Hammerheads', food: 'crabs', not: ['hay', 'watermelon', 'carrots', 'grass'], talk: 'Look! The hammerhead sweeps its wide head over the sand. It can feel the crab hiding there!', toy: 'a cleaning station', fun: 'Look! Little yellow fish nibble the shark clean. The shark swims very slowly, so they can keep up.' },
  turtle: { many: 'Sea turtles', food: 'seagrass', not: ['meat', 'pumpkin', 'berries', 'hay'], talk: 'Munch, munch! The sea turtle tugs the seagrass with its beak.', toy: 'a shell cleaning', fun: 'Look! The turtle stretches out its flippers and keeps very still. The little fish are cleaning its shell!' },
  octopus: { many: 'Octopuses', food: 'crabs', not: ['hay', 'carrots', 'leaves', 'watermelon'], talk: 'Shh! The octopus creeps up. Then it drops on the crab like an umbrella!', toy: 'a bottle', fun: 'Squirt! The octopus blows the bottle away with water, and it comes back again!' },
  manta: { many: 'Manta rays', food: 'plankton', not: ['meat', 'grass', 'pumpkin', 'berries'], talk: 'Whee! The manta ray turns head over heels, and scoops up the tiny plankton.', toy: 'a big jump', fun: 'Watch! The manta ray jumps out of the water, and lands with a big slap!' },
  sealion: { many: 'Sea lions', food: 'fish', not: ['hay', 'watermelon', 'grass', 'leaves'], talk: 'Here comes a fish! The sea lion zooms up to catch it.', toy: 'a starfish', fun: 'Look! The sea lion throws the starfish, and chases it. What a funny game!' },
};
const FOODS = { seagrass: 'turtle', plankton: 'manta', squid: 'beluga', crabs: 'hammerhead', grass: 'zebra', leaves: 'giraffe', meat: 'lion', watermelon: 'elephant', pumpkin: 'hippo', hay: 'rhino', berries: 'gazelle', shrimps: 'flamingo', seeds: 'ostrich', carrots: 'warthog', beetles: 'meerkat', fish: 'crocodile' };
const SILLY = {
  boot: '<path d="M13 5h12v15c5 2 11 3 12 8v5H13z" fill="#e0463c"/><path d="M11 32h27v4H11z" fill="#7d2320"/><path d="M13 10h12" stroke="#fff" stroke-width="3"/>',
  ball: '<circle cx="20" cy="20" r="15" fill="#fff"/><path d="M20 5a15 15 0 0 1 13 8L20 20zM33 27a15 15 0 0 1-13 8V20zM7 27a15 15 0 0 1 0-14l13 7z" fill="#3f8fd0"/><circle cx="20" cy="20" r="3" fill="#e0463c"/>',
};
const svg = (inside, box = 40) => `<svg viewBox="0 0 ${box} ${box}">${inside}</svg>`;
const BATH = svg('<path d="M20 4c6 8 10 13 10 19a10 10 0 0 1-20 0c0-6 4-11 10-19z" fill="#4aa8e0"/><path d="M15 23a5 5 0 0 0 4 6" stroke="#fff"/><circle cx="32" cy="10" r="4" fill="#cfeeff"/><circle cx="7" cy="13" r="3" fill="#cfeeff"/>');
const CAMERA = svg('<path d="M5 13h7l3-5h10l3 5h7v20H5z" fill="#4a5568"/><circle cx="20" cy="22" r="7" fill="#fff"/><circle cx="20" cy="22" r="4.500" fill="#2f9be0"/><circle cx="31" cy="17" r="1.500" fill="#ffc02e"/>');
const TOY = svg('<circle cx="20" cy="20" r="15" fill="#f2b51d"/><path d="M20 5c-9 8-9 22 0 30M20 5c9 8 9 22 0 30" stroke="#fff" stroke-width="2.500"/><path d="M20 5c9 8 9 22 0 30a15 15 0 0 0 0-30z" fill="#e8503a"/><path d="M20 5c-9 8-9 22 0 30a15 15 0 0 1 0-30z" fill="#3f8fd0"/>');
const STAR = '<svg class="star" viewBox="0 0 40 40"><path d="M20 3l5 11 12 1.500-9 8 2.500 12L20 29.500 9.500 35.500l2.500-12-9-8L15 14z" fill="#ffc02e" stroke="#a86a00"/></svg>';
const KEY = 'charlies-zoo-book';

export function createKeeper({ animals, grownups, chosen, group, visit, camera, canvas, controls, scene, renderer, sound, say, hint, wake, isNight }) {
  const $ = (s) => document.querySelector(s), pick = (list) => list[Math.floor(Math.random() * list.length)];
  const one = () => (chosen().length === 1 ? chosen()[0] : null), name = (a) => a.info.name.toLowerCase();
  const foodIcon = (f) => SILLY[f] ? svg(SILLY[f]) : svg($(`.treat.for-${FOODS[f]}`).innerHTML);

  /* ---------- the zoo book ---------- */
  let book = {};
  try {
    const kept = JSON.parse(localStorage.getItem(KEY));
    for (const [id, e] of Object.entries(kept ?? {})) if (e && typeof e === 'object' && !Array.isArray(e)) book[id] = e; // skip anything damaged
  } catch { /* a private window: the book lasts until the page closes */ }
  const entry = (id) => (book[id] ??= {});
  for (const e of Object.values(book)) if (e.fed && e.washed && e.photo) e.star = 1; // stars from before there were toys
  const full = (id) => !!entry(id).star || ['fed', 'played', 'washed', 'photo'].every((k) => entry(id)[k]);
  function record(id, what, value = 1) {
    const before = full(id), fresh = !entry(id)[what];
    entry(id)[what] = value;
    try { localStorage.setItem(KEY, JSON.stringify(book)); } catch { /* no room: keep it for now */ }
    if (fresh) { $('#book').classList.remove('new'); void $('#book').offsetWidth; $('#book').classList.add('new'); }
    if (!before && full(id)) setTimeout(() => { sound.sparkle(); say(`Hooray! You took such good care of the ${animals[id].name.toLowerCase()}. Here is a gold star!`); }, 3200);
  }
  function openBook() {
    const card = (id) => {
      const e = entry(id), badge = (on, icon) => `<i class="${on ? 'on' : ''}">${icon}</i>`;
      return `<button data-visit="${id}" class="${full(id) ? 'done' : ''}" aria-label="${animals[id].name}${full(id) ? ', gold star' : ''}">${full(id) ? STAR : ''}<span class="pic">${e.photo ? `<img alt="" src="${e.photo}">` : `<svg viewBox="0 0 48 48"><use href="#face-${id}"/></svg>`}</span><b>${animals[id].name}</b><span class="badges">${badge(e.fed, foodIcon(CARE[id].food))}${badge(e.played, TOY)}${badge(e.washed, BATH)}${badge(e.photo, CAMERA)}</span></button>`;
    };
    $('#pages').innerHTML = [['On land', (a) => a.lives !== 'aquarium'], ['In water', (a) => a.lives === 'aquarium']].map(([title, fits]) => `<h3>${title}</h3>` + Object.keys(animals).filter((id) => fits(animals[id])).map(card).join('')).join('') + (book.everyone?.photo ? `<img class="group" alt="Everyone together" src="${book.everyone.photo}">` : '');
    $('#album').showModal();
    say('This is your zoo book!');
  }
  $('#book').onclick = openBook;
  $('#album').onclick = (e) => {
    const to = e.target.closest('[data-visit]')?.dataset.visit;
    if (to || e.target.id === 'album' || e.target.closest('#shut')) $('#album').close();
    if (to) visit(to);
  };

  /* ---------- feeding: which food is right? ---------- */
  const tray = $('#tray');
  let talking = 0;
  function feed() {
    const a = one();
    wake(); endBath(); dropPhoto();
    if (!a) { chosen().forEach((b) => [b, b.child].forEach((c) => c.feed())); say('Dinner time, everyone!'); return; }
    if (!tray.hidden) return closeTray();
    const { food, not, many } = CARE[a.id], options = [food, pick(not), pick(Object.keys(SILLY))].sort(() => Math.random() - 0.5);
    tray.querySelector('h2').textContent = `What does the ${name(a)} eat?`;
    tray.querySelector('div').innerHTML = options.map((f) => `<button data-food="${f}">${foodIcon(f)}<span>${f}</span></button>`).join('');
    tray.hidden = false;
    if (document.activeElement?.matches('nav :focus-visible')) tray.querySelector('button').focus(); // someone using the keyboard
    say(`What does the ${name(a)} eat?`);
    tray.onclick = ({ target }) => {
      const button = target.closest('[data-food]'), f = button?.dataset.food;
      if (!f) return;
      if (f !== food) {
        a.refuse(); button.classList.add('no'); button.disabled = true; sound.nope();
        say(SILLY[f] ? `Silly! A ${f} is not food!` : `No, thank you! ${many} do not eat ${f}.`);
        return;
      }
      closeTray(); a.feed(); a.child.feed(); record(a.id, 'fed');
      say(`Yum! ${many} love ${f}.`);
      clearTimeout(talking); talking = setTimeout(() => one() === a && a.state.mode === 'treat' && say(CARE[a.id].talk), 4200);
    };
  }
  const closeTray = () => { if (tray.contains(document.activeElement)) $('[data-do=feed]').focus(); tray.hidden = true; };

  /* ---------- playtime ---------- */
  function play(who = one()) {
    wake(); closeTray(); endBath(); dropPhoto();
    if (!who) { chosen().forEach((b) => [b, b.child].forEach((c) => c.fun())); say('Playtime, everyone!'); return; }
    who.fun(); who.child.fun(); record(who.id, 'played');
    say(`The ${name(who)} has ${CARE[who.id].toy}. Let’s play!`);
    clearTimeout(talking); talking = setTimeout(() => one() === who && who.state.eat?.toy && say(CARE[who.id].fun), 5200);
  }

  /* ---------- bath time: rub the mud away ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), sponge = $('#sponge');
  const p3 = new THREE.Vector3();
  const bubbleMap = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(24, 22, 2, 32, 32, 30);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#e8f7ffcc'); g.addColorStop(0.85, '#bfe6ff88'); g.addColorStop(1, '#ffffff00');
    x.fillStyle = g; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const suds = Array.from({ length: 48 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleMap, transparent: true, depthWrite: false, depthTest: false })); s.visible = false; scene.add(s); return s; });
  let bathing = null, muddy = [], nextSud = 0, last = null, scrub = 0;
  const soap = (p, size) => { const s = suds[nextSud++ % suds.length]; s.visible = true; s.position.copy(p).add(new THREE.Vector3().randomDirection().multiplyScalar(size * 1.5)); s.userData = { t: 0, size: size * (0.5 + Math.random()), v: 0.15 + Math.random() * 0.35 }; };
  function bath() {
    wake(); closeTray(); dropPhoto();
    if (bathing) return finishBath(true); // pressing again rinses everything off
    if (!one()) { const a = pick(grownups.filter((g) => !entry(g.id).washed).concat(grownups).slice(0, 3)); if (!a) return; visit(a.id, true); }
    bathing = one(); muddy = [bathing, bathing.child];
    controls.enabled = false; // rubbing must not turn the view
    muddy.forEach((a) => { a.mud = 0.62; a.still(true); });
    document.body.classList.add('bathing'); $('[data-do=bath]').ariaPressed = true;
    hint(`Rub the ${name(bathing)} clean!`); say(bathing.home.tank ? `Oh no, green algae is growing on the ${name(bathing)}! Rub, rub, rub it off!` : `Oh no, the ${name(bathing)} is all muddy! Rub, rub, rub to wash it!`);
  }
  function endBath() {
    if (!bathing) return;
    [bathing, bathing.child].forEach((a) => { a.mud = 0; a.still(false); });
    bathing = null; muddy = []; last = null; controls.enabled = true; sponge.hidden = true;
    document.body.classList.remove('bathing'); $('[data-do=bath]').ariaPressed = false; hint('');
  }
  function finishBath() {
    const a = bathing;
    endBath(); record(a.id, 'washed'); sound.splash(); sound.sparkle();
    for (let i = 0; i < 24; i++) soap(a.headPosition().lerp(a.root.position, Math.random() * 0.8), 0.14 * Math.sqrt(a.radius));
    a.child.hop(); a.glance(3); say('All clean! Good job!');
  }
  const touching = (e) => {
    ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(muddy.map((a) => a.hit))[0];
    return h && { a: muddy.find((m) => m.hit === h.object), point: h.point };
  };
  addEventListener('pointerdown', (e) => {
    if (!bathing || e.target !== canvas) return;
    last = [e.clientX, e.clientY]; move(e);
  }, true);
  const move = (e) => {
    if (!bathing) return;
    sponge.hidden = e.target !== canvas || (e.pointerType === 'touch' && !last);
    sponge.style.translate = `${e.clientX - 38}px ${e.clientY - 30}px`;
    if (!last) return;
    const d = Math.hypot(e.clientX - last[0], e.clientY - last[1]), at = touching(e);
    last = [e.clientX, e.clientY];
    if (!at) return;
    at.a.mud = Math.max(0, at.a.mud - Math.min(d, 120) / (at.a.parent ? 500 : 1050));
    if ((scrub += d) > 34) { scrub = 0; soap(at.point, 0.11 * Math.sqrt(at.a.radius)); sound.scrub(); }
    if (at.a.mud < 0.08 && muddy.length) {
      at.a.mud = 0; muddy = muddy.filter((m) => m !== at.a);
      if (!muddy.length) return finishBath();
      sound.sparkle();
      const text = at.a.parent ? `Now the big ${name(bathing)}!` : 'Now the baby!';
      hint(text); say(text);
    }
  };
  addEventListener('pointermove', move);
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { last = null; if (e.pointerType === 'touch') sponge.hidden = true; });

  /* ---------- pictures ---------- */
  let snapping = false, pose = null, shutter = 0;
  // Choosing something else before the click: no picture after all.
  function dropPhoto() {
    if (!shutter) return;
    clearTimeout(shutter); shutter = 0; snapping = false; controls.enabled = true;
    if (pose) { [pose, pose.child].forEach((b) => b.still(false)); pose = null; }
  }
  // Walk round until the animal's face is in the picture.
  function walkRound(dt) {
    const o = p3.copy(camera.position).sub(controls.target), flat = Math.hypot(o.x, o.z), now = Math.atan2(-o.z, o.x), h = pose.state.heading;
    const off = (g) => Math.atan2(Math.sin(g - now), Math.cos(g - now)), a = off(h + 0.75), b = off(h - 0.75), near = Math.abs(a) < Math.abs(b) ? a : b;
    const turn = Math.abs(off(h)) < 0.75 ? 0 : near * (1 - Math.exp(-4 * dt)), to = now + turn;
    camera.position.x = controls.target.x + Math.cos(to) * flat; camera.position.z = controls.target.z - Math.sin(to) * flat;
  }
  // the part of the screen an animal fills
  function frame(a, box = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity }) {
    const { width: X, height: Y, depth: Z } = a.hit.geometry.parameters;
    a.hit.updateWorldMatrix(true, false);
    for (let i = 0; i < 8; i++) {
      p3.set(((i & 1) - 0.5) * X, (((i >> 1) & 1) - 0.5) * Y, (((i >> 2) & 1) - 0.5) * Z).applyMatrix4(a.hit.matrixWorld).project(camera);
      const x = ((p3.x + 1) / 2) * canvas.width, y = ((1 - p3.y) / 2) * canvas.height;
      box.l = Math.min(box.l, x); box.r = Math.max(box.r, x); box.t = Math.min(box.t, y); box.b = Math.max(box.b, y);
    }
    return box;
  }
  function photo() {
    if (snapping || !chosen().length) return;
    snapping = true; wake(); closeTray(); endBath();
    const who = one();
    if (who) { [who, who.child].forEach((b) => b.still(true)); pose = who; controls.enabled = false; }
    chosen().forEach((a) => [a, a.child].forEach((b) => b.glance(3)));
    say('Say cheese!');
    shutter = setTimeout(() => {
      shutter = 0;
      const inFront = who ? grownups.flatMap((g) => (g === who ? [] : [g, g.child])).filter((g) => g.root.visible && g.root.position.distanceTo(camera.position) < who.root.position.distanceTo(camera.position) - 0.5) : [];
      inFront.forEach((g) => (g.root.visible = false)); // nobody steps in front of the picture
      renderer.render(scene, camera); // the picture can only be read right after drawing
      const W = 480, H = 360, w = canvas.width, h = canvas.height, c = document.createElement('canvas');
      c.width = W; c.height = H;
      let box = who && frame(who);
      if (who) { const both = frame(who.child, { ...box }); if (both.r - both.l < (box.r - box.l) * 1.9) box = both; } // the baby too, if it is near
      else box = { l: 0, r: w - ($('#picker').offsetWidth < innerWidth / 2 ? ($('#picker').offsetWidth / innerWidth) * w : 0), t: 0, b: h };
      const ch = Math.min(h, (w * H) / W, Math.max(((box.r - box.l) * H) / W, box.b - box.t) * (who ? 1.12 : 0.9)), cw = (ch * W) / H;
      const x = Math.min(w - cw, Math.max(0, (box.l + box.r - cw) / 2)), y = Math.min(h - ch, Math.max(0, (box.t + box.b - ch) / 2));
      c.getContext('2d').drawImage(canvas, x, y, cw, ch, 0, 0, W, H);
      const src = c.toDataURL('image/jpeg', 0.82);
      inFront.forEach((g) => (g.root.visible = true));
      if (who) { [who, who.child].forEach((b) => b.still(false)); pose = null; controls.enabled = true; }
      sound.shutter(); record(who?.id ?? 'everyone', 'photo', src);
      const print = $('#print');
      print.innerHTML = `<img alt="" src="${src}"><b>${who ? who.info.name : group()}</b>`;
      print.hidden = false; print.classList.remove('go'); void print.offsetWidth; print.classList.add('go');
      say(who ? `What a lovely picture of the ${name(who)}! It is in your zoo book.` : 'What a lovely picture of everyone!');
      setTimeout(() => { print.hidden = true; snapping = false; }, 3000);
    }, who ? 1900 : 1100);
  }

  /* ---------- wishes: now and then an animal shows what it would like ---------- */
  const wish = $('#wish'), WISHES = { feed, play: () => play(), bath, photo };
  let from = null, want = '', wait = 14, left = 0;
  const quiet = () => { wish.hidden = true; from = null; wait = 18 + Math.random() * 14; };
  wish.onclick = () => { const a = from, w = want; quiet(); if (!a) return; if (one() !== a) visit(a.id, true); WISHES[w](); };
  function wishes(dt) {
    if (from) {
      left -= dt;
      p3.copy(from.headPosition()).project(camera);
      const x = ((p3.x + 1) / 2) * innerWidth, y = ((1 - p3.y) / 2) * innerHeight, seen = Math.abs(p3.x) < 0.94 && Math.abs(p3.y) < 0.98 && from.root.visible;
      wish.style.visibility = seen ? '' : 'hidden';
      const p = $('#picker').getBoundingClientRect(), above = p.width > p.height; // keep clear of the animals' buttons
      wish.style.translate = `${Math.min((above ? innerWidth : p.left) - 84, Math.max(8, x - 38))}px ${Math.max(above ? p.bottom + 10 : 8, y - 100)}px`;
      if (left < 0 || busy() || isNight() || !chosen().includes(from) || from.state.mode === 'run') quiet();
      return;
    }
    if (busy() || isNight() || !$('#fact').hidden || (wait -= dt) > 0) return;
    const ready = chosen().filter((a) => a.root.visible && ['idle', 'graze', 'walk'].includes(a.state.mode));
    const a = pick(ready.filter((b) => !full(b.id)).concat(ready.filter((b) => full(b.id)).slice(0, 1)));
    if (!a) return void (wait = 4);
    const e = entry(a.id), missing = [['feed', e.fed], ['play', e.played], ['bath', e.washed], ['photo', e.photo]].filter(([, d]) => !d).map(([w]) => w);
    from = a; want = missing[0] ?? pick(['feed', 'play', 'bath', 'photo']); left = 14; // the first thing it has not had yet
    wish.innerHTML = want === 'feed' ? foodIcon(CARE[a.id].food) : want === 'bath' ? BATH : want === 'play' ? TOY : CAMERA;
    wish.ariaLabel = `The ${name(a)} would like ${{ feed: 'something to eat', play: 'to play', bath: 'a bath', photo: 'its picture taken' }[want]}`;
    wish.hidden = false; sound.pop();
  }
  const busy = () => !!bathing || snapping || !tray.hidden || $('#album').open;

  return {
    feed, play, bath, photo, bathing: () => !!bathing,
    // Anything else the child does puts these away.
    away() { closeTray(); endBath(); dropPhoto(); if (from) quiet(); clearTimeout(talking); },
    update(dt) {
      if (pose) walkRound(dt);
      wishes(dt);
      for (const s of suds) if (s.visible) {
        const d = s.userData; d.t += dt; s.position.y += d.v * dt;
        s.scale.setScalar(d.size * Math.min(1, d.t * 8)); s.material.opacity = Math.min(1, (1.6 - d.t) * 1.5);
        if (d.t > 1.6) s.visible = false;
      }
    },
  };
}
