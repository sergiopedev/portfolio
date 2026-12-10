import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solveExpression } from './index.ts';
import type { Operation, Solution } from './types.ts';

// ---------- referencia independiente (BigInt, sin usar el motor) ----------
const rnd = (n: number): number => Math.floor(Math.random() * n);
function rndNum(maxInt: number, maxFrac: number, allowNeg: boolean): string {
  const il = 1 + rnd(maxInt);
  let s = String(1 + rnd(9)) + Array.from({ length: il - 1 }, () => rnd(10)).join('');
  if (rnd(6) === 0) s = '0';
  const fl = rnd(maxFrac + 1);
  if (fl) s += ',' + Array.from({ length: fl }, () => rnd(10)).join('');
  return (allowNeg && rnd(3) === 0 ? '-' : '') + s;
}
const parts = (s: string) => {
  const neg = s.startsWith('-');
  const [i = '0', f = ''] = s.replace('-', '').split(',');
  return { neg, i, f };
};
const scaled = (s: string, F: number): bigint => {
  const p = parts(s);
  const v = BigInt(p.i + p.f.padEnd(F, '0'));
  return p.neg ? -v : v;
};
function fmt(v: bigint, F: number, trim = true): string {
  const neg = v < 0n;
  const d = (neg ? -v : v).toString().padStart(F + 1, '0');
  const ip = d.slice(0, d.length - F);
  let fp = d.slice(d.length - F);
  if (trim) fp = fp.replace(/0+$/, '');
  return (neg ? '−' : '') + ip + (fp ? ',' + fp : '');
}
function expected(op: Operation, a: string, b: string) {
  const Fa = parts(a).f.length;
  const Fb = parts(b).f.length;
  const F = Math.max(Fa, Fb);
  const A = scaled(a, F);
  const B = scaled(b, F);
  if (op === 'add') return { text: fmt(A + B, F), board: fmt(A + B, F) };
  if (op === 'sub') return { text: fmt(A - B, F), board: fmt(A - B, F) };
  if (op === 'mul') {
    const v = scaled(a, Fa) * scaled(b, Fb);
    return { text: fmt(v, Fa + Fb), board: fmt(v, Fa + Fb) };
  }
  // división: 3 decimales
  const num = A * 1000n;
  const q = num / B; // trunca hacia cero
  const r = num % B;
  const round = r === 0n ? q : q + ((r < 0n ? -r : r) * 2n >= (B < 0n ? -B : B) ? (q < 0n || (q === 0n && (A < 0n) !== (B < 0n)) ? -1n : 1n) : 0n);
  // La pizarra muestra los dígitos truncados pero el signo del resultado redondeado.
  const signOnly = q === 0n && round !== 0n && (A < 0n) !== (B < 0n);
  return { text: fmt(round, 3), board: (signOnly ? '−' : '') + fmt(q, 3) };
}

// ---------- lectura de la pizarra ----------
function boardResult(sol: Solution): string {
  const last = sol.steps[sol.steps.length - 1]!;
  const cells = last.cells.filter((c) => c.role === 'result').sort((x, y) => x.col - y.col);
  const neg = last.cells.some((c) => c.role === 'sign' && c.text === '−' && (c.id === 'res-sign' || c.id === 'q-sign'));
  let s = '';
  for (const c of cells) s += c.text + (c.comma ? ',' : '');
  if (s.includes(',')) s = s.replace(/0+$/, '').replace(/,$/, '');
  return (neg ? '−' : '') + s;
}

function checkGeometry(sol: Solution): void {
  for (const st of sol.steps) {
    assert.ok(Object.isFrozen(st) && Object.isFrozen(st.cells));
    const seen = new Set<string>();
    for (const c of st.cells) {
      assert.ok(!seen.has(c.id), `id duplicado ${c.id}`);
      seen.add(c.id);
      assert.ok(c.row >= 0 && c.row < sol.rows, `fila fuera de rango ${c.id} ${c.row}/${sol.rows}`);
      assert.ok(c.col >= 0 && c.col + (c.span ?? 1) <= sol.cols, `columna fuera de rango ${c.id} ${c.col}/${sol.cols}`);
    }
    for (const l of st.lines) {
      assert.ok(l.col >= 0 && l.col + (l.kind === 'left' ? 1 : l.span) <= sol.cols, `línea fuera ${l.id}`);
    }
  }
}

