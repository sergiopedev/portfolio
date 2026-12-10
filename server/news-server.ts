// Servidor Node mínimo para el Ubuntu de Oracle: nginx hace proxy de /api/news a 127.0.0.1:8787.
import { createServer } from 'node:http';
import { createNewsHandler } from './news-core.ts';

const handler = createNewsHandler();
const port = Number(process.env['PORT'] ?? 8787);

createServer((req, res) => {
  void (async () => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (url.pathname !== '/api/news') {
      res.statusCode = 404;
      res.end('Not found');
      return;
    }
    const out = await handler(new Request(url, { method: req.method ?? 'GET' }));
    res.statusCode = out.status;
    out.headers.forEach((v, k) => res.setHeader(k, v));
    res.end(Buffer.from(await out.arrayBuffer()));
  })();
}).listen(port, '127.0.0.1', () => console.log(`news-api escuchando en 127.0.0.1:${port}`));
