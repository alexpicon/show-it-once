import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',
  // two pages: the live link (index.html) and the live arm page (arm.html)
  build: { rollupOptions: { input: { main: resolve(__dirname, 'index.html'), arm: resolve(__dirname, 'arm.html') } } },
  test: { environment: 'jsdom' },
});
