import type { Cell, CellRole, Line, Operation, Solution, Step } from './types.ts';

export function cell(id: string, row: number, col: number, text: string, role: CellRole, extra: Partial<Cell> = {}): Cell {
  return { id, row, col, text, role, ...extra };
}

/**
 * Pizarra mutable que solo existe mientras se construye la solución.
 * Cada `snap()` congela una copia: el resultado público es un `Step[]` inmutable.
 */
export class Sketch {
  private readonly cells = new Map<string, Cell>();
  private readonly lines = new Map<string, Line>();
  private maxRow = 0;
  private maxCol = 0;

  put(c: Cell): void {
    this.cells.set(c.id, c);
    this.maxRow = Math.max(this.maxRow, c.row);
    this.maxCol = Math.max(this.maxCol, c.col + (c.span ?? 1) - 1);
  }

  get(id: string): Cell | undefined {
    return this.cells.get(id);
  }

  has(id: string): boolean {
    return this.cells.has(id);
  }

  remove(ids: Iterable<string>): void {
    for (const id of ids) this.cells.delete(id);
  }

  rule(l: Line): void {
    this.lines.set(l.id, l);
    this.maxRow = Math.max(this.maxRow, l.row + (l.kind === 'left' ? l.span - 1 : 0));
    this.maxCol = Math.max(this.maxCol, l.col + (l.kind === 'left' ? 0 : l.span - 1));
  }

  idsInRange(row: number, c0: number, c1: number): string[] {
    const out: string[] = [];
    for (const c of this.cells.values()) {
      if (c.row === row && c.col >= c0 && c.col <= c1 && c.role !== 'sign') out.push(c.id);
    }
    return out;
  }

  idsWhere(pred: (c: Cell) => boolean): string[] {
    return [...this.cells.values()].filter(pred).map((c) => c.id);
  }

  snap(text: string, active: readonly string[] = []): Step {
    const on = new Set(active);
    const cells = [...this.cells.values()].map((c) => Object.freeze(on.has(c.id) ? { ...c, active: true } : { ...c }));
    const lines = [...this.lines.values()].map((l) => Object.freeze({ ...l }));
    return Object.freeze({ cells: Object.freeze(cells), lines: Object.freeze(lines), text });
  }

  solution(op: Operation, steps: Step[], result: string, approximate = false, status: 'ok' | 'error' = 'ok'): Solution {
    return Object.freeze({
      op,
      status,
      steps: Object.freeze(steps),
      rows: this.maxRow + 1,
      cols: this.maxCol + 1,
      result,
      approximate,
    });
  }
}

export function errorSolution(op: Operation, headline: string, message: string): Solution {
  const sk = new Sketch();
  sk.put(cell('err', 0, 0, headline, 'error', { span: Math.max(6, headline.length + 2) }));
  return sk.solution(op, [sk.snap(message, ['err'])], '—', false, 'error');
}
