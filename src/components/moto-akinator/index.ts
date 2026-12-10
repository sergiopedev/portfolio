import { IslandElement, barHTML, defineOnce } from '../../lib/island-element';
import motosData from '../../data/motos.json';
import {
  ALIVE_REL, aliveCount, answerQuestion, askedCount, buildQuestions, candidates, certainty, newGame, nextQuestion, rejectMoto,
  shouldGuess, undo, type Answer, type Game, type Moto,
} from './engine/index.ts';
import { bikeSvg } from './silhouettes.ts';
import { STYLES } from './styles.ts';

const MOTOS = motosData as readonly Moto[];
const QUESTIONS = buildQuestions(MOTOS);

const ANSWER_LABEL: Record<Answer, string> = {
  yes: 'Sí', 'probably-yes': 'Probablemente sí', unknown: 'No lo sé', 'probably-no': 'Probablemente no', no: 'No',
};
const KEY_TO_ANSWER: Record<string, Answer> = { '1': 'yes', '2': 'probably-yes', '3': 'unknown', '4': 'probably-no', '5': 'no' };

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ESC[c] ?? c);
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const pct = (p: number): string => (p > 0 && p < 0.01 ? '<1%' : `${Math.round(p * 100)}%`);
const reduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type View = 'intro' | 'ask' | 'guess' | 'top3';

class MotoAkinator extends IslandElement {
  private game: Game = newGame(MOTOS, QUESTIONS);
  private view: View = 'intro';
  private currentQ: string | null = null;
  private skipGuessOnce = false;
  private built = false;

  constructor() {
    super(STYLES);
  }

  private q = <T extends HTMLElement>(sel: string): T => {
    const el = this.root.querySelector<T>(sel);
    if (!el) throw new Error(`moto-akinator: falta ${sel}`);
    return el;
  };

  protected render(): void {
    if (this.built) return;
    this.built = true;
    if (!this.hasAttribute('tabindex')) this.tabIndex = -1;

    this.root.innerHTML = `
      <div class="shell"><section class="aki" aria-label="Akinator de motos">
        ${barHTML('Akinator de motos')}

        <div class="view intro" data-view="intro">
          <h4>Piensa en una moto y la adivino</h4>
          <p>Conozco ${MOTOS.length} modelos de ${new Set(MOTOS.map((m) => m.marca)).size} marcas, de las más vendidas en España y del mercado de segunda mano. Te haré unas pocas preguntas. Puedes responder con matices (“probablemente sí”) y, si te equivocas, el sistema lo tolera en lugar de descartar la moto de golpe.</p>
          <ul class="tags" aria-label="Categorías"><li class="tag">Naked</li><li class="tag">Deportiva</li><li class="tag">Trail / Adventure</li><li class="tag">Custom / Cruiser</li><li class="tag">Scooter</li><li class="tag">Enduro / Cross</li><li class="tag">Touring</li><li class="tag">Café Racer</li><li class="tag">Neo-retro</li><li class="tag">Supermotard</li><li class="tag">Trial</li></ul>
          <button type="button" class="btn primary" data-act="start">Empezar</button>
        </div>

        <div class="view ask" data-view="ask" hidden>
          <div class="meter">
            <div class="meter-top"><span>Nivel de certeza</span><b id="pct">0%</b></div>
            <div class="track" role="progressbar" aria-label="Nivel de certeza" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="fill"></i></div>
          </div>
          <p class="qnum" id="qnum"></p>
          <h4 class="question" id="question" aria-live="polite"></h4>
          <div class="answers" role="group" aria-label="Respuestas">
            ${(Object.keys(KEY_TO_ANSWER) as string[]).map((k) => { const a = KEY_TO_ANSWER[k] as Answer; return `<button type="button" class="ans" data-a="${a}"><span>${ANSWER_LABEL[a]}</span><kbd>${k}</kbd></button>`; }).join('')}
          </div>
          <div class="row">
            <button type="button" class="btn ghost" data-act="back" id="back">← Atrás</button>
            <button type="button" class="btn ghost" data-act="restart">Reiniciar</button>
            <span class="hint">Atajos: 1–5 para responder, Retroceso para volver.</span>
          </div>
          <details class="cands" id="cands">
            <summary><span>Ver motos candidatas restantes (<span id="ncand">${MOTOS.length}</span>)</span></summary>
            <ol id="clist"></ol>
          </details>
        </div>

        <div class="view guess" data-view="guess" hidden>
          <div class="result" id="guess"></div>
          <p class="win" id="win" hidden></p>
          <div class="actions" id="guess-actions"></div>
        </div>

        <div class="view top3" data-view="top3" hidden>
          <div>
            <h4>Vaya, entonces puede ser una de estas</h4>
            <p class="muted" id="top3-note">Ordenadas por probabilidad según tus respuestas.</p>
          </div>
          <div class="picks" id="picks"></div>
          <div class="actions">
            <button type="button" class="btn" data-act="more" id="more">Seguir preguntando</button>
            <button type="button" class="btn ghost" data-act="restart">Reiniciar</button>
          </div>
        </div>
      </section></div>`;

    this.root.addEventListener('click', (e) => {
      const t = e.target instanceof Element ? e.target : null;
      const ans = t?.closest<HTMLElement>('[data-a]')?.dataset['a'] as Answer | undefined;
      if (ans) return this.answer(ans);
      const act = t?.closest<HTMLElement>('[data-act]')?.dataset['act'];
      if (act) this.act(act, t?.closest<HTMLElement>('[data-id]')?.dataset['id']);
    });
    this.root.addEventListener('toggle', () => this.renderCandidates(), true);
    this.addEventListener('keydown', this.onKey);
  }

