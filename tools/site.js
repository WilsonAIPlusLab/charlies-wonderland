// node tools/site.js: puts the website together in site/: the front page, zoo/ and museum/. Run `npm run site`, which builds both first.
// `node tools/site.js museum` renews only the museum and the front page, and leaves the zoo in site/zoo as it is.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'fs'; import { fileURLToPath } from 'url';
const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
const only = process.argv[2] === 'museum'; rmSync(at(only ? 'site/museum' : 'site'), { recursive: true, force: true }); mkdirSync(at('site/zoo'), { recursive: true }); mkdirSync(at('site/museum'), { recursive: true });
cpSync(at('welcome'), at('site'), { recursive: true });
if (!only) { cpSync(at('dist/index.html'), at('site/zoo/index.html')); cpSync(at('dist/animals'), at('site/zoo/animals'), { recursive: true }); }
cpSync(at('dist/museum.html'), at('site/museum/index.html')); if (existsSync(at('public/voice'))) cpSync(at('public/voice'), at('site/museum/voice'), { recursive: true });
writeFileSync(at('site/.nojekyll'), '');
// for Netlify: browsers keep the voice, the animals and the pictures, so a second visit downloads almost nothing
writeFileSync(at('site/_headers'), ['/museum/voice/*', '/zoo/animals/*', '/*.webp', '/*.woff2'].map((p) => `${p}\n  Cache-Control: public, max-age=2592000\n`).join(''));
const ids = JSON.parse(readFileSync(at('src/museum/recorded.json'))), lost = ids.filter((i) => !existsSync(at(`site/museum/voice/${i}.mp3`)));
if (lost.length) { console.error(lost.length + ' recordings are missing'); process.exit(1); }
console.log('site/ is ready:', ids.length, 'recordings, zoo', (statSync(at('site/zoo/index.html')).size / 1e6).toFixed(1), 'MB, museum', (statSync(at('site/museum/index.html')).size / 1e6).toFixed(1), 'MB');
