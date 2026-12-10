import type { Solution, Step } from './types.ts';
import { Sketch, cell } from './sketch.ts';
import { type Dec, digitAt, fmtDec, formatScaled } from './number.ts';

/**
 * Suma y resta en columnas con las comas alineadas.
 * Se reduce siempre a una operación entre valores absolutos; el signo se decide al principio.
 * La resta usa el método español de "llevadas": se suma 1 a la cifra de abajo de la columna siguiente.
 */
export function solveAddSub(a: Dec, b: Dec, kind: 'add' | 'sub'): Solution {
  const F = Math.max(a.frac.length, b.frac.length);
  const I = Math.max(a.int.length, b.int.length);
  const MA = BigInt(a.int + a.frac.padEnd(F, '0'));
  const MB = BigInt(b.int + b.frac.padEnd(F, '0'));
  const bNeg = kind === 'sub' ? !b.neg : b.neg;

  let mode: 'add' | 'sub';
  let top: Dec;
  let bot: Dec;
  let neg: boolean;
  if (a.neg === bNeg) {
    mode = 'add'; top = a; bot = b; neg = a.neg;
  } else if (MA >= MB) {
    mode = 'sub'; top = a; bot = b; neg = a.neg;
  } else {
    mode = 'sub'; top = b; bot = a; neg = bNeg;
  }
  const resScaled = mode === 'add' ? MA + MB : MA >= MB ? MA - MB : MB - MA;
  if (resScaled === 0n) neg = false;
  const result = formatScaled(resScaled, F, neg, true);

  const ex = mode === 'add' ? 1 : 0; // columna extra a la izquierda para la última llevada
  const N = ex + I + F;
  const rowMark = mode === 'add' ? 0 : 1;
  const rowTop = mode === 'add' ? 1 : 0;
  const rowBot = 2;
  const rowRes = 3;

  const has = (d: Dec, idx: number): boolean => (idx < 0 ? false : idx < I ? idx >= I - d.int.length : true);
  const dig = (d: Dec, idx: number): number =>
    idx < I ? digitAt(d.int.padStart(I, '0'), idx) : digitAt(d.frac.padEnd(F, '0'), idx - I);

  const sk = new Sketch();
  const draw = (d: Dec, row: number, tag: 'top' | 'bot'): void => {
    for (let idx = 0; idx < I + F; idx++) {
      if (!has(d, idx)) continue;
      const p = ex + idx;
      const real = idx < I || idx - I < d.frac.length;
      sk.put(cell(`${tag}-${p}`, row, p + 1, String(dig(d, idx)), 'digit', { dim: !real, comma: F > 0 && idx === I - 1 }));
    }
  };
  draw(top, rowTop, 'top');
  draw(bot, rowBot, 'bot');
  sk.put(cell('op', rowBot, 0, mode === 'add' ? '+' : '−', 'symbol'));
  sk.rule({ id: 'rule', kind: 'under', row: rowBot, col: 0, span: N + 1 });

  const abs = (d: Dec): string => fmtDec({ ...d, neg: false });
  let intro = F > 0
    ? 'Colocamos los números uno bajo otro alineando las comas decimales; donde falta una cifra decimal imaginamos un 0.'
    : 'Colocamos los números uno bajo otro, alineando unidades con unidades, decenas con decenas…';
  if (mode === 'add' && neg) {
    intro += ' Los dos términos son negativos: sumamos sus valores absolutos y el resultado llevará el signo −.';
  } else if (kind === 'sub' && b.neg && mode === 'add') {
    intro += ' Restar un número negativo equivale a sumar su valor absoluto.';
  } else if (mode === 'sub' && !a.neg && !b.neg && kind === 'sub' && neg) {
    intro += ` Como ${fmtDec(a)} es menor que ${fmtDec(b)}, restamos al mayor el menor (${abs(top)} − ${abs(bot)}) y el resultado será negativo.`;
  } else if (mode === 'sub' && (a.neg || b.neg)) {
    intro += ` Por los signos, restamos los valores absolutos (${abs(top)} − ${abs(bot)}) y el resultado lleva el signo ${neg ? '−' : '+'} del que tiene mayor valor absoluto.`;
  }
  const steps: Step[] = [sk.snap(intro)];

  if (mode === 'add') {
    let carry = 0;
    for (let p = N - 1; p >= 0; p--) {
      const idx = p - ex;
      const hasT = has(top, idx);
      const hasB = has(bot, idx);
      if (!hasT && !hasB && carry === 0) break;
      const dt = hasT ? dig(top, idx) : 0;
      const db = hasB ? dig(bot, idx) : 0;
      const sum = dt + db + carry;
      const r = sum % 10;
      const c = Math.floor(sum / 10);
      const active: string[] = [];
      if (hasT) active.push(`top-${p}`);
      if (hasB) active.push(`bot-${p}`);
      if (carry > 0) active.push(`mk-${p}`);

      const comma = F > 0 && idx === I - 1;
      sk.put(cell(`res-${p}`, rowRes, p + 1, String(r), 'result', { comma }));
      active.push(`res-${p}`);
      if (c > 0 && p >= 1) {
        sk.put(cell(`mk-${p - 1}`, rowMark, p, String(c), 'carry', { enter: 'carry' }));
        active.push(`mk-${p - 1}`);
      }

      const terms: string[] = [];
      if (hasT) terms.push(String(dt));
      if (hasB) terms.push(String(db));
      let text: string;
      if (terms.length + (carry > 0 ? 1 : 0) === 1) {
        text = carry > 0 && terms.length === 0 ? `Bajamos la llevada: ${carry}.` : `En esta columna solo hay un ${terms[0]}: lo bajamos.`;
      } else {
        const lhs = terms.join(' + ') + (carry > 0 ? ` + ${carry} (llevada)` : '');
        text = `Sumamos ${lhs} = ${sum}: escribimos ${r}` + (c > 0 ? ` y nos llevamos ${c}.` : '.');
      }
      if (comma) text += ' Ponemos la coma en el resultado, justo debajo de las otras.';
      steps.push(sk.snap(text, active));
      carry = c;
    }
  } else {
    const resDigits = resScaled.toString().padStart(I + F, '0');
    const firstNz = resDigits.search(/[1-9]/);
    const sigStart = Math.min(firstNz === -1 ? I - 1 : firstNz, I - 1);
    let w = 0;
    for (let p = N - 1; p >= 0; p--) {
      const hasB = has(bot, p);
      const t = dig(top, p);
      const bb = hasB ? dig(bot, p) : 0;
      const bAdj = bb + w;
      const borrow = t < bAdj;
      const r = borrow ? t + 10 - bAdj : t - bAdj;
      const write = p >= sigStart;
      const active: string[] = [`top-${p}`];
      if (hasB) active.push(`bot-${p}`);
      if (w > 0) active.push(`mk-${p}`);

      const comma = F > 0 && p === I - 1;
      if (write) {
        sk.put(cell(`res-${p}`, rowRes, p + 1, String(r), 'result', { comma }));
        active.push(`res-${p}`);
      }
      if (borrow && p >= 1) {
        sk.put(cell(`mk-${p - 1}`, rowMark, p, '1', 'borrow', { enter: 'carry' }));
        active.push(`mk-${p - 1}`);
      }

      let text: string;
      if (!hasB && w === 0) {
        text = `Bajamos el ${t}.`;
      } else {
        const sub = w > 0 ? `Sumamos la llevada: ${bb} + 1 = ${bAdj}. ` : '';
        if (borrow) {
          text = `${sub}${t} es menor que ${bAdj}: pedimos 10 → ${t + 10} − ${bAdj} = ${r}. Escribimos ${r} y nos llevamos 1 (se lo sumamos a la cifra de abajo de la columna siguiente).`;
        } else {
          text = `${sub}${t} − ${bAdj} = ${r}: escribimos ${r}.`;
        }
      }
      if (!write) text += ' Es un 0 a la izquierda: no hace falta escribirlo.';
      if (comma && write) text += ' Ponemos la coma en el resultado, justo debajo de las otras.';
      steps.push(sk.snap(text, active));
      w = borrow ? 1 : 0;
    }
  }

  if (neg) sk.put(cell('res-sign', rowRes, 0, '−', 'sign'));
  const resIds = sk.idsWhere((c) => c.role === 'result' || c.role === 'sign');
  steps.push(sk.snap(`Resultado: ${result}.`, resIds));
  return sk.solution(kind, steps, result);
}
