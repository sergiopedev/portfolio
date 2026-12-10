export interface Dec {
  readonly neg: boolean;
  readonly int: string;
  readonly frac: string;
}

export const MAX_INT = 8;
export const MAX_FRAC = 3;

export function parseDec(raw: string): Dec | null {
  const m = /^(-|−)?(\d*)(?:[.,](\d*))?$/.exec(raw.trim());
  if (!m) return null;
  const i = m[2] ?? '';
  const f = m[3] ?? '';
  if (i === '' && f === '') return null;
  return { neg: m[1] !== undefined, int: i.replace(/^0+(?=\d)/, '') || '0', frac: f };
}

export const isZeroDec = (d: Dec): boolean => /^0*$/.test(d.int + d.frac);
export const digitAt = (s: string, i: number): number => s.charCodeAt(i) - 48;
export const fmtDec = (d: Dec): string => `${d.neg ? '−' : ''}${d.int}${d.frac ? ',' + d.frac : ''}`;

/** Formatea un entero escalado (v / 10^frac) con coma decimal y signo tipográfico. */
export function formatScaled(v: bigint, frac: number, neg = false, trim = true): string {
  const s = v.toString().padStart(frac + 1, '0');
  const ip = s.slice(0, s.length - frac);
  let fp = s.slice(s.length - frac);
  if (trim) fp = fp.replace(/0+$/, '');
  const zero = /^0*$/.test(ip + fp);
  return (neg && !zero ? '−' : '') + ip + (fp ? ',' + fp : '');
}

export function isqrt(n: bigint): bigint {
  if (n < 2n) return n;
  let x = n;
  let y = (x + 1n) / 2n;
  while (y < x) {
    x = y;
    y = (x + n / x) / 2n;
  }
  return x;
}

export const plural = (n: number | bigint, one: string, many: string): string => (n === 1 || n === 1n ? one : many);
