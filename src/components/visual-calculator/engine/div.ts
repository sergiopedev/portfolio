import type { Solution, Step } from './types.ts';
import { Sketch, cell, errorSolution } from './sketch.ts';
import { type Dec, fmtDec, formatScaled, isZeroDec, plural } from './number.ts';

const DECIMALS = 3; // máximo de decimales del cociente para que siga siendo didáctico

/**
 * División larga en formato español (dividendo | divisor, cociente bajo el divisor).
 * Se quita la coma del divisor desplazándola también en el dividendo; si hay resto se
 * añaden ceros decimales hasta DECIMALS cifras y el resultado se redondea.
 */
export function solveDiv(a: Dec, b: Dec): Solution {
  const aStr = fmtDec(a);
  if (isZeroDec(b)) {
    return errorSolution(
      'div',
      `${aStr} ÷ 0`,
      isZeroDec(a)
        ? '0 ÷ 0 es una indeterminación: cualquier número serviría como resultado, así que no hay un valor único.'
        : `No se puede dividir entre 0: ningún número multiplicado por 0 da ${aStr}. La división no está definida.`,
    );
  }

  const neg = a.neg !== b.neg;
  const fa = a.frac.replace(/0+$/, '');
  const fb = b.frac.replace(/0+$/, '');
  const shift = fb.length;
  let ip: string;
  let fp: string;
  if (fa.length >= shift) {
    ip = a.int + fa.slice(0, shift);
    fp = fa.slice(shift);
  } else {
    ip = a.int + fa + '0'.repeat(shift - fa.length);
    fp = '';
  }
  ip = ip.replace(/^0+(?=\d)/, '');
  const dBig = BigInt(b.int + fb);
  const dStr = dBig.toString();
  const intLen = ip.length;
  const f = fp.length;
  const TARGET = Math.max(DECIMALS, f);
  let s = intLen - 1;
  for (let k = 0; k < intLen; k++) {
    if (BigInt(ip.slice(0, k + 1)) >= dBig) { s = k; break; }
  }
  const forced = BigInt(ip.slice(0, s + 1)) < dBig;
  const digitAtPos = (j: number): number => (j < intLen ? ip.charCodeAt(j) - 48 : j < intLen + f ? fp.charCodeAt(j - intLen) - 48 : 0);

  // Pre-simulación: cuántas cifras se van a usar de verdad (así la pizarra no reserva columnas vacías).
  let jEnd = s;
  for (let j = s, r = 0n; ; j++) {
    r = (j === s ? BigInt(ip.slice(0, s + 1)) : r * 10n + BigInt(digitAtPos(j))) % dBig;
    if (j === intLen + TARGET - 1 || (j >= intLen + f - 1 && r === 0n)) { jEnd = j; break; }
  }
  const LD = jEnd + 1;

  const col = (j: number): number => 1 + j;
  const RD0 = LD + 1;
  const qCol = (t: number): number => RD0 + 1 + t;
  const rightW = 1 + Math.max(dStr.length, LD - s);

  const sk = new Sketch();
  for (let j = 0; j < intLen + f; j++) sk.put(cell(`dv-${j}`, 0, col(j), String(digitAtPos(j)), 'digit', { comma: f > 0 && j === intLen - 1 }));
  for (let i = 0; i < dStr.length; i++) sk.put(cell(`dr-${i}`, 0, RD0 + 1 + i, dStr.charAt(i), 'digit'));
  sk.rule({ id: 'hbar', kind: 'under', row: 0, col: RD0, span: rightW });
  sk.rule({ id: 'vbar', kind: 'left', row: 0, col: RD0, span: 1 });

  const dividendShown = `${ip}${fp ? ',' + fp : ''}`;
  const intro = shift > 0
    ? `Quitamos la coma del divisor (${fmtDec(b)}) desplazándola ${shift} ${plural(shift, 'lugar', 'lugares')} y hacemos lo mismo en el dividendo (${aStr}): la división pasa a ser ${dividendShown} ÷ ${dStr}.`
    : 'Colocamos el dividendo a la izquierda y el divisor a la derecha, separados por la barra.';
  const steps: Step[] = [sk.snap(intro)];

  let curRow = 0;
  let rem = 0n;
  let chunkLen = s + 1;
  for (let j = s, t = 0; ; j++, t++) {
    const chunk = j === s ? BigInt(ip.slice(0, s + 1)) : rem * 10n + BigInt(digitAtPos(j));
    const q = chunk / dBig;
    const prod = q * dBig;
    const rest = chunk - prod;
    const chunkIds = sk.idsInRange(curRow, col(j) - chunkLen + 1, col(j));
    const qId = `q-${t}`;
    sk.put(cell(qId, 1, qCol(t), String(q), 'result'));

    if (q === 0n) {
      const text = forced && j === s
        ? `${chunk} es menor que ${dStr}: no cabe ni una vez. Ponemos 0 en el cociente.`
        : `${chunk} es menor que ${dStr}: cabe 0 veces. Ponemos 0 en el cociente.`;
      steps.push(sk.snap(text, [...chunkIds, qId]));
      rem = chunk;
    } else {
      const pStr = prod.toString();
      const prodRow = curRow + 1;
      const startCol = col(j) - pStr.length;
      const prodIds: string[] = [];
      sk.put(cell(`ps-${prodRow}`, prodRow, startCol, '−', 'sign'));
      for (let i = 0; i < pStr.length; i++) {
        const id = `pr-${prodRow}-${startCol + 1 + i}`;
        sk.put(cell(id, prodRow, startCol + 1 + i, pStr.charAt(i), 'product'));
        prodIds.push(id);
      }
      sk.rule({ id: `pl-${prodRow}`, kind: 'under', row: prodRow, col: startCol, span: pStr.length + 1 });
      const lead = j === s && s > 0 ? `Tomamos las primeras ${s + 1} cifras (${chunk}), porque con menos no cabe el divisor. ` : '';
      steps.push(sk.snap(
        `${lead}${dStr} cabe ${q} ${plural(q, 'vez', 'veces')} en ${chunk}: ${q} × ${dStr} = ${prod}. Escribimos ${q} en el cociente y ${prod} debajo.`,
        [...chunkIds, qId, ...prodIds],
      ));

      const remRow = curRow + 2;
      const rStr = rest.toString();
      const remIds: string[] = [];
      for (let i = 0; i < rStr.length; i++) {
        const c = col(j) - rStr.length + 1 + i;
        const id = `rm-${remRow}-${c}`;
        sk.put(cell(id, remRow, c, rStr.charAt(i), 'remainder'));
        remIds.push(id);
      }
      steps.push(sk.snap(`Restamos: ${chunk} − ${prod} = ${rest}.`, [...prodIds, ...remIds]));
      curRow = remRow;
      chunkLen = rStr.length;
      rem = rest;
    }

    const lastPos = j === LD - 1;
    const realLeft = j < intLen + f - 1;
    if (lastPos || (!realLeft && rem === 0n)) break;

    const nj = j + 1;
    const nd = digitAtPos(nj);
    const appended = nj >= intLen + f;
    const active: string[] = [];
    let text = '';
    if (nj === intLen) {
      const prev = sk.get(`q-${intLen - 1 - s}`);
      if (prev) sk.put({ ...prev, comma: true });
      const dv = sk.get(`dv-${intLen - 1}`);
      if (dv && !dv.comma) sk.put({ ...dv, comma: true });
      text += 'Pasamos a los decimales: ponemos la coma en el cociente. ';
    }
    if (appended) {
      sk.put(cell(`dv-${nj}`, 0, col(nj), '0', 'digit', { dim: true }));
      text += `No quedan más cifras, así que añadimos un 0 decimal y lo bajamos: queda ${rem * 10n}.`;
    } else {
      text += `Bajamos el ${nd}: queda ${rem * 10n + BigInt(nd)}.`;
    }
    active.push(`dv-${nj}`);
    if (curRow > 0) {
      const id = `bd-${curRow}-${col(nj)}`;
      sk.put(cell(id, curRow, col(nj), String(nd), 'remainder', { enter: 'drop' }));
      active.push(id);
    }
    chunkLen += 1;
    steps.push(sk.snap(text, active));
  }

  const N = BigInt(ip + fp);
  const den = dBig * 10n ** BigInt(f);
  const scaled = N * 10n ** BigInt(TARGET);
  const Qt = scaled / den;
  const R = scaled % den;
  const exact = R === 0n;
  const Qr = exact ? Qt : Qt + (R * 2n >= den ? 1n : 0n);
  const result = formatScaled(Qr, TARGET, neg, true);
  if (neg && Qr !== 0n) sk.put(cell('q-sign', 1, RD0, '−', 'sign'));
  const ids = sk.idsWhere((c) => c.id.startsWith('q-'));
  steps.push(sk.snap(
    exact
      ? `El resto es 0: la división es exacta. Resultado: ${result}.`
      : `Hemos llegado a ${TARGET} decimales y aún sobra resto: la división no es exacta. Redondeando, ${aStr} ÷ ${fmtDec(b)} ≈ ${result}.`,
    ids,
  ));
  return sk.solution('div', steps, result, !exact);
}
