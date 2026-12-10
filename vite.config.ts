import { defineConfig, type Plugin } from 'vite';

/** En desarrollo sirve /api/news con el mismo handler que se despliega (sin proceso aparte). */
function newsApi(): Plugin {
  return {
    name: 'news-api-dev',
    configureServer(server) {
      server.middlewares.use('/api/news', (req, res) => {
        void (async () => {
          const mod = (await server.ssrLoadModule('/api/news.ts')) as { default: { fetch(r: Request): Promise<Response> } };
          const out = await mod.default.fetch(new Request('http://localhost/api/news', { method: req.method ?? 'GET' }));
          res.statusCode = out.status;
          out.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await out.arrayBuffer()));
        })().catch(() => {
          res.statusCode = 503;
          res.end('{"error":"news_unavailable"}');
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [newsApi()],
  build: {
    target: 'es2022',
    sourcemap: false,
    modulePreload: { polyfill: false },
  },
});
