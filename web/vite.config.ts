import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { defineConfig, normalizePath, type HtmlTagDescriptor, type Plugin } from 'vite';
import catalog from './titles.json';

const mounts = Object.entries(catalog.titles).map(([slug, directory]) => ({
  ...catalog.previews[slug as keyof typeof catalog.previews],
  slug,
  path: `/${slug}`,
  directory: directory === '.' ? '' : `/${directory}`,
  input: normalizePath(fileURLToPath(new URL(`${directory}/index.html`, import.meta.url))),
}));
const sports = mounts.filter(mount => 'sport' in mount);
// Match nested games before the hub without adding a second build input for each game.
const routes = [
  ...sports.map(mount => ({ ...mount, path: `/${catalog.sportsHub}${mount.path}` })),
  ...mounts,
];
const guide = '<!-- walk-guide -->';
const sideline = '<!-- sideline -->';
const menu = '<!-- sports-menu -->';
const links = '<!-- sports-links -->';
const framework = '/_framework/';
const health = /^\/healthz\/?(?:\?|$)/;

function imageVersion(revision = 'local'): Plugin {
  if (revision !== 'local' && !/^[a-f0-9]{40}$/.test(revision))
    throw new Error('BUILD_REVISION must be a full Git SHA or local');
  const source = `${JSON.stringify({ revision })}\n`;
  return {
    name: 'image-version',
    transformIndexHtml(html) {
      return html.replaceAll('%BUILD_REVISION%', revision).replaceAll('%BUILD_ID%', revision.slice(0, 12));
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source });
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if ((request.method !== 'GET' && request.method !== 'HEAD') || request.url?.split('?', 1)[0] !== '/version.json')
          return next();
        response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(source);
      });
    },
  };
}

function titleTags({ slug, title, description, alt }: typeof mounts[number]): HtmlTagDescriptor[] {
  const image = `/src/hosting/share/${slug}.jpg`, icon = `/src/hosting/share/${slug}.png`;
  const graph = { type: 'website', site_name: 'Game Engine', title, description, url: './', image,
    'image:type': 'image/jpeg', 'image:width': '1200', 'image:height': '630', 'image:alt': alt };
  const card = { card: 'summary_large_image', title, description, image, 'image:alt': alt };
  return [
    { tag: 'meta', attrs: { name: 'title-slug', content: slug } },
    { tag: 'title', children: title, injectTo: 'head' },
    { tag: 'meta', attrs: { name: 'description', content: description }, injectTo: 'head' },
    ...Object.entries(graph).map(([key, content]) => ({
      tag: 'meta', attrs: { property: `og:${key}`, content }, injectTo: 'head' as const,
    })),
    ...Object.entries(card).map(([key, content]) => ({
      tag: 'meta', attrs: { name: `twitter:${key}`, content }, injectTo: 'head' as const,
    })),
    ...['icon', 'apple-touch-icon'].map(rel => ({
      tag: 'link', attrs: { rel, type: 'image/png', sizes: '180x180', href: icon }, injectTo: 'head' as const,
    })),
  ];
}

function titleMounts(): Plugin {
  return {
    name: 'title-mounts',
    transformIndexHtml: {
      order: 'pre',
      async handler(html, { filename, originalUrl }) {
        const mount = mounts.find(({ input }) => input === normalizePath(filename));
        if (!mount) return;
        if (!mount.directory && originalUrl?.toLowerCase().startsWith(`${mount.path}/`))
          html = html.replace(`href="./${catalog.sportsHub}/"`, `href="../${catalog.sportsHub}/"`);
        if (html.includes(guide)) {
          const fragment = await readFile(new URL('./src/hosting/walk-guide.html', import.meta.url), 'utf8');
          html = html.replace(guide, fragment.trim());
        }
        if (html.includes(sideline)) {
          if (!('sport' in mount)) throw new Error(`Missing sport for ${mount.slug}`);
          const layout = await readFile(new URL('./src/hosting/sideline.html', import.meta.url), 'utf8');
          html = layout.replace('<!-- instructions -->', html.replace(sideline, '').trim())
            .replaceAll('%SPORT_TITLE%', mount.title).replace('%SPORT_FORMAT%', mount.sport);
        }
        if (html.includes(menu)) {
          const card = await readFile(new URL('./src/hosting/sports-card.html', import.meta.url), 'utf8');
          const games = sports.map(game => {
            const format = 'format' in game ? game.format : game.sport.replace(/^(\d+)-on-(\d+) .*/, '$1 v $2');
            return card.trim().replaceAll('%GAME_SLUG%', game.slug).replaceAll('%GAME_TITLE%', game.title)
              .replaceAll('%GAME_NAME%', game.title.replace(/^Sideline /, ''))
              .replaceAll('%GAME_DESCRIPTION%', game.description).replaceAll('%GAME_FORMAT%', format);
          });
          html = html.replace(menu, games.join('\n'));
        }
        if (html.includes(links)) {
          const siblings = sports.filter(({ slug }) => slug !== mount.slug)
            .map(({ slug, title }) => `<a class="other-game" href="../${slug}/">${title}</a>`);
          html = html.replace(links, siblings.join('\n'));
        }
        return {
          html: html.replaceAll('%TITLE_SLUG%', mount.slug),
          tags: titleTags(mount),
        };
      },
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.method !== 'GET' && request.method !== 'HEAD') return next();
        const url = request.url ?? '/';
        const pathname = url.split('?', 1)[0];
        const path = pathname.toLowerCase();
        const mount = routes.find(({ path: prefix }) => path === prefix || path.startsWith(`${prefix}/`));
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

export default defineConfig(({ command }) => ({
  base: './',
  appType: 'mpa',
  plugins: [titleMounts(), imageVersion(command === 'build' ? process.env.BUILD_REVISION : undefined)],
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
      ...Object.fromEntries(routes.map(({ path }) => [`${path}${framework}`, hostProxy])),
    },
  },
  build: {
    sourcemap: true,
    chunkSizeWarningLimit: 700,
    rollupOptions: { input: mounts.map(({ input }) => input) },
  },
}));
