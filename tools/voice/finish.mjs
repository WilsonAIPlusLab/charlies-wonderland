// node finish.mjs [lines.json]: writes src/museum/recorded.json from the recordings there are, and says what is missing or no longer used
import { readdirSync, readFileSync, writeFileSync } from 'fs'; import { fileURLToPath } from 'url';
const root = fileURLToPath(new URL('../../', import.meta.url)), have = readdirSync(root + 'public/voice').filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)).sort();
writeFileSync(root + 'src/museum/recorded.json', JSON.stringify(have)); console.log(have.length, 'recordings');
if (process.argv[2]) { const l = JSON.parse(readFileSync(process.argv[2])), h = new Set(have), w = new Set(l.map((x) => x.id)); console.log('missing:', l.filter((x) => !h.has(x.id)).map((x) => x.text), 'unused:', have.filter((x) => !w.has(x)).length); }
