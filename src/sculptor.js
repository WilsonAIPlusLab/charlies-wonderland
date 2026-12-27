import { animals } from './animals/index.js';
import { learnShape } from './animals/quadruped.js';
import { unpack } from './pack.js';
import { shapesOf } from './shapes.js';

// Sculpting an animal takes seconds, so the finished zoo comes with ready-made ones (tools/ready-animals.js), one
// small file each. Should a file be missing or out of date, background workers sculpt that animal, while the meadow is
// already on screen. If workers are not available either, the page does it itself.

// The worker's side: receives an animal's id, sends back its shapes.
export function serve() {
  self.onmessage = ({ data: id }) => {
    const shapes = shapesOf(animals[id]);
    self.postMessage({ id, shapes }, shapes.flatMap(([, s]) => [s.index.buffer, s.far.buffer, ...Object.values(s.attributes).map(([a]) => a.buffer)]));
  };
  self.postMessage({ hello: true });
}

function startWorker() {
  if (import.meta.env.DEV) return new Worker('/src/sculptor.worker.js', { type: 'module' });
  // The finished page is one file, so the worker runs a copy of the page's own script.
  const code = [...document.querySelectorAll('script[type=module]')].map((s) => s.textContent).find((s) => s.length > 1e5);
  if (!code) throw new Error('no script to copy');
  return new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), { type: 'module' });
}

// Which edition of the ready-made animals belongs to this page; empty while developing.
const READY = typeof __ANIMALS__ === 'undefined' ? '' : __ANIMALS__;

// Fetches a ready-made animal. A script tag also works when the page was opened with a double-click.
const post = new Map(), early = new Map();
const readyMade = (id) => early.get(id) ?? new Promise((resolve, reject) => {
  window.zooAnimal ??= (name, key, text) => post.set(name, { key, text });
  const s = document.createElement('script'); s.src = `animals/${id}.js?${READY}`; s.async = true;
  s.onerror = reject;
  s.onload = async () => {
    s.remove();
    try {
      const { key, text } = post.get(id); post.delete(id);
      if (key !== READY) throw new Error('out of date');
      const letters = atob(text), packed = new Uint8Array(letters.length);
      for (let i = 0; i < packed.length; i++) packed[i] = letters.charCodeAt(i);
      const open = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      resolve(unpack(new Uint8Array(await new Response(open).arrayBuffer())));
    } catch (e) { reject(e); }
  };
  document.head.append(s);
});

// Sends for the first animals at once, before the meadow is even built.
export function sendFor(ids) {
  if (READY) for (const id of ids) { const p = readyMade(id); p.catch(() => {}); early.set(id, p); }
}

// Brings everyone in `ids`, calling ready(id) as each one is done. first(id) moves an animal to the front of the queue.
export function sculptAll(ids, ready) {
  const queue = [...ids], waiting = new Set(ids), missing = [];
  const learn = (id, shapes) => { shapes.forEach(([name, s]) => learnShape(name, s)); waiting.delete(id); return ready(id); };
  const fetchers = !READY ? [sculptHere(queue, waiting, learn)] : [1, 2, 3, 4, 5, 6].map(async () => {
    while (queue.length) {
      const id = queue.shift(), shapes = await readyMade(id).catch(() => { missing.push(id); });
      if (shapes) await learn(id, shapes);
    }
  });
  if (READY) Promise.all(fetchers).then(() => missing.length && sculptHere(missing, waiting, learn));
  return { first(id) { for (const q of [queue, missing]) { const i = q.indexOf(id); if (i > 0) q.unshift(...q.splice(i, 1)); } } };
}

function sculptHere(queue, waiting, learn) {
  const crew = [], todo = [...queue];
  let alone = false, awake = false;
  const done = (id, shapes) => {
    if (!waiting.has(id)) return;
    learn(id, shapes);
    if (!waiting.size) crew.forEach((w) => w.terminate());
  };
  const byHand = () => {
    if (alone) return;
    alone = true; crew.forEach((w) => w.terminate());
    const next = () => {
      const id = queue.find((i) => waiting.has(i)) ?? todo.find((i) => waiting.has(i));
      if (!id) return;
      done(id, shapesOf(animals[id])); setTimeout(next, 30); // let the picture move in between
    };
    setTimeout(next, 30);
  };
  try {
    const n = Math.min(todo.length, 4, Math.max(1, Math.floor((navigator.hardwareConcurrency || 2) / 2)));
    for (let i = 0; i < n; i++) {
      const w = startWorker(), more = () => queue.length && w.postMessage(queue.shift());
      w.onmessage = ({ data }) => { if (data.hello) awake = true; else if (!alone) { more(); done(data.id, data.shapes); } };
      w.onerror = (e) => { e.preventDefault(); byHand(); };
      crew.push(w); more();
    }
    setTimeout(() => awake || byHand(), 4000); // never leave the meadow empty
  } catch { byHand(); }
}
