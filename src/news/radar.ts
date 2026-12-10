type Category = 'IA' | 'Ciberseguridad' | 'Programación';
interface NewsItem {
  title: string;
  url: string;
  source: string;
  category: Category;
  publishedAt?: string;
  readTime?: number;
  image?: string;
  excerpt?: string;
}
interface Payload { generatedAt: string; items: NewsItem[] }

const CACHE_KEY = 'sergio_radar_v3';
const CACHE_TTL = 3 * 60 * 60 * 1000;
const ORDER: readonly Category[] = ['IA', 'Ciberseguridad', 'Programación'];

/** Selección curada: se muestra si el endpoint no responde (p. ej. en local sin red). */
const FALLBACK: Record<Category, NewsItem> = {
  IA: {
    category: 'IA', source: 'arXiv', url: 'https://arxiv.org/abs/1706.03762',
    title: 'Attention Is All You Need',
    excerpt: 'El artículo de 2017 que presentó la arquitectura Transformer, base de los modelos de lenguaje actuales.',
  },
  Ciberseguridad: {
    category: 'Ciberseguridad', source: 'OWASP', url: 'https://owasp.org/www-project-top-ten/',
    title: 'OWASP Top 10: los riesgos más críticos en aplicaciones web',
    excerpt: 'La referencia del sector para priorizar la seguridad de una aplicación web.',
  },
  Programación: {
    category: 'Programación', source: 'MDN', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Web_components',
    title: 'Web Components: custom elements y Shadow DOM',
    excerpt: 'Guía de referencia para crear componentes reutilizables y aislados con estándares del navegador.',
  },
};

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ESC[c] ?? c);
const safeUrl = (u: string): string => {
  try {
    const x = new URL(u, location.href);
    return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : '#';
  } catch {
    return '#';
  }
};
const fmtDate = (iso?: string): string => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }).replace('.', '');
};

function card(i: NewsItem): string {
  const href = esc(safeUrl(i.url));
  const meta = [fmtDate(i.publishedAt), i.readTime ? `${i.readTime} min` : ''].filter(Boolean).join(' · ');
  const img = i.image
    ? `<img src="${esc(safeUrl(i.image))}" alt="" width="640" height="360" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
    : '';
  return (
    `<article class="card news-card">` +
    `<a class="news-cover${i.image ? '' : ' noimg'}" data-cat="${esc(i.category)}" href="${href}" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true">${img}</a>` +
    `<div class="news-body"><span class="news-cat">${esc(i.category)}</span>` +
    `<h3><a href="${href}" target="_blank" rel="noopener noreferrer">${esc(i.title)}</a></h3>` +
    (i.excerpt ? `<p class="news-excerpt">${esc(i.excerpt)}</p>` : '') +
    `</div><div class="news-meta"><span>${esc(i.source)}</span><span>${esc(meta)}</span></div></article>`
  );
}

/** Garantiza una tarjeta por categoría y en orden fijo, rellenando huecos con la selección curada. */
function complete(items: NewsItem[]): NewsItem[] {
  return ORDER.map((c) => items.find((i) => i.category === c) ?? FALLBACK[c]);
}

function render(grid: HTMLElement, items: NewsItem[]): void {
  grid.innerHTML = complete(items).map(card).join('');
  grid.setAttribute('aria-busy', 'false');
}

async function load(): Promise<NewsItem[]> {
  const res = await fetch('/api/news', { signal: AbortSignal.timeout(9000), headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as Partial<Payload>;
  const items = (data.items ?? []).filter((i) => i && typeof i.title === 'string' && typeof i.url === 'string' && ORDER.includes(i.category));
  if (items.length === 0) throw new Error('Respuesta vacía');
  return items;
}

export async function initRadar(): Promise<void> {
  const grid = document.getElementById('news-grid');
  if (!grid) return;

  // Si una portada no carga, la tarjeta conserva su cabecera con degradado en lugar de un hueco roto.
  grid.addEventListener('error', (e) => {
    const img = e.target;
    if (img instanceof HTMLImageElement) {
      img.parentElement?.classList.add('noimg');
      img.remove();
    }
  }, true);

  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as { ts: number; data: NewsItem[] } | null;
    if (cached && Date.now() - cached.ts < CACHE_TTL) return render(grid, cached.data);
  } catch {
    /* caché ilegible: seguimos a red */
  }

  try {
    const items = await load();
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: items })); } catch { /* sin cuota */ }
    render(grid, items);
  } catch (err) {
    console.warn('[radar] /api/news no disponible, se muestra la selección curada:', err);
    render(grid, []);
  }
}
