// Vercel Functions (runtime Node) y Cloudflare Workers: export default { fetch } con la API web estándar.
import { createNewsHandler } from '../server/news-core.ts';

const handler = createNewsHandler();

export default {
  fetch: (req: Request): Promise<Response> => handler(req),
};
