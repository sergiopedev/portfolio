import { IslandElement, barHTML, defineOnce } from '../../lib/island-element';
import { solveExpression, type Solution } from './engine/index.ts';
import { EMPTY, apply, display, keyToAction, type Action, type ExprState } from './expression.ts';
import { Board } from './board.ts';
import { Player } from './player.ts';
import { STYLES } from './styles.ts';

const EXAMPLES: { label: string; expr: ExprState }[] = [
  { label: '47 + 38', expr: { a: '47', op: 'add', b: '38' } },
  { label: '83 − 47', expr: { a: '83', op: 'sub', b: '47' } },
  { label: '3,25 × 1,2', expr: { a: '3,25', op: 'mul', b: '1,2' } },
  { label: '784 ÷ 12', expr: { a: '784', op: 'div', b: '12' } },
  { label: '5 ÷ 8', expr: { a: '5', op: 'div', b: '8' } },
  { label: '√529', expr: { a: '529', op: 'sqrt', b: '' } },
  { label: '−5 + 3', expr: { a: '-5', op: 'add', b: '3' } },
  { label: '7 ÷ 0', expr: { a: '7', op: 'div', b: '0' } },
];

const KEYS: { k: string; label: string; cls?: string; aria?: string }[] = [
  { k: 'Escape', label: 'C', aria: 'Borrar todo' },
  { k: 'Backspace', label: '⌫', aria: 'Borrar último' },
  { k: '√', label: '√', cls: 'op', aria: 'Raíz cuadrada' },
  { k: '/', label: '÷', cls: 'op', aria: 'Dividir' },
  { k: '7', label: '7' }, { k: '8', label: '8' }, { k: '9', label: '9' },
  { k: '*', label: '×', cls: 'op', aria: 'Multiplicar' },
  { k: '4', label: '4' }, { k: '5', label: '5' }, { k: '6', label: '6' },
  { k: '-', label: '−', cls: 'op', aria: 'Restar' },
  { k: '1', label: '1' }, { k: '2', label: '2' }, { k: '3', label: '3' },
  { k: '+', label: '+', cls: 'op', aria: 'Sumar' },
  { k: '0', label: '0', cls: 'wide' },
  { k: ',', label: ',', aria: 'Coma decimal' },
  { k: 'Enter', label: '=', cls: 'eq', aria: 'Resolver' },
];

const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg>',
  restart: '<svg class="st" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v5h5"/></svg>',
};

const reduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

class VisualCalculator extends IslandElement {
  private expr: ExprState = EMPTY;
  private solution: Solution | null = null;
  private board!: Board;
  private readonly player = new Player((animate) => this.sync(animate));
  private built = false;

  private $display!: HTMLElement;
  private $result!: HTMLElement;
  private $explain!: HTMLElement;
  private $count!: HTMLElement;
  private $scrub!: HTMLInputElement;
  private $prev!: HTMLButtonElement;
  private $next!: HTMLButtonElement;
  private $play!: HTMLButtonElement;
  private $restart!: HTMLButtonElement;
  private $speed!: HTMLSelectElement;

  constructor() {
    super(STYLES);
  }

