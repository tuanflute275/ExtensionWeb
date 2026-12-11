/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import autoprefixer from 'autoprefixer';
import { resolve } from 'node:path';
import tailwindcss from 'tailwindcss';
import { defineConfig } from 'vite';

/**
 * Ba lần build riêng cho ba môi trường chạy của extension MV3:
 *   vite build --mode popup       → popup.html + popup JS/CSS (React)
 *   vite build --mode content     → content.js (một tệp IIFE, không import)
 *   vite build --mode background  → background.js (ES module cho service worker)
 */
export default defineConfig(({ mode }) => {
  const common = {
    css: { postcss: { plugins: [tailwindcss({ config: resolve(import.meta.dirname, 'tailwind.config.cjs') }), autoprefixer()] } },
  };

  if (mode === 'popup') {
    return {
      ...common,
      root: resolve(import.meta.dirname, 'src/popup'),
      base: './',
      publicDir: resolve(import.meta.dirname, 'public'),
      plugins: [react()],
      build: { outDir: resolve(import.meta.dirname, 'dist'), emptyOutDir: true, target: 'chrome110', rollupOptions: { input: { popup: resolve(import.meta.dirname, 'src/popup/popup.html') } } },
    };
  }
  if (mode === 'content' || mode === 'background') {
    return {
      ...common,
      publicDir: false as const,
      build: {
        outDir: resolve(import.meta.dirname, 'dist'),
        emptyOutDir: false,
        target: 'chrome110',
        lib: {
          entry: resolve(import.meta.dirname, mode === 'content' ? 'src/content/index.ts' : 'src/background/index.ts'),
          formats: [mode === 'content' ? ('iife' as const) : ('es' as const)],
          name: 'sfcaContent',
          fileName: () => `${mode}.js`,
        },
      },
    };
  }
  return {
    ...common,
    plugins: [react()],
    test: { environment: 'jsdom', environmentOptions: { jsdom: { url: 'https://daichiennguoique.xyz/' } }, include: ['tests/**/*.test.ts'], restoreMocks: true },
  };
});
