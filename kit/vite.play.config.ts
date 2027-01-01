import path from 'node:path';
import { defineConfig } from 'vite';

const here = import.meta.dirname;

/** The preview pages: one per library, each running the real compiler and runtime. */
export default defineConfig({
  root: path.join(here, 'play'),
  base: './',
  publicDir: false,
  build: {
    outDir: path.join(here, 'dist/play'),
    emptyOutDir: true,
    target: 'es2022',
    modulePreload: false,
    reportCompressedSize: false,
    chunkSizeWarningLimit: 4000,
    rollupOptions: { input: ['cre8', 'html', 'compare'].map((n) => path.join(here, `play/${n}.html`)) },
  },
});
