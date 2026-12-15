import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import catalog from './titles.json';

const mounts = Object.entries(catalog.titles).map(([slug, directory]) => ({
  path: `/${slug}`,
  directory: directory === '.' ? '' : `/${directory}`,
  input: fileURLToPath(new URL(`${directory}/index.html`, import.meta.url)),
}));
const framework = '/_framework/';
const health = /^\/healthz\/?(?:\?|$)/;

function titleMounts(): Plugin {
  return {
    name: 'title-mounts',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.method !== 'GET' && request.method !== 'HEAD') return next();
        const url = request.url ?? '/';
        const pathname = url.split('?', 1)[0];
        const path = pathname.toLowerCase();
        const mount = mounts.find(({ path: prefix }) => path === prefix || path.startsWith(`${prefix}/`));
        if (!mount) return next();
        const relative = pathname.slice(mount.path.length);
        const query = url.slice(pathname.length);
        if (!relative) {
          response.writeHead(302, { Location: `${pathname}/${query}` }).end();
          return;
        }
        if (!mount.directory && mounts.some(({ directory }) => directory &&
          (relative.toLowerCase() === directory || relative.toLowerCase().startsWith(`${directory}/`)))) {
          response.writeHead(404).end();
          return;
        }
        if (relative.startsWith(framework))
          request.url = `${mount.path}${relative}${query}`;
        else if (!health.test(relative))
          request.url = `${mount.directory}${relative}${query}`;
        next();
      });
    },
  };
}

const hostProxy = 'http://127.0.0.1:5080';

export default defineConfig({
  base: './',
  appType: 'mpa',
  plugins: [titleMounts()],
  experimental: {
    // Each named entry mounts the shared Vite chunks below its own URL.
    renderBuiltUrl(filename, { hostType, type }) {
      if (hostType === 'html' && type === 'asset') return `./${filename}`;
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      [framework]: hostProxy,
      [health.source]: hostProxy,
      ...Object.fromEntries(mounts.map(({ path }) => [`${path}${framework}`, hostProxy])),
    },
  },
  build: {
    sourcemap: true,
    chunkSizeWarningLimit: 700,
    rollupOptions: { input: mounts.map(({ input }) => input) },
  },
});
