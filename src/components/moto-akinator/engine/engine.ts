import type { Answer, Candidate, Game, GameEvent, Moto, Question } from './types.ts';

export const ANSWERS: readonly Answer[] = ['yes', 'probably-yes', 'unknown', 'probably-no', 'no'];

/**
 * Modelo de respuesta del usuario: P(respuesta | la moto cumple / no cumple el atributo).
 * Es lo que da tolerancia a fallos: un "No" a una moto que sí cumple no la elimina,
 * solo multiplica su peso por 0,05/0,50 = 0,1, y las respuestas siguientes pueden recuperarla.
 */
export const CHANNEL: Readonly<Record<'yes' | 'no', Readonly<Record<Answer, number>>>> = {
  yes: { yes: 0.5, 'probably-yes': 0.27, unknown: 0.1, 'probably-no': 0.08, no: 0.05 },
  no: { yes: 0.05, 'probably-yes': 0.08, unknown: 0.1, 'probably-no': 0.27, no: 0.5 },
};

export const MIN_GAIN = 0.02; // nats: por debajo, otra pregunta casi no aporta
export const MAX_QUESTIONS = 25;
export const GUESS_AT = 0.8;
export const MIN_QUESTIONS = 3;
/** Una moto sigue "viva" mientras su peso sea al menos esta fracción del de la líder (≈ máx. 1-2 fallos). */
export const ALIVE_REL = 0.02;

const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);

const truthCache = new WeakMap<readonly Moto[], Map<string, Uint8Array>>();

/** Qué motos cumplen la pregunta (cacheado: con cientos de motos evita recalcular el predicado en cada turno). */
function truthOf(motos: readonly Moto[], q: Question): Uint8Array {
  let byQ = truthCache.get(motos);
  if (!byQ) truthCache.set(motos, (byQ = new Map()));
  let t = byQ.get(q.id);
  if (!t) byQ.set(q.id, (t = Uint8Array.from(motos, (m) => (q.test(m) ? 1 : 0))));
  return t;
}

export function replay(motos: readonly Moto[], questions: readonly Question[], events: readonly GameEvent[]): number[] {
  const byId = new Map(questions.map((q) => [q.id, q]));
  let w = motos.map(() => 1);
  for (const e of events) {
    if (e.t === 'reject') {
      w = w.map((x, i) => (motos[i]?.id === e.motoId ? 0 : x));
      continue;
    }
    const q = byId.get(e.qid);
    if (!q) continue;
    const truth = truthOf(motos, q);
    w = w.map((x, i) => x * CHANNEL[truth[i] ? 'yes' : 'no'][e.answer]);
    const top = Math.max(...w);
    if (top > 0) w = w.map((x) => x / top); // evita el underflow sin cambiar las proporciones
  }
  return w;
}

export function newGame(motos: readonly Moto[], questions: readonly Question[]): Game {
  return { motos, questions, events: [], weights: replay(motos, questions, []) };
}

const withEvents = (g: Game, events: readonly GameEvent[]): Game => ({ ...g, events, weights: replay(g.motos, g.questions, events) });

export const answerQuestion = (g: Game, qid: string, answer: Answer): Game => withEvents(g, [...g.events, { t: 'answer', qid, answer }]);
export const rejectMoto = (g: Game, motoId: string): Game => withEvents(g, [...g.events, { t: 'reject', motoId }]);

/** Deshace el último evento (respuesta o rechazo). */
export const undo = (g: Game): Game => (g.events.length === 0 ? g : withEvents(g, g.events.slice(0, -1)));

export const askedCount = (g: Game): number => g.events.filter((e) => e.t === 'answer').length;

/**
 * Ganancia de información esperada (nats) de hacer la pregunta `q` con el estado actual:
 * H(candidatas) − E[H(candidatas | respuesta)] con el modelo de respuesta CHANNEL.
 * Como las motos solo cumplen o no la pregunta, basta agregar dos grupos (Σw y Σw·ln w) y
 * evaluar las 5 respuestas en forma cerrada: O(N) por pregunta en lugar de O(5·N).
 */
export function infoGain(g: Game, q: Question): number {
  const w = g.weights;
  const truth = truthOf(g.motos, q);
  let ay = 0, by = 0, an = 0, bn = 0;
  for (let i = 0; i < w.length; i++) {
    const x = w[i] ?? 0;
    if (x <= 0) continue;
    const xl = x * Math.log(x);
    if (truth[i]) { ay += x; by += xl; } else { an += x; bn += xl; }
  }
  const s = ay + an;
  if (s <= 0) return 0;
  let expected = 0;
  for (const a of ANSWERS) {
    const cy = CHANNEL.yes[a];
    const cn = CHANNEL.no[a];
    const sum = cy * ay + cn * an;
    if (sum <= 0) continue;
    const sumLog = cy * (by + Math.log(cy) * ay) + cn * (bn + Math.log(cn) * an);
    expected += (sum / s) * (Math.log(sum) - sumLog / sum);
  }
  return Math.log(s) - (by + bn) / s - expected;
}

export interface NextQuestion { readonly question: Question; readonly gain: number }

/** Elige dinámicamente la pregunta que mejor divide a los candidatos (≈ 50 / 50 ponderado). */
export function nextQuestion(g: Game): NextQuestion | null {
  const asked = new Set(g.events.flatMap((e) => (e.t === 'answer' ? [e.qid] : [])));
  let best: NextQuestion | null = null;
  for (const q of g.questions) {
    if (asked.has(q.id)) continue;
    const gain = infoGain(g, q);
    if (!best || gain > best.gain + 1e-12) best = { question: q, gain };
  }
  return best && best.gain >= MIN_GAIN ? best : null;
}

/** Candidatas ordenadas por probabilidad. Excluye las rechazadas. */
export function candidates(g: Game): Candidate[] {
  const s = sum(g.weights);
  if (s <= 0) return [];
  return g.motos
    .map((moto, i) => ({ moto, p: (g.weights[i] ?? 0) / s }))
    .filter((c) => c.p > 0)
    .sort((a, b) => b.p - a.p);
}

export const certainty = (g: Game): number => candidates(g)[0]?.p ?? 0;
export function aliveCount(g: Game): number {
  const list = candidates(g);
  const top = list[0]?.p ?? 0;
  return list.filter((c) => c.p >= top * ALIVE_REL).length;
}

export function shouldGuess(g: Game): boolean {
  const n = askedCount(g);
  const c = certainty(g);
  if (candidates(g).length <= 1) return true;
  if (n >= MIN_QUESTIONS && c >= GUESS_AT) return true;
  return n >= MAX_QUESTIONS || nextQuestion(g) === null;
}
