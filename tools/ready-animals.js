// Sculpts every animal while the zoo is being built, so that nobody has to wait for it when the zoo opens.
// Each one becomes a small file, dist/animals/<name>.js; they are only made again when an animal changes.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { deflateRawSync } from 'node:zlib';

const at = (path) => new URL('../' + path, import.meta.url);

if (!isMainThread && parentPort) {
  const [{ animals }, { shapesOf }, { pack }] = await Promise.all([import('../src/animals/index.js'), import('../src/shapes.js'), import('../src/pack.js')]);
  parentPort.on('message', (id) => parentPort.postMessage({ id, text: deflateRawSync(pack(shapesOf(animals[id])), { level: 9 }).toString('base64') }));
}

// Changes whenever anything that shapes an animal changes (what it does, what it eats and its facts do not).
export function shapeKey() {
  const h = createHash('sha256');
  for (const dir of ['src/animals/', 'src/lib/']) for (const f of readdirSync(at(dir)).sort()) if (!['index.js', 'meals.js', 'swimmer.js', 'strokes.js', 'tricks.js'].includes(f)) h.update(f).update(readFileSync(at(dir + f), 'utf8').replaceAll('\r\n', '\n'));
  for (const f of ['src/pack.js', 'src/shapes.js', 'node_modules/three/package.json']) h.update(readFileSync(at(f), 'utf8').replaceAll('\r\n', '\n'));
  return h.digest('hex').slice(0, 12);
}

export async function makeAnimals(outDir, key) {
  const dir = outDir + '/animals/'; mkdirSync(dir, { recursive: true });
  const { animals } = await import('../src/animals/index.js'), start = (id) => `zooAnimal("${id}","${key}","`;
  const queue = Object.keys(animals).filter((id) => !existsSync(dir + id + '.js') || !readFileSync(dir + id + '.js', 'utf8').startsWith(start(id)));
  if (!queue.length) return 0;
  const n = queue.length;
  await Promise.all(Array.from({ length: Math.min(n, 6, Math.max(1, cpus().length >> 1)) }, () => new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url)), more = () => { if (queue.length) w.postMessage(queue.shift()); else { w.terminate(); resolve(); } };
    w.on('message', ({ id, text }) => { writeFileSync(dir + id + '.js', start(id) + text + '");'); more(); });
    w.on('error', reject); more();
  })));
  return n;
}
