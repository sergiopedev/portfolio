/**
 * Islas de carga diferida.
 *
 * Marcado esperado:
 *   <article data-island="visual-calculator">
 *     <div data-stage><div data-preview> ... <button data-start> ... <p data-status></p></div></div>
 *   </article>
 *
 * - IntersectionObserver: PRECARGA el chunk cuando la isla está cerca del viewport.
 * - Botón "Iniciar demo en vivo": MONTA el Web Component (el nombre de la isla es la etiqueta).
 * - Evento `island:close` (botón Cerrar de la demo): oculta la demo, restaura la vista previa
 *   pequeña y conserva la instancia, así que al volver se recupera el estado.
 */
export type IslandLoader = () => Promise<unknown>;
export type IslandRegistry = Record<string, IslandLoader>;

const loads = new Map<string, Promise<unknown>>();
const mounted = new WeakMap<HTMLElement, { el: HTMLElement; preview: HTMLElement }>();

const reduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function load(name: string, registry: IslandRegistry): Promise<unknown> {
  const cached = loads.get(name);
  if (cached) return cached;
  const loader = registry[name];
  if (!loader) return Promise.reject(new Error(`Isla desconocida: ${name}`));
  const p = loader();
  loads.set(name, p);
  p.catch(() => loads.delete(name)); // permite reintentar tras un fallo de red
  return p;
}

async function mount(host: HTMLElement, name: string, registry: IslandRegistry): Promise<void> {
  const state = host.dataset.state;
  if (state === 'loading' || state === 'ready') return;

  const existing = mounted.get(host);
  if (state === 'closed' && existing) {
    existing.preview.remove();
    existing.el.hidden = false;
    host.dataset.state = 'ready';
    existing.el.focus({ preventScroll: true });
    return;
  }

  const preview = host.querySelector<HTMLElement>('[data-preview]');
  const button = host.querySelector<HTMLButtonElement>('[data-start]');
  const status = host.querySelector<HTMLElement>('[data-status]');
  if (!preview) return;

  host.dataset.state = 'loading';
  if (button) button.disabled = true;
  if (status) status.textContent = 'Cargando demo…';

  try {
    await load(name, registry);
    const el = document.createElement(name);
    el.tabIndex = -1;
    preview.replaceWith(el);
    mounted.set(host, { el, preview });
    host.dataset.state = 'ready';
    el.focus({ preventScroll: true }); // el botón desaparece: movemos el foco a la demo
  } catch {
    host.dataset.state = 'error';
    if (button) {
      button.disabled = false;
      button.textContent = 'Reintentar';
    }
    if (status) status.textContent = 'No se pudo cargar la demo. Comprueba tu conexión e inténtalo de nuevo.';
  }
}

function close(host: HTMLElement): void {
  const m = mounted.get(host);
  if (!m || host.dataset.state !== 'ready') return;
  m.el.hidden = true;
  m.el.before(m.preview);
  host.dataset.state = 'closed';
  const button = m.preview.querySelector<HTMLButtonElement>('[data-start]');
  const status = m.preview.querySelector<HTMLElement>('[data-status]');
  if (button) {
    button.disabled = false;
    button.textContent = 'Volver a la demo';
  }
  if (status) status.textContent = 'Tu sesión se conserva mientras no recargues la página.';
  host.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
  button?.focus({ preventScroll: true });
}

export function initIslands(registry: IslandRegistry): void {
  const hosts = document.querySelectorAll<HTMLElement>('[data-island]');
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  const canPrefetch = 'IntersectionObserver' in window && !conn?.saveData;

  const observer = canPrefetch
    ? new IntersectionObserver(
        (entries, obs) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const name = (entry.target as HTMLElement).dataset.island;
            if (name) load(name, registry).catch(() => {});
            obs.unobserve(entry.target);
          }
        },
        { rootMargin: '300px 0px' },
      )
    : null;

  hosts.forEach((host) => {
    const name = host.dataset.island;
    if (!name || !(name in registry)) return;
    observer?.observe(host);
    host.querySelector('[data-start]')?.addEventListener('click', () => {
      void mount(host, name, registry);
    });
    host.addEventListener('island:close', () => close(host));
  });
}
