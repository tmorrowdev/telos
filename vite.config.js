import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // the built page works from any folder of any static host
  build: { target: 'es2022', chunkSizeWarningLimit: 2500 },
});
