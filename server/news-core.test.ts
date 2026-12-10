import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildNews, classify, createNewsHandler, hnCandidates, isPublicHttpUrl, normUrl, pageMeta, parseFeed, rank, truncate, type Deps } from './news-core.ts';

const NOW = Date.UTC(2026, 11, 3, 12, 0, 0);
const hoursAgo = (h: number): string => new Date(NOW - h * 36e5).toUTCString();

const RSS = `<?xml version="1.0"?><rss xmlns:media="http://search.yahoo.com/mrss/" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel>
<item><title><![CDATA[Un modelo nuevo & <b>rápido</b> para razonar]]></title><link>https://ex.com/a?utm_source=rss</link><pubDate>${hoursAgo(5)}</pubDate>
<description><![CDATA[<p>Resumen &amp; contexto del artículo.</p>]]></description><media:content url="https://cdn.ex.com/a.jpg" medium="image"/></item>
<item><title>Sin imagen pero buen titular técnico</title><link>https://ex.com/b</link><pubDate>${hoursAgo(2)}</pubDate>
<content:encoded><![CDATA[<p>${'palabra '.repeat(440)}</p><img src="/img/inline.png">]]></content:encoded></item>
<item><title>Item roto sin fecha</title><link>https://ex.com/c</link></item>
</channel></rss>`;

const ATOM = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Entrada Atom con enlace alternate</title>
<link rel="self" href="https://ex.com/self"/><link rel="alternate" href="https://ex.com/atom-1"/><published>2026-12-03T08:00:00Z</published>
<summary>Texto &#8212; resumen</summary></entry></feed>`;

test('parseFeed: RSS (CDATA, entidades, media, imagen inline, palabras)', () => {
  const items = parseFeed(RSS, { name: 'Fuente', category: 'IA', weight: 1 });
  assert.equal(items.length, 2);
  const [a, b] = items;
  assert.equal(a?.title, 'Un modelo nuevo & rápido para razonar');
  assert.equal(a?.image, 'https://cdn.ex.com/a.jpg');
  assert.equal(a?.excerpt, 'Resumen & contexto del artículo.');
  assert.equal(b?.image, 'https://ex.com/img/inline.png');
  assert.ok((b?.words ?? 0) >= 440);
});

test('parseFeed: Atom elige el enlace alternate', () => {
  const [e] = parseFeed(ATOM, { name: 'Atom', category: 'Programación', weight: 1 });
  assert.equal(e?.url, 'https://ex.com/atom-1');
  assert.equal(e?.excerpt, 'Texto — resumen');
});

test('pageMeta: og:image relativa/HTTP, descripción y tiempo de lectura', () => {
  const html = `<html><head><meta property="og:image" content="/img/cover.jpg"><meta name="description" content="Una &quot;descripción&quot; clara"></head><body>${'<p>' + 'palabra '.repeat(660) + '</p>'}</body></html>`;
  const m = pageMeta(html, 'https://site.com/post/1', true);
  assert.equal(m.image, 'https://site.com/img/cover.jpg');
  assert.equal(m.description, 'Una "descripción" clara');
  assert.equal(m.readTime, 3);
  assert.equal(pageMeta('<meta property="og:image" content="http://x.com/a.jpg">', 'https://x.com', false).image, undefined);
  assert.equal(pageMeta('<meta property="og:image" content="https://x.com/logo.svg">', 'https://x.com', false).image, undefined);
  assert.equal(pageMeta(html, 'https://site.com/', false).readTime, undefined);
});

test('classify, normUrl, truncate y guardas SSRF', () => {
  assert.equal(classify('OpenAI lanza un nuevo modelo'), 'IA');
  assert.equal(classify('Critical zero-day exploited in the wild'), 'Ciberseguridad');
  assert.equal(classify('Why Rust is changing the Linux kernel'), 'Programación');
  assert.equal(classify('A recipe for sourdough'), null);
  assert.equal(normUrl('https://www.Ex.com/a/?utm_source=x&id=2#h'), 'ex.com/a?id=2');
  assert.equal(truncate('uno dos tres cuatro cinco', 14), 'uno dos tres…');
  for (const bad of ['http://localhost/x', 'http://127.0.0.1/', 'http://169.254.169.254/latest', 'file:///etc/passwd', 'https://intranet.local/x', 'ftp://a.com']) assert.equal(isPublicHttpUrl(bad), false, bad);
  assert.equal(isPublicHttpUrl('https://example.com/a'), true);
});

test('rank: la tracción en HN y la frescura mandan; filtra basura y antiguos', () => {
  const mk = (title: string, url: string, hAgo: number, w = 0.8) => ({ title, url, source: 's', category: 'IA' as const, published: NOW - hAgo * 36e5, weight: w });
  const c = [
    mk('Artículo normal de la fuente, hace un día', 'https://a.com/1', 24, 0.9),
    mk('Artículo con mucha tracción en Hacker News', 'https://b.com/2', 20, 0.8),
    mk('Webinar gratis: aprende IA hoy mismo', 'https://c.com/3', 1, 1),
    mk('Artículo demasiado antiguo para mostrarse', 'https://d.com/4', 24 * 10, 1),
    mk('Artículo duplicado de la fuente, hace un día', 'https://a.com/1?utm_source=x', 24, 0.9),
  ];
  const r = rank(c, 'IA', NOW, new Map([[normUrl('https://b.com/2'), 900]]));
  assert.deepEqual(r.map((x) => x.url), ['https://b.com/2', 'https://a.com/1']);
});

