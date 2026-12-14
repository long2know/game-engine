import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/_framework/': 'http://127.0.0.1:5080',
      '/healthz': 'http://127.0.0.1:5080',
    },
  },
  build: { sourcemap: true, chunkSizeWarningLimit: 700 },
});
