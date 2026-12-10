import type { Solution, Step } from './types.ts';
import { Sketch, cell, errorSolution } from './sketch.ts';
import { type Dec, fmtDec, formatScaled, isZeroDec, isqrt } from './number.ts';

const DECIMALS = 3;

/**
 * Raíz cuadrada por el método escolar: grupos de dos cifras desde la coma y, en cada grupo,
 * la mayor cifra x tal que (20·r + x)·x no supere el número formado por el resto y el grupo.
 */
export function solveSqrt(a: Dec): Solution {
  const aStr = fmtDec(a);
  const ip = a.int;
  const fp = a.frac.replace(/0+$/, '');

  if (isZeroDec(a)) {
    const sk0 = new Sketch();
    sk0.put(cell('rad', 0, 0, '√', 'symbol'));
    sk0.put(cell('rd-0', 0, 1, '0', 'digit'));
    sk0.put(cell('eq', 0, 2, '=', 'symbol'));
    sk0.put(cell('rt-0', 0, 3, '0', 'result'));
    sk0.rule({ id: 'over', kind: 'over', row: 0, col: 1, span: 1 });
    return sk0.solution('sqrt', [sk0.snap('La raíz cuadrada de 0 es 0.', ['rt-0'])], '0');
  }
  if (a.neg) {
    return errorSolution(
      'sqrt',
      `√${aStr}`,
      'No existe la raíz cuadrada real de un número negativo: ningún número real multiplicado por sí mismo da un resultado negativo.',
    );
  }

  const PI = Math.ceil(ip.length / 2);
  const ipPad = ip.padStart(PI * 2, '0');
  const PG = Math.ceil(fp.length / 2);
  const fpPad = fp.padEnd(PG * 2, '0');
  const pairStr = (k: number): string =>
    k < PI ? ipPad.slice(2 * k, 2 * k + 2) : k < PI + PG ? fpPad.slice(2 * (k - PI), 2 * (k - PI) + 2) : '00';

  // Pre-simulación: cuántos grupos se van a usar de verdad (la pizarra no reserva columnas vacías).
  let usedPairs = 0;
  let auxLen = 0;
  for (let k = 0, root = 0n, rest = 0n; ; k++) {
    const cur = (k === 0 ? 0n : rest * 100n) + BigInt(pairStr(k));
    let x = 0n;
    for (let c = 9n; c >= 0n; c--) {
      if ((20n * root + c) * c <= cur) { x = c; break; }
    }
    auxLen = Math.max(auxLen, `${20n * root + x} × ${x} = ${(20n * root + x) * x}`.length);
    rest = cur - (20n * root + x) * x;
    root = root * 10n + x;
    if ((k >= PI + PG - 1 && rest === 0n) || k + 1 - PI >= DECIMALS) { usedPairs = k + 1; break; }
  }
  const maxPairs = usedPairs;
  const T = maxPairs * 2;
  const RD0 = T + 1;
  const AUX = Math.ceil(auxLen * 0.3) + 1; // el texto auxiliar va en letra pequeña
  const rightW = 1 + Math.max(maxPairs, AUX);
  const col = (p: number): number => p + 1;

  const sk = new Sketch();
  sk.put(cell('rad', 0, 0, '√', 'symbol'));
  for (let p = 0; p < 2 * PI; p++) {
    if (p < 2 * PI - ip.length) continue;
    sk.put(cell(`rd-${p}`, 0, col(p), ipPad.charAt(p), 'digit', { tone: (Math.floor(p / 2) % 2) as 0 | 1, comma: PG > 0 && p === 2 * PI - 1 }));
  }
  for (let i = 0; i < 2 * PG; i++) {
    const p = 2 * PI + i;
    sk.put(cell(`rd-${p}`, 0, col(p), fpPad.charAt(i), 'digit', { tone: (Math.floor(p / 2) % 2) as 0 | 1, dim: i >= fp.length }));
  }
  sk.rule({ id: 'over', kind: 'over', row: 0, col: 1, span: 2 * (PI + PG) });
  sk.rule({ id: 'hbar', kind: 'under', row: 0, col: RD0, span: rightW });
  sk.rule({ id: 'vbar', kind: 'left', row: 0, col: RD0, span: 1 });

  const steps: Step[] = [sk.snap(
    'Agrupamos las cifras de dos en dos a partir de la coma. Cada grupo de la parte entera dará una cifra entera de la raíz.',
  )];

  let r = 0n;
  let rem = 0n;
  let curRow = 0;
  for (let k = 0; ; k++) {
    const pair = pairStr(k);
    const pv = BigInt(pair);
    const p0 = 2 * k;
    const lastCol = col(p0 + 1);
    let cur: bigint;

    if (k === 0) {
      cur = pv;
    } else {
      cur = rem * 100n + pv;
      let text = '';
      const active: string[] = [];
      if (k === PI) {
        const prevRoot = sk.get(`rt-${PI - 1}`);
        if (prevRoot) sk.put({ ...prevRoot, comma: true });
        const rdLast = sk.get(`rd-${2 * PI - 1}`);
        if (rdLast && !rdLast.comma) sk.put({ ...rdLast, comma: true });
        text += 'Empiezan los decimales: ponemos la coma en la raíz. ';
      }
      if (k >= PI + PG) {
        for (let x = 0; x < 2; x++) sk.put(cell(`rd-${p0 + x}`, 0, col(p0 + x), '0', 'digit', { dim: true, tone: (k % 2) as 0 | 1 }));
        sk.rule({ id: 'over', kind: 'over', row: 0, col: 1, span: 2 * (k + 1) });
        text += `Añadimos un grupo de decimales 00 y lo bajamos: queda ${cur}.`;
      } else {
        text += `Bajamos el siguiente grupo (${pair}): queda ${cur}.`;
      }
      for (let x = 0; x < 2; x++) {
        const id = `bd-${curRow}-${col(p0 + x)}`;
        sk.put(cell(id, curRow, col(p0 + x), pair.charAt(x), 'remainder', { enter: 'drop' }));
        active.push(id, `rd-${p0 + x}`);
      }
      steps.push(sk.snap(text, active));
    }

    let x = 0n;
    for (let c = 9n; c >= 0n; c--) {
      if ((20n * r + c) * c <= cur) { x = c; break; }
    }
    const base = 20n * r;
    const trial = (base + x) * x;
    const prodRow = curRow + 1;
    const pStr = trial.toString();
    const startCol = lastCol - pStr.length;
    const chunkIds = k === 0
      ? [`rd-${p0}`, `rd-${p0 + 1}`].filter((id) => sk.has(id))
      : sk.idsInRange(curRow, 1, lastCol);

    sk.put(cell(`rt-${k}`, 0, RD0 + 1 + k, String(x), 'result'));
    sk.put(cell(`ps-${prodRow}`, prodRow, startCol, '−', 'sign'));
    const prodIds: string[] = [];
    for (let i = 0; i < pStr.length; i++) {
      const id = `pr-${prodRow}-${startCol + 1 + i}`;
      sk.put(cell(id, prodRow, startCol + 1 + i, pStr.charAt(i), 'product'));
      prodIds.push(id);
    }
    sk.rule({ id: `pl-${prodRow}`, kind: 'under', row: prodRow, col: startCol, span: pStr.length + 1 });
    sk.put(cell(`ax-${prodRow}`, prodRow, RD0 + 1, `${base + x} × ${x} = ${trial}`, 'aux', { span: AUX }));

    const over = x < 9n ? ` Con ${x + 1n} sería ${(base + x + 1n) * (x + 1n)}, que se pasa.` : '';
    const first = k === 0
      ? `Buscamos la mayor cifra x tal que x × x no supere ${cur}: ${x} × ${x} = ${trial}.`
      : `Doblamos la raíz obtenida: 2 × ${r} = ${2n * r}. Buscamos la mayor x tal que (${2n * r}x) × x no supere ${cur}: ${base + x} × ${x} = ${trial}.`;
    steps.push(sk.snap(first + over + ` Escribimos ${x} en la raíz.`, [...chunkIds, `rt-${k}`, `ax-${prodRow}`, ...prodIds]));

    const rest = cur - trial;
    const remRow = curRow + 2;
    const rStr = rest.toString();
    const remIds: string[] = [];
    for (let i = 0; i < rStr.length; i++) {
      const c = lastCol - rStr.length + 1 + i;
      const id = `rm-${remRow}-${c}`;
      sk.put(cell(id, remRow, c, rStr.charAt(i), 'remainder'));
      remIds.push(id);
    }
    steps.push(sk.snap(`Restamos: ${cur} − ${trial} = ${rest}.`, [...prodIds, ...remIds]));
    r = r * 10n + x;
    rem = rest;
    curRow = remRow;

    const lastGiven = k >= PI + PG - 1;
    if ((lastGiven && rem === 0n) || k + 1 - PI >= DECIMALS) break;
  }

  const scaledN = BigInt(ip + fp.padEnd(8, '0').slice(0, 8));
  const root4 = isqrt(scaledN);
  const exact = root4 * root4 === scaledN;
  const result = formatScaled((root4 + 5n) / 10n, DECIMALS, false, true);
  const ids = sk.idsWhere((c) => c.id.startsWith('rt-'));
  steps.push(sk.snap(
    exact
      ? `El resto es 0: la raíz es exacta. √${aStr} = ${result}.`
      : `Hemos llegado a ${DECIMALS} decimales y aún sobra resto: la raíz no es exacta. Redondeando, √${aStr} ≈ ${result}.`,
    ids,
  ));
  return sk.solution('sqrt', steps, result, !exact);
}
