import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { makeAnimals, shapeKey } from './tools/ready-animals.js';

// The build is one index.html, which also opens with a double-click, and a folder of ready-made animals beside it.
export default defineConfig(({ command }) => {
  const key = command === 'build' ? shapeKey() : ''; // while developing, the page sculpts them itself
  let out = 'dist';
  return {
    plugins: [viteSingleFile(), {
      name: 'ready-animals', apply: 'build',
      configResolved: (c) => { out = c.build.outDir; },
      async closeBundle() { const n = await makeAnimals(out, key); console.log(n ? `sculpted ${n} animals` : 'animals are up to date'); },
    }],
    define: { __ANIMALS__: JSON.stringify(key) },
    build: { modulePreload: { polyfill: false }, emptyOutDir: false }, // the script also runs in workers, where there is no document
    server: { port: 5173, strictPort: true },
  };
});
