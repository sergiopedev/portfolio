import type { Expression, Solution } from './types.ts';
import { parseDec } from './number.ts';
import { solveAddSub } from './addsub.ts';
import { solveMul } from './mul.ts';
import { solveDiv } from './div.ts';
import { solveSqrt } from './sqrt.ts';

export type { Cell, EnterEffect, Expression, Line, Operation, Solution, Step } from './types.ts';
export { MAX_FRAC, MAX_INT } from './number.ts';

export type SolveResult =
  | { readonly ok: true; readonly solution: Solution }
  | { readonly ok: false; readonly message: string };

/** Punto de entrada del motor: nunca lanza; los casos inválidos devuelven un mensaje. */
export function solveExpression(e: Expression): SolveResult {
  if (e.op === null) {
    return { ok: false, message: e.a === '' ? 'Escribe un número y elige una operación.' : 'Elige una operación: +, −, ×, ÷ o √.' };
  }
  const a = parseDec(e.a);
  if (!a) return { ok: false, message: e.op === 'sqrt' ? 'Escribe el número del que quieres la raíz.' : 'Escribe el primer número.' };
  if (e.op === 'sqrt') return { ok: true, solution: solveSqrt(a) };
  const b = parseDec(e.b);
  if (!b) return { ok: false, message: 'Escribe el segundo número.' };
  switch (e.op) {
    case 'add': return { ok: true, solution: solveAddSub(a, b, 'add') };
    case 'sub': return { ok: true, solution: solveAddSub(a, b, 'sub') };
    case 'mul': return { ok: true, solution: solveMul(a, b) };
    case 'div': return { ok: true, solution: solveDiv(a, b) };
  }
}
