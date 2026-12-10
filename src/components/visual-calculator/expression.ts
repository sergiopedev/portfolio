import type { Expression, Operation } from './engine/index.ts';
import { MAX_FRAC, MAX_INT } from './engine/index.ts';

export type ExprState = Expression;
export const EMPTY: ExprState = { a: '', op: null, b: '' };

export type Action =
  | { readonly t: 'digit'; readonly d: string }
  | { readonly t: 'dot' }
  | { readonly t: 'op'; readonly op: 'add' | 'sub' | 'mul' | 'div' }
  | { readonly t: 'sqrt' }
  | { readonly t: 'back' }
  | { readonly t: 'clear' }
  | { readonly t: 'eq' };

const SYMBOL: Record<Operation, string> = { add: '+', sub: '−', mul: '×', div: '÷', sqrt: '√' };

/** Traduce una tecla física (o un botón) a una acción. */
export function keyToAction(key: string): Action | null {
  if (/^[0-9]$/.test(key)) return { t: 'digit', d: key };
  switch (key) {
    case ',': case '.': return { t: 'dot' };
    case '+': return { t: 'op', op: 'add' };
    case '-': case '−': return { t: 'op', op: 'sub' };
    case '*': case 'x': case 'X': case '×': return { t: 'op', op: 'mul' };
    case '/': case ':': case '÷': return { t: 'op', op: 'div' };
    case 'r': case 'R': case '√': return { t: 'sqrt' };
    case 'Backspace': return { t: 'back' };
    case 'Delete': case 'Escape': return { t: 'clear' };
    case 'Enter': case '=': return { t: 'eq' };
    default: return null;
  }
}

const target = (s: ExprState): 'a' | 'b' => (s.op !== null && s.op !== 'sqrt' ? 'b' : 'a');

function canAppendDigit(v: string): boolean {
  const body = v.replace('-', '');
  const comma = body.indexOf(',');
  return comma >= 0 ? body.length - comma - 1 < MAX_FRAC : body.length < MAX_INT;
}

const set = (s: ExprState, k: 'a' | 'b', v: string): ExprState => ({ ...s, [k]: v });

/** Transición pura del estado de la expresión (fácil de probar). */
export function apply(s: ExprState, act: Action): ExprState {
  switch (act.t) {
    case 'clear': return EMPTY;
    case 'eq': return s;
    case 'digit': {
      const k = target(s);
      const v = s[k];
      if (!canAppendDigit(v)) return s;
      if (v === '0') return set(s, k, act.d);
      if (v === '-0') return set(s, k, '-' + act.d);
      return set(s, k, v + act.d);
    }
    case 'dot': {
      const k = target(s);
      const v = s[k];
      if (v.includes(',')) return s;
      return set(s, k, v === '' ? '0,' : v === '-' ? '-0,' : v + ',');
    }
    case 'sqrt':
      if (s.op === 'sqrt') return { ...s, op: null };
      return s.op === null ? { ...s, op: 'sqrt' } : s;
    case 'back': {
      const k = target(s);
      if (s[k] !== '') return set(s, k, s[k].slice(0, -1));
      return s.op !== null ? { ...s, op: null } : s;
    }
    case 'op': {
      if (s.op === 'sqrt') return act.op === 'sub' && s.a === '' ? set(s, 'a', '-') : s;
      if (act.op === 'sub') {
        if (s.op === null) return s.a === '' ? set(s, 'a', '-') : { ...s, op: 'sub' };
        return s.b === '' ? set(s, 'b', '-') : s;
      }
      if (s.a === '' || s.a === '-') return s;
      if (s.op === null || s.b === '') return { ...s, op: act.op };
      return s;
    }
  }
}

const pretty = (v: string): string => v.replace('-', '−');

export function display(s: ExprState): string {
  if (s.op === 'sqrt') return '√' + pretty(s.a);
  if (s.op === null) return pretty(s.a);
  return `${pretty(s.a)} ${SYMBOL[s.op]} ${pretty(s.b)}`.trimEnd();
}