// ---------- buildNews con fetch simulado ----------
function mockDeps(opts: { images: boolean; failFeeds?: boolean }): Deps & { calls: string[] } {
  const calls: string[] = [];
  const feed = (n: string, h: number, img: boolean): string =>
    `<rss xmlns:media="http://search.yahoo.com/mrss/"><channel><item><title>Titular de ${n} bastante interesante</title><link>https://${n}.example.com/post</link><pubDate>${hoursAgo(h)}</pubDate>${img ? '<media:content url="https://cdn.example.com/' + n + '.jpg" medium="image"/>' : ''}</item></channel></rss>`;
  const f = async (input: string | URL | Request): Promise<Response> => {
    const url = String(input instanceof Request ? input.url : input);
    calls.push(url);
    if (opts.failFeeds && !url.includes('algolia')) return new Response('boom', { status: 500 });
    if (url.includes('algolia')) {
      return Response.json({ hits: [
        { title: 'Rust 2.0 compiler rewrite lands', url: 'https://rustblog.example.com/x', points: 700, created_at_i: Math.floor(NOW / 1000) - 3600 },
        { title: 'Show HN: my cat photo gallery', url: 'https://cats.example.com', points: 300, created_at_i: Math.floor(NOW / 1000) - 3600 },
      ] });
    }
    if (url.includes('technologyreview')) return new Response(feed('tr', 3, opts.images));
    if (url.includes('krebsonsecurity')) return new Response(feed('krebs', 4, false));
    if (url.includes('cloudflare')) return new Response(feed('cf', 6, false));
    if (/\/post$|rustblog/.test(url)) return new Response('<meta property="og:image" content="https://img.example.com/og.jpg"><meta name="description" content="Descripción de la página">');
    return new Response('nope', { status: 404 });
  };
  return { fetch: f as typeof fetch, now: () => NOW, calls };
}

test('buildNews: una por categoría, distintas, con portada y sin romper si fallan fuentes', async () => {
  const p = await buildNews(mockDeps({ images: true }));
  assert.deepEqual(p.items.map((i) => i.category), ['IA', 'Ciberseguridad', 'Programación']);
  assert.equal(new Set(p.items.map((i) => i.url)).size, 3);
  assert.equal(p.items[0]?.image, 'https://cdn.example.com/tr.jpg');
  assert.equal(p.items[1]?.image, 'https://img.example.com/og.jpg'); // og:image de la página
  assert.equal(p.items[2]?.url, 'https://rustblog.example.com/x'); // HN gana con 700 puntos
  assert.equal(p.items[1]?.excerpt, 'Descripción de la página');

  const onlyHn = await buildNews(mockDeps({ images: false, failFeeds: true }));
  assert.equal(onlyHn.items.length, 1);
  assert.equal(onlyHn.items[0]?.category, 'Programación');
  await assert.rejects(buildNews({ fetch: (async () => new Response('x', { status: 500 })) as typeof fetch, now: () => NOW }));
});

test('hnCandidates ignora Ask HN y temas no técnicos', () => {
  const c = hnCandidates([{ title: 'Ask HN: best editor?', url: null, points: 500, created_at_i: 1 }, { title: 'AI agents are here', url: 'https://x.com/a', points: 90, created_at_i: 5 }, { title: 'Tomato soup', url: 'https://x.com/b', points: 99, created_at_i: 5 }]);
  assert.equal(c.length, 1);
  assert.equal(c[0]?.category, 'IA');
});

test('handler: caché en memoria, cabeceras de borde y 503 sin datos', async () => {
  const deps = mockDeps({ images: true });
  const h = createNewsHandler(deps);
  const r1 = await h(new Request('http://x/api/news'));
  assert.equal(r1.status, 200);
  assert.match(r1.headers.get('cache-control') ?? '', /s-maxage=10800, stale-while-revalidate/);
  const n = deps.calls.length;
  const r2 = await h(new Request('http://x/api/news'));
  assert.equal(deps.calls.length, n); // sirve desde caché
  assert.equal(((await r2.json()) as { items: unknown[] }).items.length, 3);
  assert.equal((await h(new Request('http://x/api/news', { method: 'POST' }))).status, 405);
  const bad = createNewsHandler({ fetch: (async () => new Response('x', { status: 500 })) as typeof fetch, now: () => NOW });
  const r3 = await bad(new Request('http://x/api/news'));
  assert.equal(r3.status, 503);
  assert.equal(r3.headers.get('cache-control'), 'no-store');
});
