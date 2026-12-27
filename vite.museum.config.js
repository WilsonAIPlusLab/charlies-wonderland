import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The museum is its own self-contained file next to the zoo's.
export default defineConfig({
  plugins: [viteSingleFile()],
  build: { emptyOutDir: false, rollupOptions: { input: 'museum.html' } },
});
