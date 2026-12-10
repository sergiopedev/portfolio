export type Operation = 'add' | 'sub' | 'mul' | 'div' | 'sqrt';

export type CellRole =
  | 'digit' | 'carry' | 'borrow' | 'partial' | 'product' | 'remainder'
  | 'result' | 'sign' | 'symbol' | 'aux' | 'error';

export type EnterEffect = 'pop' | 'carry' | 'drop';

/** Una celda de la pizarra. `id` es estable entre pasos: el renderizador lo usa para animar. */
export interface Cell {
  readonly id: string;
  readonly row: number;
  readonly col: number;
  readonly text: string;
  readonly role: CellRole;
  readonly span?: number;
  readonly active?: boolean;
  readonly dim?: boolean;
  /** Dibuja una coma decimal a la derecha de esta cifra. */
  readonly comma?: boolean;
  /** Tono alterno para distinguir grupos (parejas de la raíz). */
  readonly tone?: 0 | 1;
  readonly enter?: EnterEffect;
}

export interface Line {
  readonly id: string;
  /** under: borde inferior de la fila · over: borde superior · left: borde izquierdo */
  readonly kind: 'under' | 'over' | 'left';
  readonly row: number;
  readonly col: number;
  readonly span: number;
}

/** Estado completo e inmutable de la pizarra en un instante. */
export interface Step {
  readonly cells: readonly Cell[];
  readonly lines: readonly Line[];
  readonly text: string;
}

export interface Solution {
  readonly op: Operation;
  readonly status: 'ok' | 'error';
  readonly steps: readonly Step[];
  readonly rows: number;
  readonly cols: number;
  readonly result: string;
  readonly approximate: boolean;
}

export interface Expression {
  readonly a: string;
  readonly op: Operation | null;
  readonly b: string;
}
