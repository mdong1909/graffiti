import type { Icon } from "@phosphor-icons/react";

import { markId } from "../core/internal/markId.ts";
import type { ChartPaint } from "../core/paint.ts";

/** A state a cell can be in: its name, its color, and how much attention it needs. */
export interface MatrixCellState {
  readonly label: string;
  readonly paint: ChartPaint;
  /** 0 for fine or idle, higher for worse; rows sort by it, and 2 or more counts as trouble. */
  readonly rank: number;
  /** Drawn faint, stronger with the cell's `amount`, so trouble stands out: healthy. */
  readonly quiet?: boolean | undefined;
}

/** A thing down the side: a service, a host. */
export interface StatusRow {
  readonly id: string;
  readonly label: string;
}

/** A place across the top: a location, a project. Columns of a group sit together. */
export interface StatusColumn {
  readonly id: string;
  readonly label: string;
  readonly group: string;
}

/** One row's state in one column; a matrix's own cells add their numbers. */
export interface StatusCell {
  /** A key of the matrix's `states`. */
  readonly state: string;
  /** From 0 to 1, how strong a quiet state draws, so healthy cells darken as errors rise. */
  readonly amount?: number | undefined;
  /** Striped: silenced, paused. */
  readonly hatched?: boolean | undefined;
}

/**
 * A cell's id, from its row's and its column's: what `StatusMatrix`'s `selected` and
 * `initialSelected` take and `onSelect` hands back, whatever the two ids hold.
 */
export function statusCellId(row: string, column: string): string {
  return markId(row, column);
}

/** A line of a cell's tooltip: its error rate, its latency. */
export interface StatusFact {
  readonly label: string;
  readonly value: string;
}

/** Another way to color cells, offered under Color by beside State. */
export interface StatusMeasure<C extends StatusCell = StatusCell> {
  readonly value: string;
  readonly label: string;
  readonly icon: Icon;
  /** A cell's color by this measure, or null to keep its state's (a cell with nothing measured). */
  readonly paint: (cell: C) => ChartPaint | null;
}

/** How badly a row needs attention: the sum of its cells' ranks squared, so one failure outweighs a few slow cells. */
export function rowWeight(
  cells: ReadonlyArray<StatusCell | null>,
  states: Readonly<Record<string, MatrixCellState>>,
): number {
  let weight = 0;
  for (const cell of cells) {
    weight += (cell ? (states[cell.state]?.rank ?? 0) : 0) ** 2;
  }
  return weight;
}

/** The rows' order: worst first, or by name. */
export function rowOrder(
  rows: ReadonlyArray<StatusRow>,
  cells: ReadonlyArray<ReadonlyArray<StatusCell | null>>,
  states: Readonly<Record<string, MatrixCellState>>,
  byName: boolean,
): Array<number> {
  const weights = rows.map((_, index) => rowWeight(cells[index] ?? [], states));
  return rows
    .map((_, index) => index)
    .sort((a, b) =>
      byName
        ? (rows[a]?.label ?? "").localeCompare(rows[b]?.label ?? "")
        : (weights[b] ?? 0) - (weights[a] ?? 0),
    );
}

/** A row's cells that need attention (rank 2 or more), and the worst rank among them. */
export interface RowTrouble {
  readonly count: number;
  readonly worst: number;
}

export function rowTrouble(
  cells: ReadonlyArray<StatusCell | null>,
  states: Readonly<Record<string, MatrixCellState>>,
): RowTrouble {
  let count = 0;
  let worst = 0;
  for (const cell of cells) {
    const rank = cell ? (states[cell.state]?.rank ?? 0) : 0;
    if (rank >= 2) {
      count += 1;
      worst = Math.max(worst, rank);
    }
  }
  return { count, worst };
}

/** How many cells are in each state, in the states' order, leaving out states no cell is in. */
export function stateCounts(
  cells: ReadonlyArray<ReadonlyArray<StatusCell | null>>,
  states: Readonly<Record<string, MatrixCellState>>,
): Array<{ readonly state: string; readonly count: number }> {
  const counts = new Map<string, number>();
  for (const row of cells) {
    for (const cell of row) {
      if (cell) {
        counts.set(cell.state, (counts.get(cell.state) ?? 0) + 1);
      }
    }
  }
  return Object.keys(states).flatMap((state) => {
    const count = counts.get(state) ?? 0;
    return count > 0 ? [{ state, count }] : [];
  });
}
