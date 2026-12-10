/**
 * Clase base de las demos: Shadow DOM abierto + hoja de estilos adoptada.
 * Los tokens del portfolio (--bg, --card, --accent, --sans, --mono...) están
 * definidos en :root y las custom properties atraviesan el Shadow DOM, así
 * las demos heredan el diseño sin que sus estilos se filtren hacia fuera.
 */
const BASE_CSS = `
  :host{display:block;width:100%;color:var(--text);font:400 .95rem/1.6 var(--sans)}
  *,*::before,*::after{box-sizing:border-box}
  button{font:inherit;color:inherit}
  :focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:6px}
  @media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
  :host([hidden]){display:none}
  .bar{display:flex;align-items:center;justify-content:space-between;gap:1rem}
  .bar-title{font:500 .78rem var(--mono);color:var(--muted);letter-spacing:.04em}
  .bar-close{display:inline-flex;align-items:center;gap:.45rem;min-height:2.25rem;padding:0 .75rem;border:1px solid var(--line);
    border-radius:8px;background:transparent;cursor:pointer;font:400 .8rem var(--mono);color:var(--muted);transition:color .15s,border-color .15s}
  .bar-close:hover{color:var(--text);border-color:var(--line-hi)}
  .bar-close svg{width:.75rem;height:.75rem;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round}
`;

/** Cabecera común de las demos: título + botón para cerrarla (vuelve a la tarjeta pequeña). */
export const barHTML = (title: string): string =>
  `<header class="bar"><span class="bar-title">${title}</span>` +
  `<button type="button" class="bar-close" data-close aria-label="Cerrar demo (vuelve a la tarjeta)">` +
  `<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg>Cerrar</button></header>`;

export abstract class IslandElement extends HTMLElement {
  protected readonly root: ShadowRoot;

  constructor(styles = '') {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(BASE_CSS + styles);
    this.root.adoptedStyleSheets = [sheet];
    this.root.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('[data-close]')) this.requestClose();
    });
  }

  connectedCallback(): void {
    this.render();
  }

  disconnectedCallback(): void {
    this.teardown();
  }

  protected abstract render(): void;

  /** Liberar timers, listeners globales y animaciones. */
  protected teardown(): void {}

  /** Se llama justo antes de cerrar la demo (p. ej. para pausar una reproducción). */
  protected onClose(): void {}

  protected requestClose(): void {
    this.onClose();
    this.dispatchEvent(new CustomEvent('island:close', { bubbles: true, composed: true }));
  }
}

export function defineOnce(tag: string, ctor: CustomElementConstructor): void {
  if (!customElements.get(tag)) customElements.define(tag, ctor);
}
