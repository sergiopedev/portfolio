import { test } from 'node:test';
import assert from 'node:assert/strict';
import motosData from '../../../data/motos.json' with { type: 'json' };
import {
  ANSWERS, MAX_QUESTIONS, aliveCount, answerQuestion, askedCount, buildQuestions, candidates, certainty, infoGain,
  newGame, nextQuestion, rejectMoto, shouldGuess, undo, type Answer, type Game, type Moto,
} from './index.ts';

const M = motosData as unknown as Moto[];
const Q = buildQuestions(M);
const TIPOS = ['Naked', 'Deportiva', 'Trail/Adventure', 'Custom/Cruiser', 'Scooter', 'Enduro/Cross', 'Touring', 'Café Racer', 'Neo-retro', 'Supermotard', 'Trial'];
// Muestra determinista (1 de cada 4) para que los tests de simulación sean rápidos.
const SAMPLE = M.filter((_, i) => i % 4 === 0);

test('dataset: catálogo grande, completo y coherente', () => {
  assert.ok(M.length >= 300, `hay ${M.length}`);
  assert.ok(new Set(M.map((m) => m.marca)).size >= 25, 'pocas marcas');
  assert.equal(new Set(M.map((m) => m.id)).size, M.length, 'ids únicos');
  assert.equal(new Set(M.map((m) => m.nombre)).size, M.length, 'nombres únicos');
  for (const t of TIPOS) assert.ok(M.filter((m) => m.tipo === t).length >= 4, `pocas motos de ${t}`);
  for (const m of M) {
    assert.ok(TIPOS.includes(m.tipo), `${m.id}: tipo ${m.tipo}`);
    assert.ok(Number.isInteger(m.cilindrada_cc) && m.cilindrada_cc >= 0 && m.cilindrada_cc <= 2600, `${m.id}: cc`);
    assert.equal(typeof m.carnet_a2, 'boolean');
    assert.ok([0, 1, 2, 3, 4, 6].includes(m.cilindros), `${m.id}: cilindros`);
    assert.ok(['líquida', 'aire', 'mixta', 'eléctrica'].includes(m.refrigeracion), `${m.id}: refrigeración`);
    assert.equal(m.refrigeracion === 'eléctrica', m.cilindros === 0, `${m.id}: eléctrica ⇔ 0 cilindros`);
    assert.ok(m.anio_aprox >= 1960 && m.anio_aprox <= 2026, `${m.id}: año`);
    assert.ok(Number.isInteger(m.potencia_cv) && m.potencia_cv >= 1 && m.potencia_cv <= 260, `${m.id}: potencia`);
    assert.ok(m.nombre.startsWith(m.marca), `${m.id}: el nombre empieza por la marca`);
    assert.ok(m.imagen_url === null || m.imagen_url.startsWith('https://'));
    if (m.potencia_cv <= 35 && m.tipo !== 'Enduro/Cross' && m.tipo !== 'Trial') assert.equal(m.carnet_a2, true, `${m.id}: ≤35 CV cabe en A2`);
  }
});

test('preguntas: todas separan el dataset y no se repiten', () => {
  assert.ok(Q.length >= 60);
  assert.equal(new Set(Q.map((q) => q.id)).size, Q.length);
  for (const q of Q) {
    const hits = M.filter(q.test).length;
    assert.ok(hits > 0 && hits < M.length, q.id);
  }
});

test('la primera pregunta divide a las candidatas casi 50 / 50', () => {
  const g = newGame(M, Q);
  const nq = nextQuestion(g);
  assert.ok(nq);
  const frac = M.filter(nq.question.test).length / M.length;
  assert.ok(frac >= 0.3 && frac <= 0.7, `${nq.question.id} reparte ${(frac * 100).toFixed(0)}%`);
  // y es la de mayor ganancia de información
  for (const q of Q) assert.ok(infoGain(g, q) <= nq.gain + 1e-9);
});

function play(target: Moto, answerFor: (truth: boolean, n: number) => Answer): { game: Game; ok: boolean; n: number } {
  let g = newGame(M, Q);
  while (!shouldGuess(g)) {
    const nq = nextQuestion(g);
    if (!nq) break;
    g = answerQuestion(g, nq.question.id, answerFor(nq.question.test(target), askedCount(g)));
  }
  return { game: g, ok: candidates(g)[0]?.moto.id === target.id, n: askedCount(g) };
}
const perfect = (t: boolean): Answer => (t ? 'yes' : 'no');