  // ---------- entrada ----------
  private readonly onKey = (e: KeyboardEvent): void => {
    if (this.view !== 'ask' || e.ctrlKey || e.metaKey || e.altKey) return;
    const a = KEY_TO_ANSWER[e.key];
    if (a) {
      e.preventDefault();
      this.answer(a);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      this.act('back');
    }
  };

  private act(name: string, id?: string): void {
    switch (name) {
      case 'start':
      case 'restart':
        this.game = newGame(MOTOS, QUESTIONS);
        this.skipGuessOnce = false;
        this.advance(true);
        break;
      case 'back':
        if (this.game.events.length > 0) {
          this.game = undo(this.game);
          this.skipGuessOnce = false;
          this.showAsk(true);
        }
        break;
      case 'notit': {
        const top = candidates(this.game)[0];
        if (top) this.game = rejectMoto(this.game, top.moto.id);
        this.showTop3();
        break;
      }
      case 'more':
        this.skipGuessOnce = true;
        this.advance(false);
        break;
      case 'confirm': {
        const moto = MOTOS.find((m) => m.id === id) ?? candidates(this.game)[0]?.moto;
        if (moto) this.showGuess(moto, true);
        break;
      }
    }
  }

  private answer(a: Answer): void {
    if (!this.currentQ) return;
    this.game = answerQuestion(this.game, this.currentQ, a);
    this.skipGuessOnce = false;
    this.advance(false);
  }

  /** Decide si seguimos preguntando o ya toca arriesgar una respuesta. */
  private advance(fresh: boolean): void {
    if (!this.skipGuessOnce && shouldGuess(this.game) && this.game.events.length > 0) {
      const top = candidates(this.game)[0];
      if (top) return this.showGuess(top.moto, false);
    }
    this.showAsk(fresh);
  }

