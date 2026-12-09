import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the build under /nexus/, so asset URLs must carry that prefix.
// VITE_BASE_PATH is set by the Pages workflow; '/' keeps Vercel and local dev at root.
const base = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [react()],
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
  server: {
    host: true,
    proxy: {
      '/api': 'http://127.0.0.1:8080',
    },
  },
});