const solve = (op: Operation, a: string, b = ''): Solution => {
  const r = solveExpression({ a, op, b });
  assert.ok(r.ok, `no resolvió ${a} ${op} ${b}`);
  return r.solution;
};

for (const op of ['add', 'sub', 'mul', 'div'] as const) {
  test(`${op}: aleatorio contra BigInt (resultado y pizarra)`, () => {
    for (let i = 0; i < 600; i++) {
      const a = rndNum(8, 3, true);
      let b = rndNum(8, 3, true);
      if (op === 'div' && /^-?0(,0*)?$/.test(b)) b = '7';
      const sol = solve(op, a, b);
      const exp = expected(op, a, b);
      assert.equal(sol.result, exp.text, `${a} ${op} ${b}`);
      assert.equal(boardResult(sol), exp.board, `pizarra ${a} ${op} ${b}`);
      checkGeometry(sol);
    }
  });
}

test('sqrt: aleatorio contra raíz entera', () => {
  for (let i = 0; i < 400; i++) {
    const a = rndNum(8, 3, false);
    const p = parts(a);
    const N = BigInt(p.i + p.f.padEnd(8, '0')); // 8 decimales
    let x = BigInt(Math.floor(Math.sqrt(Number(N))));
    while (x * x > N) x--;
    while ((x + 1n) * (x + 1n) <= N) x++;
    const sol = solve('sqrt', a);
    assert.equal(sol.result, fmt((x + 5n) / 10n, 3), `√${a}`);
    assert.equal(boardResult(sol), fmt(x / 10n, 3), `pizarra √${a}`);
    checkGeometry(sol);
  }
});

test('casos límite', () => {
  const dz = solve('div', '7', '0');
  assert.equal(dz.status, 'error');
  assert.match(dz.steps[0]!.text, /No se puede dividir entre 0/);
  assert.match(solve('div', '0', '0').steps[0]!.text, /indeterminaci/);
  const sn = solve('sqrt', '-4');
  assert.equal(sn.status, 'error');
  assert.equal(solve('sub', '3', '5').result, '−2');
  assert.equal(solve('add', '-5', '3').result, '−2');
  assert.equal(solve('add', '0,1', '0,2').result, '0,3');
  assert.equal(solve('mul', '0,05', '0,15').result, '0,0075');
  assert.equal(solve('mul', '25', '0').result, '0');
  assert.equal(solve('mul', '-3', '-4').result, '12');
  assert.equal(solve('div', '5', '8').result, '0,625');
  assert.equal(solve('div', '10', '3').result, '3,333');
  assert.equal(solve('div', '2', '3').result, '0,667');
  assert.equal(solve('div', '0', '5').result, '0');
  assert.equal(solve('div', '784', '12').result, '65,333');
  assert.equal(solve('div', '7,5', '0,25').result, '30');
  assert.equal(solve('sqrt', '529').result, '23');
  assert.equal(solve('sqrt', '2').result, '1,414');
  assert.equal(solve('sqrt', '0,25').result, '0,5');
  assert.equal(solve('sqrt', '0').result, '0');
  assert.equal(solve('sub', '100', '98').result, '2');
  assert.equal(solve('sub', '0', '0').result, '0');
});

test('entrada incompleta no lanza', () => {
  assert.equal(solveExpression({ a: '', op: null, b: '' }).ok, false);
  assert.equal(solveExpression({ a: '5', op: null, b: '' }).ok, false);
  assert.equal(solveExpression({ a: '5', op: 'add', b: '' }).ok, false);
  assert.equal(solveExpression({ a: '-', op: 'add', b: '1' }).ok, false);
});
