/**
 * Motor de noticias (sin dependencias, solo APIs web estándar: fetch / Request / Response).
 * Funciona igual en Vercel Functions, Cloudflare Workers y Node (ver server/news-server.ts).
 *
 * Calidad: se juntan candidatos de fuentes curadas (RSS/Atom) + Hacker News, se puntúan por
 * confianza de la fuente, frescura y tracción en HN, y se elige 1 por categoría priorizando
 * artículos que tengan imagen de portada (og:image).
 */
export type Category = 'IA' | 'Ciberseguridad' | 'Programación';

export interface NewsItem {
  title: string;
  url: string;
  source: string;
  category: Category;
  publishedAt: string;
  readTime?: number;
  image?: string;
  excerpt?: string;
}
export interface NewsPayload {
  generatedAt: string;
  items: NewsItem[];
}
export interface Deps {
  fetch: typeof fetch;
  now: () => number;
}

interface Feed { name: string; url: string; category: Category; weight: number }
export interface Candidate {
  title: string;
  url: string;
  source: string;
  category: Category;
  published: number;
  weight: number;
  image?: string;
  excerpt?: string;
  words?: number;
  hn?: number;
}

export const FEEDS: readonly Feed[] = [
  // IA
  { name: 'MIT Technology Review', url: 'https://www.technologyreview.com/topic/artificial-intelligence/feed/', category: 'IA', weight: 1 },
  { name: 'Ars Technica', url: 'https://arstechnica.com/ai/feed/', category: 'IA', weight: 0.95 },
  { name: 'The Verge', url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml', category: 'IA', weight: 0.85 },
  { name: 'Hugging Face', url: 'https://huggingface.co/blog/feed.xml', category: 'IA', weight: 0.8 },
  { name: 'Google DeepMind', url: 'https://deepmind.google/blog/rss.xml', category: 'IA', weight: 0.8 },
  { name: 'OpenAI', url: 'https://openai.com/news/rss.xml', category: 'IA', weight: 0.75 },
  // Ciberseguridad
  { name: 'Krebs on Security', url: 'https://krebsonsecurity.com/feed/', category: 'Ciberseguridad', weight: 1 },
  { name: 'Ars Technica', url: 'https://arstechnica.com/security/feed/', category: 'Ciberseguridad', weight: 0.95 },
  { name: 'BleepingComputer', url: 'https://www.bleepingcomputer.com/feed/', category: 'Ciberseguridad', weight: 0.9 },
  { name: 'The Hacker News', url: 'https://feeds.feedburner.com/TheHackersNews', category: 'Ciberseguridad', weight: 0.8 },
  { name: 'Schneier on Security', url: 'https://www.schneier.com/feed/atom/', category: 'Ciberseguridad', weight: 0.85 },
  // Programación
  { name: 'GitHub Blog', url: 'https://github.blog/feed/', category: 'Programación', weight: 0.9 },
  { name: 'Cloudflare Blog', url: 'https://blog.cloudflare.com/rss/', category: 'Programación', weight: 0.95 },
  { name: 'web.dev', url: 'https://web.dev/feed.xml', category: 'Programación', weight: 0.9 },
  { name: 'Stack Overflow Blog', url: 'https://stackoverflow.blog/feed/', category: 'Programación', weight: 0.85 },
  { name: 'Smashing Magazine', url: 'https://www.smashingmagazine.com/feed/', category: 'Programación', weight: 0.85 },
  { name: 'Netflix TechBlog', url: 'https://netflixtechblog.com/feed', category: 'Programación', weight: 0.8 },
];

const MAX_AGE_H = 24 * 6;
const HN_WEIGHT = 0.6;
const BAD_TITLE = /\b(sponsored|webinar|podcast|newsletter|giveaway|discount|coupons?|deals?|black friday|cyber monday|week in review|this week in|weekly|digest|roundup)\b/i;
const AI_RE = /\b(AI|A\.I\.|LLMs?|GPT-?\d*|ChatGPT|OpenAI|Anthropic|Claude|Gemini|DeepMind|Mistral|Llama|machine learning|neural|diffusion|transformers?|agents?|copilot|foundation models?|inference)\b/i;
const SEC_RE = /(vulnerab|exploit|malware|ransomware|breach|CVE-\d|zero-?day|phishing|cyber|security|backdoor|botnet|infosec|encryption|supply[- ]chain|\bhack)/i;
const DEV_RE = /\b(rust|typescript|javascript|python|golang|java|kotlin|swift|c\+\+|compiler|database|postgres(ql)?|sqlite|api|framework|css|html|linux|kernel|git|github|programming|software|developers?|open source|web|browser|docker|kubernetes|react|node|wasm|webassembly)\b/i;

// ---------- utilidades de texto ----------
const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
export const decode = (s: string): string =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e.startsWith('#x')) return String.fromCodePoint(parseInt(e.slice(2), 16));
    if (e.startsWith('#')) return String.fromCodePoint(parseInt(e.slice(1), 10));
    return ENT[e.toLowerCase()] ?? m;
  });
