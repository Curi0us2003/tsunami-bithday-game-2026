import { defineConfig } from 'vite';

// base './' so the build works from any sub-path (GitHub Pages, Netlify, Vercel, a USB stick...)
export default defineConfig({
  base: './',
  build: { outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  server: { port: 5173 },
});