  protected render(): void {
    if (this.built) return;
    this.built = true;
    if (!this.hasAttribute('tabindex')) this.tabIndex = -1;

    this.root.innerHTML = `
      <div class="shell"><section class="calc" aria-label="Calculadora visual paso a paso">
        ${barHTML('Calculadora visual paso a paso')}
        <div class="input">
          <output class="display ph" id="display">0</output>
          <p class="result" id="result" aria-live="polite"></p>
          <div class="keys" role="group" aria-label="Teclado de la calculadora">
            ${KEYS.map((k) => `<button type="button" class="key ${k.cls ?? ''}" data-key="${k.k}"${k.aria ? ` aria-label="${k.aria}"` : ''}>${k.label}</button>`).join('')}
          </div>
          <p class="hint">También puedes usar el teclado: cifras, + − × ÷, coma, R para √, Intro para resolver y Esc para borrar.</p>
          <div class="chips" role="group" aria-label="Ejemplos">
            ${EXAMPLES.map((e, i) => `<button type="button" class="chip" data-ex="${i}">${e.label}</button>`).join('')}
          </div>
        </div>
        <div class="stage">
          <div class="viewport" id="viewport" tabindex="0" role="region" aria-label="Pizarra con la operación"><div class="grid" id="grid" aria-hidden="true"></div></div>
          <p class="explain" id="explain" role="status"></p>
          <div class="controls" role="group" aria-label="Controles de reproducción">
            <button type="button" class="ctl" id="restart" aria-label="Reiniciar" title="Reiniciar">${ICON.restart}</button>
            <button type="button" class="ctl" id="prev" aria-label="Paso anterior" title="Paso anterior (←)">${ICON.prev}</button>
            <button type="button" class="ctl play" id="play" aria-label="Reproducir" title="Reproducir / pausa (espacio)">${ICON.play}</button>
            <button type="button" class="ctl" id="next" aria-label="Paso siguiente" title="Paso siguiente (→)">${ICON.next}</button>
            <input class="scrub" id="scrub" type="range" min="0" max="0" value="0" aria-label="Paso actual">
            <span class="count" id="count"></span>
            <select class="speed" id="speed" aria-label="Velocidad">
              <option value="0.5">0.5x</option><option value="1" selected>1x</option><option value="2">2x</option>
            </select>
          </div>
        </div>
      </section></div>`;

    const q = <T extends HTMLElement>(sel: string): T => {
      const el = this.root.querySelector<T>(sel);
      if (!el) throw new Error(`visual-calculator: falta ${sel}`);
      return el;
    };
    this.$display = q('#display');
    this.$result = q('#result');
    this.$explain = q('#explain');
    this.$count = q('#count');
    this.$scrub = q('#scrub');
    this.$prev = q('#prev');
    this.$next = q('#next');
    this.$play = q('#play');
    this.$restart = q('#restart');
    this.$speed = q('#speed');
    this.board = new Board(q('#viewport'), q('#grid'));

    this.root.addEventListener('click', (e) => {
      const t = e.target instanceof Element ? e.target : null;
      const key = t?.closest<HTMLElement>('[data-key]')?.dataset.key;
      if (key) {
        const act = keyToAction(key);
        if (act) this.press(act);
        return;
      }
      const ex = t?.closest<HTMLElement>('[data-ex]')?.dataset.ex;
      const sample = ex === undefined ? undefined : EXAMPLES[Number(ex)];
      if (sample) {
        this.expr = sample.expr;
        this.renderDisplay();
        this.solve(true);
      }
    });
    this.$restart.addEventListener('click', () => this.player.restart());
    this.$prev.addEventListener('click', () => this.player.prev());
    this.$next.addEventListener('click', () => this.player.next());
    this.$play.addEventListener('click', () => this.player.toggle());
    this.$scrub.addEventListener('input', () => this.player.goto(Number(this.$scrub.value)));
    this.$speed.addEventListener('change', () => this.player.setSpeed(Number(this.$speed.value)));
    this.addEventListener('keydown', this.onKey);

    this.expr = EXAMPLES[0]?.expr ?? EMPTY;
    this.renderDisplay();
    this.solve(false);
  }

  protected override teardown(): void {
    this.player.pause(false);
  }

  protected override onClose(): void {
    this.player.pause();
  }

  // ---------- entrada ----------
  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const origin = e.composedPath()[0];
    const el = origin instanceof HTMLElement ? origin : null;
    const tag = el?.tagName;
    const onControl = tag === 'BUTTON' || tag === 'SELECT' || tag === 'INPUT';
    const k = e.key;

    if (onControl && (k === 'Enter' || k === ' ')) return; // activación nativa del control
    if (k === ' ') {
      this.player.toggle();
      e.preventDefault();
      return;
    }
    if (k === 'ArrowRight' || k === 'ArrowLeft') {
      if (tag === 'INPUT' || tag === 'SELECT' || el?.id === 'viewport') return; // desplazamiento / valor nativos
      if (k === 'ArrowRight') this.player.next();
      else this.player.prev();
      e.preventDefault();
      return;
    }
    if (tag === 'SELECT') return;
    const act = keyToAction(k);
    if (!act) return;
    e.preventDefault();
    this.press(act);
  };

  private press(act: Action): void {
    if (act.t === 'eq') {
      this.solve(true);
      return;
    }
    this.expr = apply(this.expr, act);
    this.renderDisplay();
  }

  private renderDisplay(): void {
    const text = display(this.expr);
    this.$display.textContent = text === '' ? '0' : text;
    this.$display.classList.toggle('ph', text === '');
    this.$display.scrollLeft = this.$display.scrollWidth;
  }

  // ---------- resolver y reproducir ----------
  private solve(autoplay: boolean): void {
    const res = solveExpression(this.expr);
    if (!res.ok) {
      this.$explain.textContent = res.message;
      this.$explain.classList.add('error');
      return;
    }
    this.solution = res.solution;
    this.board.configure(res.solution);
    this.player.load(res.solution.steps);
    this.$scrub.max = String(this.player.last);
    this.sync(false);
    if (autoplay && !reduced() && res.solution.steps.length > 1) this.player.play();
  }

  private sync(animate: boolean): void {
    const sol = this.solution;
    const step = sol?.steps[this.player.index];
    if (!sol || !step) return;
    const { index, last, playing } = this.player;

    this.board.render(step, animate, this.player.speed);
    this.$explain.textContent = step.text;
    this.$explain.classList.toggle('error', sol.status === 'error');
    this.$count.textContent = `Paso ${index + 1} de ${last + 1}`;
    this.$scrub.value = String(index);
    this.$prev.disabled = index === 0;
    this.$restart.disabled = index === 0;
    this.$next.disabled = index === last;

    const label = playing ? 'Pausa' : index >= last && last > 0 ? 'Repetir' : 'Reproducir';
    this.$play.innerHTML = playing ? ICON.pause : ICON.play;
    this.$play.setAttribute('aria-label', label);
    this.$play.disabled = last === 0;

    this.$result.textContent = index === last && sol.status === 'ok' ? `${sol.approximate ? '≈' : '='} ${sol.result}` : '';
  }
}

defineOnce('visual-calculator', VisualCalculator);