export const stripTags = (s: string): string =>
  decode(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
const unCdata = (s: string): string => s.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1');
const words = (s: string): number => (s.match(/\S+/g) ?? []).length;
export function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max).replace(/\s+\S*$/, '');
  return cut.replace(/[.,;:\s]+$/, '') + '…';
}

function tagText(block: string, tag: string): string {
  const m = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'i').exec(block);
  return m?.[1] ? unCdata(m[1]) : '';
}
function tagAttr(block: string, tag: string, attr: string, where?: RegExp): string {
  for (const m of block.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, 'gi'))) {
    const attrs = m[1] ?? '';
    if (where && !where.test(attrs)) continue;
    const a = new RegExp(`\\b${attr}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(attrs);
    const v = a?.[2] ?? a?.[3];
    if (v) return decode(v);
  }
  return '';
}

// ---------- URLs ----------
export function isPublicHttpUrl(u: string): boolean {
  let x: URL;
  try { x = new URL(u); } catch { return false; }
  if (x.protocol !== 'https:' && x.protocol !== 'http:') return false;
  const h = x.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || h.startsWith('[')) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) return false; // IPs literales (privadas, metadatos cloud…)
  return h.includes('.');
}
export function normUrl(u: string): string {
  try {
    const x = new URL(u);
    for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ref$|source$)/i.test(k)) x.searchParams.delete(k);
    return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '') + x.search).toLowerCase();
  } catch { return u.toLowerCase(); }
}

// ---------- RSS / Atom ----------
export function parseFeed(xml: string, feed: Pick<Feed, 'name' | 'category' | 'weight'>): Candidate[] {
  const out: Candidate[] = [];
  for (const m of xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi)) {
    const block = m[0];
    const title = stripTags(tagText(block, 'title'));
    let url = stripTags(tagText(block, 'link'));
    if (!/^https?:\/\//i.test(url)) url = tagAttr(block, 'link', 'href', /rel\s*=\s*["']alternate["']|^(?![^>]*\brel\b)/i) || tagAttr(block, 'link', 'href');
    if (!url) url = stripTags(tagText(block, 'guid'));
    const published = Date.parse(stripTags(tagText(block, 'pubDate') || tagText(block, 'published') || tagText(block, 'dc:date') || tagText(block, 'updated')));
    if (!title || !/^https?:\/\//i.test(url) || Number.isNaN(published)) continue;

    const full = tagText(block, 'content:encoded') || tagText(block, 'content');
    const summary = tagText(block, 'description') || tagText(block, 'summary');
    const html = full || summary;
    let image =
      tagAttr(block, 'media:content', 'url', /medium\s*=\s*["']image["']|type\s*=\s*["']image\//i) ||
      tagAttr(block, 'media:thumbnail', 'url') ||
      tagAttr(block, 'enclosure', 'url', /type\s*=\s*["']image\//i) ||
      '';
    if (!image) image = /<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i.exec(decode(html))?.[1] ?? '';
    const cand: Candidate = { title, url, source: feed.name, category: feed.category, published, weight: feed.weight };
    if (image) { try { const abs = new URL(decode(image), url).href; if (abs.startsWith('https://')) cand.image = abs; } catch { /* imagen inválida */ } }
    const excerpt = stripTags(summary);
    if (excerpt && excerpt !== title) cand.excerpt = truncate(excerpt, 160);
    if (full) cand.words = words(stripTags(full));
    out.push(cand);
  }
  return out;
}

// ---------- Hacker News ----------
export interface HnHit { title?: string; url?: string | null; points?: number; created_at_i?: number }
export function classify(title: string): Category | null {
  if (AI_RE.test(title)) return 'IA';
  if (SEC_RE.test(title)) return 'Ciberseguridad';
  if (DEV_RE.test(title)) return 'Programación';
  return null;
}
export function hnCandidates(hits: readonly HnHit[]): Candidate[] {
  const out: Candidate[] = [];
  for (const h of hits) {
    if (!h.title || !h.url || !h.created_at_i || !h.points) continue;
    const category = classify(h.title);
    if (!category) continue;
    let host = '';
    try { host = new URL(h.url).hostname.replace(/^www\./, ''); } catch { continue; }
    out.push({ title: h.title, url: h.url, source: host, category, published: h.created_at_i * 1000, weight: HN_WEIGHT, hn: h.points });
  }
  return out;
}

// ---------- puntuación ----------
export function score(c: Candidate, now: number, hnPoints: ReadonlyMap<string, number>): number {
  const ageH = Math.max(0, (now - c.published) / 36e5);
  const recency = Math.exp(-ageH / 30);
  const pts = c.hn ?? hnPoints.get(normUrl(c.url)) ?? 0;
  const boost = Math.min(1, Math.log10(1 + pts) / 3); // ~1000 puntos → 1
  return c.weight * recency + 0.9 * boost;
}

export function rank(cands: readonly Candidate[], category: Category, now: number, hnPoints: ReadonlyMap<string, number>): Candidate[] {
  const seen = new Set<string>();
  return cands
    .filter((c) => c.category === category && !BAD_TITLE.test(c.title) && c.title.length >= 15)
    .filter((c) => {
      const age = (now - c.published) / 36e5;
      return age <= MAX_AGE_H && age >= -24 && isPublicHttpUrl(c.url);
    })
    .filter((c) => (seen.has(normUrl(c.url)) ? false : (seen.add(normUrl(c.url)), true)))
    .map((c) => ({ c, s: score(c, now, hnPoints) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.c);
}

// ---------- página del artículo (og:image, descripción, tiempo de lectura) ----------
export interface PageMeta { image?: string; description?: string; readTime?: number }
export function pageMeta(html: string, baseUrl: string, complete: boolean): PageMeta {
  const meta = new Map<string, string>();
  for (const m of html.matchAll(/<meta\s[^>]*>/gi)) {
    const tag = m[0];
    const key = /\b(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const val = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    const content = val?.[1] ?? val?.[2];
    if (key && content && !meta.has(key)) meta.set(key, decode(content));
  }
  const out: PageMeta = {};
  const img = meta.get('og:image:secure_url') ?? meta.get('og:image') ?? meta.get('twitter:image') ?? meta.get('twitter:image:src');
  if (img) {
    try {
      const abs = new URL(img, baseUrl).href;
      if (abs.startsWith('https://') && !/\.svg(\?|$)|favicon|placeholder|\/logo/i.test(abs)) out.image = abs;
    } catch { /* ignorar */ }
  }
  const desc = meta.get('og:description') ?? meta.get('description');
  if (desc) out.description = truncate(stripTags(desc), 160);
  if (complete) {
    const text = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((p) => stripTags(p[1] ?? '')).join(' ');
    const w = words(text);
    if (w >= 150) out.readTime = Math.max(1, Math.round(w / 220));
  }
  return out;
}

async function readCapped(res: Response, max: number): Promise<{ text: string; complete: boolean }> {
  if (!res.body) return { text: (await res.text()).slice(0, max), complete: true };
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let text = '';
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return { text, complete: true };
    size += value.byteLength;
    text += dec.decode(value, { stream: true });
    if (size >= max) { await reader.cancel().catch(() => {}); return { text, complete: false }; }
  }
}

const UA = { 'user-agent': 'Mozilla/5.0 (compatible; PortfolioNewsBot/1.0; +https://example.dev)', accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' };

async function getText(deps: Deps, url: string, max: number, ms: number): Promise<{ text: string; complete: boolean } | null> {
  try {
    const res = await deps.fetch(url, { headers: UA, signal: AbortSignal.timeout(ms), redirect: 'follow' });
    if (!res.ok) return null;
    return await readCapped(res, max);
  } catch { return null; }
}

// ---------- orquestación ----------
export async function buildNews(deps: Deps): Promise<NewsPayload> {
  const now = deps.now();
  const hnUrl = new URL('https://hn.algolia.com/api/v1/search_by_date');
  hnUrl.search = new URLSearchParams({
    tags: 'story',
    numericFilters: `points>60,created_at_i>${Math.floor(now / 1000) - 4 * 86400}`,
    hitsPerPage: '200',
  }).toString();

  const [feedResults, hnRes] = await Promise.all([
    Promise.all(FEEDS.map(async (f) => {
      const r = await getText(deps, f.url, 1_500_000, 7000);
      return r ? parseFeed(r.text, f) : [];
    })),
    getText(deps, hnUrl.href, 2_000_000, 7000),
  ]);

  let hits: HnHit[] = [];
  try { hits = hnRes ? ((JSON.parse(hnRes.text) as { hits?: HnHit[] }).hits ?? []) : []; } catch { /* sin señal de HN */ }
  const hnPoints = new Map<string, number>();
  for (const h of hits) if (h.url && h.points) hnPoints.set(normUrl(h.url), h.points);

  const all = [...feedResults.flat(), ...hnCandidates(hits)];
  const taken = new Set<string>();
  const cats: Category[] = ['IA', 'Ciberseguridad', 'Programación'];

  const picks = await Promise.all(cats.map(async (cat) => {
    const ranked = rank(all, cat, now, hnPoints).filter((c) => !taken.has(normUrl(c.url)));
    let fallback: NewsItem | undefined;
    for (const c of ranked.slice(0, 4)) {
      const page = await getText(deps, c.url, 400_000, 5000);
      const meta = page ? pageMeta(page.text, c.url, page.complete) : {};
      const item: NewsItem = {
        title: c.title,
        url: c.url,
        source: c.source,
        category: cat,
        publishedAt: new Date(c.published).toISOString(),
      };
      const image = c.image ?? meta.image;
      const excerpt = meta.description ?? c.excerpt;
      const rt = meta.readTime ?? (c.words && c.words >= 150 ? Math.max(1, Math.round(c.words / 220)) : undefined);
      if (image) item.image = image;
      if (excerpt && excerpt !== c.title) item.excerpt = excerpt;
      if (rt) item.readTime = rt;
      if (image) { taken.add(normUrl(c.url)); return item; }
      fallback ??= item;
    }
    if (fallback) taken.add(normUrl(fallback.url));
    return fallback;
  }));

  const items = picks.filter((x): x is NewsItem => x !== undefined);
  if (items.length === 0) throw new Error('Sin noticias disponibles');
  return { generatedAt: new Date(now).toISOString(), items };
}

// ---------- caché en memoria + handler ----------
const TTL_MS = 3 * 60 * 60 * 1000;
const defaultDeps: Deps = { fetch: (...a) => fetch(...a), now: () => Date.now() };

export function createNewsHandler(deps: Deps = defaultDeps): (req: Request) => Promise<Response> {
  let cache: { at: number; body: NewsPayload } | undefined;
  let inflight: Promise<NewsPayload> | undefined;

  const refresh = (): Promise<NewsPayload> => {
    inflight ??= buildNews(deps)
      .then((body) => { cache = { at: deps.now(), body }; return body; })
      .finally(() => { inflight = undefined; });
    return inflight;
  };

  return async (req) => {
    const headers = {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
    };
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    try {
      let body: NewsPayload;
      if (cache && deps.now() - cache.at < TTL_MS) body = cache.body;
      else if (cache) { body = cache.body; void refresh().catch(() => {}); } // stale-while-revalidate
      else body = await refresh();
      return new Response(req.method === 'HEAD' ? null : JSON.stringify(body), {
        status: 200,
        headers: { ...headers, 'cache-control': 'public, max-age=300, s-maxage=10800, stale-while-revalidate=86400' },
      });
    } catch {
      return new Response(JSON.stringify({ error: 'news_unavailable' }), { status: 503, headers: { ...headers, 'cache-control': 'no-store' } });
    }
  };
}
