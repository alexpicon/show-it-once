import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Two builds into dist/: the worker and side panel (ES modules), then the content script as one plain file.
export default defineConfig(({ mode }) =>
  mode === 'content'
    ? {
        publicDir: false,
        build: {
          outDir: 'dist', emptyOutDir: false,
          lib: { entry: resolve(__dirname, 'src/content.ts'), formats: ['iife'], name: 'sioContent', fileName: () => 'content.js' },
        },
      }
    : {
        base: './',
        build: {
          outDir: 'dist', emptyOutDir: true,
          rollupOptions: {
            input: { background: resolve(__dirname, 'src/background.ts'), sidepanel: resolve(__dirname, 'sidepanel.html') },
            output: { entryFileNames: '[name].js', chunkFileNames: 'chunks/[name].js', assetFileNames: 'assets/[name][extname]' },
          },
        },
        test: { environment: 'jsdom' },
      },
);
