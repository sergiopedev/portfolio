import type { Cell, EnterEffect, Line, Solution, Step } from './engine/index.ts';

const reduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Pizarra: reconcilia el DOM con cada `Step` usando los `id` de las celdas.
 * Las celdas nuevas se animan con la Web Animations API; las que persisten solo
 * cambian de clase (el resaltado se anima con una transición CSS).
 */
export class Board {
  private readonly nodes = new Map<string, HTMLElement>();

  constructor(
    private readonly viewport: HTMLElement,
    private readonly grid: HTMLElement,
  ) {}

  configure(sol: Solution): void {
    for (const n of this.nodes.values()) n.remove();
    this.nodes.clear();
    this.grid.style.setProperty('--cols', String(sol.cols));
    this.grid.style.setProperty('--rows', String(sol.rows));
    this.viewport.scrollLeft = 0;
  }

  render(step: Step, animate: boolean, speed: number): void {
    const seen = new Set<string>();
    for (const c of step.cells) {
      seen.add(c.id);
      this.drawCell(c, animate, speed);
    }
    for (const l of step.lines) {
      seen.add(l.id);
      this.drawLine(l, animate, speed);
    }
    for (const [id, el] of this.nodes) {
      if (!seen.has(id)) {
        el.remove();
        this.nodes.delete(id);
      }
    }
    this.reveal();
  }

  private node(id: string, tag: 'span' | 'div'): { el: HTMLElement; isNew: boolean } {
    const found = this.nodes.get(id);
    if (found) return { el: found, isNew: false };
    const el = document.createElement(tag);
    this.grid.append(el);
    this.nodes.set(id, el);
    return { el, isNew: true };
  }

  private drawCell(c: Cell, animate: boolean, speed: number): void {
    const { el, isNew } = this.node(c.id, 'span');
    el.className = ['c', `r-${c.role}`, c.active && 'active', c.dim && 'dim', c.comma && 'comma', c.tone === 1 && 't1']
      .filter(Boolean)
      .join(' ');
    if (el.textContent !== c.text) {
      el.textContent = c.text;
      if (!isNew && animate) this.animate(el, 'pop', speed, 0);
    }
    el.style.gridRow = String(c.row + 1);
    el.style.gridColumn = c.span && c.span > 1 ? `${c.col + 1} / span ${c.span}` : String(c.col + 1);
    if (isNew && animate) this.animate(el, c.enter ?? 'pop', speed, c.row);
  }

  private drawLine(l: Line, animate: boolean, speed: number): void {
    const { el, isNew } = this.node(l.id, 'div');
    el.className = `ln ${l.kind}`;
    el.style.gridRow = l.kind === 'left' ? `${l.row + 1} / span ${l.span}` : String(l.row + 1);
    el.style.gridColumn = l.kind === 'left' ? String(l.col + 1) : `${l.col + 1} / span ${l.span}`;
    if (isNew && animate) this.animate(el, l.kind === 'left' ? 'line-y' : 'line-x', speed, 0);
  }

  private animate(el: HTMLElement, kind: EnterEffect | 'line-x' | 'line-y', speed: number, row: number): void {
    if (typeof el.animate !== 'function' || reduced()) return;
    const base = kind === 'drop' ? 560 : kind === 'carry' ? 380 : 300;
    const duration = Math.max(110, base / speed);
    let frames: Keyframe[];
    switch (kind) {
      case 'drop':
        frames = [
          { opacity: 0, transform: `translateY(calc(var(--cell) * ${(-1.25 * Math.max(1, row)).toFixed(2)}))` },
          { opacity: 1, offset: 0.25 },
          { opacity: 1, transform: 'none' },
        ];
        break;
      case 'carry':
        frames = [{ opacity: 0, transform: 'translateY(-0.9em) scale(.7)' }, { opacity: 1, transform: 'none' }];
        break;
      case 'line-x':
        frames = [{ transform: 'scaleX(0)', transformOrigin: 'left' }, { transform: 'scaleX(1)', transformOrigin: 'left' }];
        break;
      case 'line-y':
        frames = [{ transform: 'scaleY(0)', transformOrigin: 'top' }, { transform: 'scaleY(1)', transformOrigin: 'top' }];
        break;
      default:
        frames = [{ opacity: 0, transform: 'translateY(.4em) scale(.8)' }, { opacity: 1, transform: 'none' }];
    }
    el.animate(frames, { duration, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
  }

  /** Si la celda activa queda fuera de la vista, desplaza suavemente la pizarra (solo en horizontal). */
  private reveal(): void {
    const active = this.grid.querySelector<HTMLElement>('.c.active');
    if (!active) return;
    const v = this.viewport.getBoundingClientRect();
    const a = active.getBoundingClientRect();
    if (a.left >= v.left + 8 && a.right <= v.right - 8) return;
    const delta = a.left + a.width / 2 - (v.left + v.width / 2);
    this.viewport.scrollBy({ left: delta, behavior: reduced() ? 'auto' : 'smooth' });
  }
}