const rate = (fn: (m: Moto) => { ok: boolean; n: number; top3: boolean }): { acc: number; top3: number; avg: number; max: number } => {
  const r = SAMPLE.map(fn);
  return {
    acc: r.filter((x) => x.ok).length / r.length,
    top3: r.filter((x) => x.top3).length / r.length,
    avg: r.reduce((a, b) => a + b.n, 0) / r.length,
    max: Math.max(...r.map((x) => x.n)),
  };
};
const run = (m: Moto, f: (t: boolean, n: number) => Answer) => {
  const r = play(m, f);
  return { ...r, top3: candidates(r.game).slice(0, 3).some((c) => c.moto.id === m.id) };
};

test('simulación (400+ motos): respuestas perfectas, pocas preguntas y casi siempre acierta', () => {
  const r = rate((m) => run(m, perfect));
  assert.ok(r.acc >= 0.92, `top1 ${(r.acc * 100).toFixed(1)}%`);
  assert.ok(r.top3 >= 0.99, `top3 ${(r.top3 * 100).toFixed(1)}%`);
  assert.ok(r.avg <= 12, `media ${r.avg}`);
  assert.ok(r.max <= 16, `máx ${r.max}`);
});

test('simulación: "probablemente" y "no lo sé" no impiden converger', () => {
  const soft = rate((m) => run(m, (t) => (t ? 'probably-yes' : 'probably-no')));
  assert.ok(soft.top3 >= 0.98 && soft.acc >= 0.9, `probablemente: ${soft.acc} / ${soft.top3}`);
  const unk = rate((m) => run(m, (t, n) => (n % 3 === 2 ? 'unknown' : perfect(t))));
  assert.ok(unk.top3 >= 0.97, `no lo sé: ${unk.top3}`);
});

test('simulación: tolera un fallo del usuario (sí↔no) en cualquier momento', () => {
  for (const k of [0, 2, 4, 6]) {
    const r = rate((m) => run(m, (t, n) => (n === k ? perfect(!t) : perfect(t))));
    assert.ok(r.top3 >= 0.96, `fallo en pregunta ${k + 1}: top3 ${(r.top3 * 100).toFixed(1)}%`);
    assert.ok(r.acc >= 0.82, `fallo en pregunta ${k + 1}: top1 ${(r.acc * 100).toFixed(1)}%`);
    assert.ok(r.max <= MAX_QUESTIONS);
  }
});

test('estado: puro, sin NaN, "no lo sé" no cambia las proporciones y deshacer restaura', () => {
  const g0 = newGame(M, Q);
  const q1 = nextQuestion(g0)!.question.id;
  const g1 = answerQuestion(g0, q1, 'yes');
  assert.equal(g0.events.length, 0);
  assert.equal(g1.events.length, 1);
  assert.deepEqual(undo(g1).weights, g0.weights);
  const gu = answerQuestion(g0, q1, 'unknown');
  const p0 = candidates(g0).map((c) => c.p);
  const pu = candidates(gu).map((c) => c.p);
  p0.forEach((p, i) => assert.ok(Math.abs(p - (pu[i] ?? 0)) < 1e-12));
  for (const a of ANSWERS) assert.ok(candidates(answerQuestion(g0, q1, a)).every((c) => Number.isFinite(c.p) && c.p >= 0));
  assert.ok(Math.abs(candidates(g1).reduce((s, c) => s + c.p, 0) - 1) < 1e-9);
  assert.ok(certainty(g1) > certainty(g0));
  assert.ok(aliveCount(g0) === M.length);
  assert.equal(shouldGuess(g0), false);
});

test('rechazar una moto la saca de las candidatas y deshacer la recupera', () => {
  const { game } = play(M[0]!, perfect);
  const top = candidates(game)[0]!.moto;
  const rej = rejectMoto(game, top.id);
  assert.ok(!candidates(rej).some((c) => c.moto.id === top.id));
  assert.ok(candidates(undo(rej)).some((c) => c.moto.id === top.id));
  assert.ok(Math.abs(candidates(rej).reduce((s, c) => s + c.p, 0) - 1) < 1e-9);
});
