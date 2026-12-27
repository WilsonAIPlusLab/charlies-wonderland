// node lines.mjs <museum dir> <heard.json> <out.json>: every sentence or remark to record, as [{id, text}]
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'fs'; const [dir, heardFile, outFile] = process.argv.slice(2);
const src = readFileSync(dir + '/voice.js', 'utf8'); const clipId = new Function(src.match(/export function clipId[^\n]*/)[0].replace('export ', '') + ' return clipId')();
const sentences = (t) => t.match(/[^.!?]+[.!?]+/g)?.map((x) => x.trim()) ?? [t];
const fixed = new Set(), all = new Map(), add = (t) => all.set(clipId(t), t);
for (const f of readdirSync(dir).filter((f) => f.endsWith('.js') && !['things.js', 'sound.js', 'picture.js', 'voice.js'].includes(f))) {
  const s = readFileSync(dir + '/' + f, 'utf8').replace(/^\s*\/\/.*$/gm, '');
  if (s.includes('// placeholder')) continue;
  for (const m of s.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) { const t = m[1].replace(/\\'/g, "'").trim(); if (/^[A-Z].*[.!?]$/.test(t) && t.split(' ').length < 45 && !/(science|home|ask): $/.test(s.slice(Math.max(0, m.index - 10), m.index))) fixed.add(t); }
}
fixed.forEach(add);
const heard = existsSync(heardFile) ? JSON.parse(readFileSync(heardFile)) : [];
for (const t of heard) if (!all.has(clipId(t))) { const p = sentences(t); if (p.length > 1) p.forEach(add); else add(t); }
const list = [...all].map(([id, text]) => ({ id, text })); writeFileSync(outFile, JSON.stringify(list)); console.log(fixed.size, 'fixed', heard.length, 'heard', list.length, 'to record', list.reduce((n, l) => n + l.text.split(' ').length, 0), 'words');