  // ---------- vistas ----------
  private setView(v: View): void {
    this.view = v;
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-view]')) {
      const on = el.dataset['view'] === v;
      el.hidden = !on;
      if (on && !reduced() && typeof el.animate === 'function') {
        el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.7,.2,1)' });
      }
    }
  }

  private showAsk(animateQuestion: boolean): void {
    const nq = nextQuestion(this.game);
    if (!nq) return this.showTop3(); // sin preguntas útiles: mostramos las mejores candidatas
    this.currentQ = nq.question.id;
    const wasAsk = this.view === 'ask';
    this.setView('ask');

    const question = this.q<HTMLElement>('#question');
    question.textContent = nq.question.text;
    if ((wasAsk || animateQuestion) && !reduced() && typeof question.animate === 'function') {
      question.animate([{ opacity: 0, transform: 'translateX(18px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }
    this.q<HTMLElement>('#qnum').textContent = `Pregunta ${askedCount(this.game) + 1}`;
    const c = Math.round(certainty(this.game) * 100);
    this.q<HTMLElement>('#pct').textContent = `${c}%`;
    this.q<HTMLElement>('#fill').style.width = `${c}%`;
    this.q<HTMLElement>('.track').setAttribute('aria-valuenow', String(c));
    this.q<HTMLButtonElement>('#back').disabled = this.game.events.length === 0;
    this.q<HTMLElement>('#ncand').textContent = String(aliveCount(this.game));
    this.renderCandidates();
    if (!wasAsk) this.q<HTMLButtonElement>('.ans').focus({ preventScroll: true });
  }

  private renderCandidates(): void {
    const details = this.q<HTMLDetailsElement>('#cands');
    if (!details.open) return;
    const all = candidates(this.game);
    const max = all[0]?.p ?? 1;
    const alive = all.filter((c) => c.p >= max * ALIVE_REL);
    const list = alive.slice(0, 60);
    const rest = alive.length - list.length;
    this.q<HTMLElement>('#clist').innerHTML =
      list.map((c) => `<li><i style="width:${((c.p / max) * 100).toFixed(1)}%"></i><span>${esc(c.moto.nombre)}</span><span class="pc">${pct(c.p)}</span></li>`).join('') +
      (rest > 0 ? `<li class="more"><span>… y ${rest} más</span></li>` : '');
  }

  private ficha(m: Moto): string {
    const rows: [string, string][] = [
      ['Tipo', m.tipo.replace('/', ' / ')],
      ['Cilindrada', m.cilindrada_cc === 0 ? '—' : `${m.cilindrada_cc} cc`],
      ['Potencia', `${m.potencia_cv} CV (aprox.)`],
      ['Cilindros', m.cilindros === 0 ? 'Motor eléctrico' : String(m.cilindros)],
      ['Refrigeración', cap(m.refrigeracion)],
      ['Carnet A2', m.carnet_a2 ? 'Sí' : 'No'],
      ['Marca de', m.pais_origen],
      ['Año aprox.', String(m.anio_aprox)],
      ['Uso principal', cap(m.uso_principal)],
    ];
    return `<dl class="ficha">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  }

  private bike(m: Moto): string {
    return m.imagen_url ? `<img src="${esc(m.imagen_url)}" alt="${esc(m.nombre)}" loading="lazy">` : bikeSvg(m.tipo, m.nombre);
  }

  private showGuess(m: Moto, confirmed: boolean): void {
    const n = askedCount(this.game);
    const all = candidates(this.game);
    const conf = Math.round((all.find((c) => c.moto.id === m.id)?.p ?? 0) * 100);
    const top = all[0]?.p ?? 0;
    const twins = all.filter((c) => c.moto.id !== m.id && c.p >= top * 0.5).slice(0, 3);
    this.q<HTMLElement>('#guess').innerHTML =
      `<div class="bike">${this.bike(m)}</div>` +
      `<div><p class="eyebrow">${confirmed ? 'LA MOTO ES…' : 'CREO QUE ES…'}</p>` +
      `<h4 class="name" id="name" tabindex="-1">${esc(m.nombre)}</h4>` +
      `<p class="muted">${esc(m.marca)} · ${esc(m.tipo.replace('/', ' / '))}${confirmed ? '' : ` · certeza ${conf}%`}</p>` +
      (twins.length && !confirmed ? `<p class="muted twins">Con tus respuestas también podría ser: ${twins.map((c) => esc(c.moto.nombre)).join(', ')}.</p>` : '') +
      `${this.ficha(m)}</div>`;
    const win = this.q<HTMLElement>('#win');
    win.hidden = !confirmed;
    win.textContent = `¡Adivinada en ${n} ${n === 1 ? 'pregunta' : 'preguntas'}! Otra para el garaje.`;
    this.q<HTMLElement>('#guess-actions').innerHTML = confirmed
      ? `<button type="button" class="btn primary" data-act="restart">Jugar otra vez</button>`
      : `<button type="button" class="btn primary" data-act="confirm" data-id="${esc(m.id)}">Sí, era esa</button>` +
        `<button type="button" class="btn" data-act="notit">No era esa → ver top 3</button>` +
        `<button type="button" class="btn ghost" data-act="back">← Atrás</button>`;
    this.setView('guess');
    this.q<HTMLElement>('#name').focus({ preventScroll: true });
  }

  private showTop3(): void {
    const top = candidates(this.game).slice(0, 3);
    this.q<HTMLElement>('#picks').innerHTML = top
      .map((c) =>
        `<div class="pick" data-id="${esc(c.moto.id)}"><div class="bike">${this.bike(c.moto)}</div>` +
        `<div><b>${esc(c.moto.nombre)}</b><small>${esc(c.moto.tipo.replace('/', ' / '))} · ${c.moto.cilindrada_cc} cc · ${pct(c.p)}</small></div>` +
        `<button type="button" class="btn" data-act="confirm">Es esta</button></div>`)
      .join('');
    const more = this.q<HTMLButtonElement>('#more');
    const hasMore = nextQuestion(this.game) !== null;
    more.disabled = !hasMore;
    this.q<HTMLElement>('#top3-note').textContent = hasMore
      ? 'Ordenadas por probabilidad según tus respuestas. Si ninguna lo es, puedo seguir preguntando.'
      : `Ya no tengo preguntas útiles que hacer. Si ninguna lo es, esa moto no está entre las ${MOTOS.length} que conozco.`;
    this.setView('top3');
    this.q<HTMLButtonElement>('.pick .btn').focus({ preventScroll: true });
  }
}

defineOnce('moto-akinator', MotoAkinator);
