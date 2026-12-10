import type { Solution, Step } from './types.ts';
import { Sketch, cell } from './sketch.ts';
import { type Dec, fmtDec, formatScaled, plural } from './number.ts';

/**
 * Multiplicación escolar: se ignoran las comas, se calculan las filas parciales
 * (con sus llevadas), se suman y al final se cuentan los decimales.
 */
export function solveMul(a: Dec, b: Dec): Solution {
  const neg = a.neg !== b.neg;
  const A = (a.int + a.frac).replace(/^0+(?=\d)/, '');
  const B = (b.int + b.frac).replace(/^0+(?=\d)/, '');
  const Fa = a.frac.length;
  const Fb = b.frac.length;
  const Ftot = Fa + Fb;
  const nA = A.length;
  const nB = B.length;
  const sk = new Sketch();
  const steps: Step[] = [];
  const signNote = neg ? ' Un factor es negativo y el otro positivo: el resultado será negativo.' : a.neg && b.neg ? ' Dos negativos dan un positivo.' : '';

  if (A === '0' || B === '0') {
    const n = Math.max(nA, nB);
    for (let i = 0; i < nA; i++) sk.put(cell(`a-${n - nA + i}`, 0, n - nA + i + 1, A.charAt(i), 'digit'));
    for (let i = 0; i < nB; i++) sk.put(cell(`b-${n - nB + i}`, 1, n - nB + i + 1, B.charAt(i), 'digit'));
    sk.put(cell('op', 1, 0, '×', 'symbol'));
    sk.rule({ id: 'rule', kind: 'under', row: 1, col: 0, span: n + 1 });
    steps.push(sk.snap(`Uno de los factores es 0 (${fmtDec(a)} × ${fmtDec(b)}).`));
    sk.put(cell('res-0', 2, n, '0', 'result'));
    steps.push(sk.snap('Cualquier número multiplicado por 0 da 0.', ['res-0']));
    return sk.solution('mul', steps, '0');
  }

  const D = Math.max(nA + nB, Ftot + 1);
  const single = nB === 1;
  const rCarry = 0, rA = 1, rB = 2, rSumCarry = 3;
  const rowP = (k: number): number => (single ? 3 : 4 + k);
  const rRes = single ? 3 : 4 + nB;
  const posA = (m: number): number => D - 1 - m;
  const posB = (k: number): number => D - 1 - k;

  for (let m = 0; m < nA; m++) sk.put(cell(`a-${posA(m)}`, rA, posA(m) + 1, A.charAt(nA - 1 - m), 'digit'));
  for (let k = 0; k < nB; k++) sk.put(cell(`b-${posB(k)}`, rB, posB(k) + 1, B.charAt(nB - 1 - k), 'digit'));
  sk.put(cell('op', rB, 0, '×', 'symbol'));
  sk.rule({ id: 'rule', kind: 'under', row: rB, col: 0, span: D + 1 });

  let intro = 'Multiplicamos como si fueran números enteros, sin comas: ' + `${A} × ${B}.`;
  if (Ftot > 0) intro += ` Los factores tienen ${Fa} + ${Fb} = ${Ftot} ${plural(Ftot, 'decimal', 'decimales')} en total; los contaremos al final.`;
  steps.push(sk.snap(intro + signNote));

  let carryIds: string[] = [];
  for (let k = 0; k < nB; k++) {
    sk.remove(carryIds);
    carryIds = [];
    const bk = B.charCodeAt(nB - 1 - k) - 48;
    const cellId = (pos: number): string => (single ? `res-${pos}` : `p-${k}-${pos}`);
    const role = single ? 'result' : 'partial';
    const posP = (m: number): number => D - 1 - k - m;

    if (bk === 0) {
      const ids: string[] = [];
      for (let m = 0; m < nA; m++) {
        sk.put(cell(cellId(posP(m)), rowP(k), posP(m) + 1, '0', role));
        ids.push(cellId(posP(m)));
      }
      steps.push(sk.snap(`Multiplicar por 0 da siempre 0: escribimos ${nA === 1 ? 'un 0' : `${nA} ceros`} en esta fila.`, [`b-${posB(k)}`, ...ids]));
      continue;
    }

    let carry = 0;
    for (let m = 0; m < nA; m++) {
      const da = A.charCodeAt(nA - 1 - m) - 48;
      const prod = da * bk + carry;
      const r = prod % 10;
      const c = Math.floor(prod / 10);
      const last = m === nA - 1;
      const active = [`a-${posA(m)}`, `b-${posB(k)}`];
      if (carry > 0) active.push(`car-${posA(m)}`);

      let text: string;
      const lhs = `${da} × ${bk}${carry > 0 ? ` + ${carry} (llevada)` : ''} = ${prod}`;
      if (last) {
        const s = String(prod);
        for (let i = 0; i < s.length; i++) {
          const pos = posP(m) - (s.length - 1 - i);
          sk.put(cell(cellId(pos), rowP(k), pos + 1, s.charAt(i), role));
          active.push(cellId(pos));
        }
        text = `${lhs}: es la última cifra, así que escribimos ${prod} entero.`;
      } else {
        sk.put(cell(cellId(posP(m)), rowP(k), posP(m) + 1, String(r), role));
        active.push(cellId(posP(m)));
        if (c > 0) {
          const id = `car-${posA(m + 1)}`;
          sk.put(cell(id, rCarry, posA(m + 1) + 1, String(c), 'carry', { enter: 'carry' }));
          carryIds.push(id);
          active.push(id);
        }
        text = `${lhs}: escribimos ${r}` + (c > 0 ? ` y nos llevamos ${c}.` : '.');
      }
      steps.push(sk.snap(m === 0 && k > 0 ? `Nueva fila, desplazada una posición a la izquierda. ${text}` : text, active));
      carry = c;
    }
  }
  sk.remove(carryIds);

  const big = BigInt(A) * BigInt(B);
  const prodStr = big.toString();

  if (!single) {
    sk.rule({ id: 'rule-sum', kind: 'under', row: rowP(nB - 1), col: 0, span: D + 1 });
    steps.push(sk.snap('Ya tenemos todas las filas. Las sumamos columna a columna, de derecha a izquierda.'));
    let carry = 0;
    for (let p = D - 1; p >= D - prodStr.length; p--) {
      const terms: number[] = [];
      const active: string[] = [];
      for (let k = 0; k < nB; k++) {
        const id = `p-${k}-${p}`;
        const c = sk.get(id);
        if (c) { terms.push(Number(c.text)); active.push(id); }
      }
      if (carry > 0) active.push(`sc-${p}`);
      const sum = terms.reduce((x, y) => x + y, 0) + carry;
      const r = sum % 10;
      const c = Math.floor(sum / 10);
      sk.put(cell(`res-${p}`, rRes, p + 1, String(r), 'result'));
      active.push(`res-${p}`);
      if (c > 0 && p >= 1) {
        sk.put(cell(`sc-${p - 1}`, rSumCarry, p, String(c), 'carry', { enter: 'carry' }));
        active.push(`sc-${p - 1}`);
      }
      let text: string;
      if (terms.length + (carry > 0 ? 1 : 0) === 1) {
        text = carry > 0 ? `Bajamos la llevada: ${carry}.` : `En esta columna solo hay un ${terms[0]}: lo bajamos.`;
      } else {
        text = `Sumamos ${terms.join(' + ')}${carry > 0 ? ` + ${carry} (llevada)` : ''} = ${sum}: escribimos ${r}` + (c > 0 ? ` y nos llevamos ${c}.` : '.');
      }
      steps.push(sk.snap(text, active));
      carry = c;
    }
  }

  const finalDigits = prodStr.padStart(Ftot + 1, '0');
  for (let i = 0; i < finalDigits.length; i++) {
    const pos = D - finalDigits.length + i;
    sk.put(cell(`res-${pos}`, rRes, pos + 1, finalDigits.charAt(i), 'result', { comma: Ftot > 0 && i === finalDigits.length - 1 - Ftot }));
  }
  if (neg) sk.put(cell('res-sign', rRes, 0, '−', 'sign'));
  const result = formatScaled(big, Ftot, neg, true);
  const ids = sk.idsWhere((c) => c.role === 'result' || c.role === 'sign');
  const finalText = Ftot > 0
    ? `Contamos ${Ftot} ${plural(Ftot, 'decimal', 'decimales')} desde la derecha (${Fa} + ${Fb}) y colocamos la coma. Resultado: ${result}.`
    : `Resultado: ${result}.`;
  steps.push(sk.snap(finalText + (neg ? ' Es negativo porque los signos de los factores son distintos.' : ''), ids));
  return sk.solution('mul', steps, result);
}
