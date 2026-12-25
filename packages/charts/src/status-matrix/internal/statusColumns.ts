import type { StatusColumn } from "../matrix.ts";

/** Where each column sits across the grid, in columns, and each group's extent. */
export interface StatusColumnLayout {
  readonly x: ReadonlyArray<number>;
  readonly groups: ReadonlyArray<{
    readonly label: string;
    readonly from: number;
    readonly to: number;
  }>;
  /** The grid's width, in columns. */
  readonly span: number;
}

/**
 * The columns side by side, with `gap` columns between groups so each group reads as a block: a
 * fraction of a column, for a gap a few pixels wide.
 */
export function statusColumnLayout(
  columns: ReadonlyArray<StatusColumn>,
  gap: number,
): StatusColumnLayout {
  const x: Array<number> = [];
  const groups: Array<{ label: string; from: number; to: number }> = [];
  let at = 0;
  columns.forEach((column, index) => {
    if (index > 0 && columns[index - 1]?.group !== column.group) {
      at += gap;
    }
    const last = groups.at(-1);
    if (last && last.label === column.group) {
      last.to = at + 1;
    } else {
      groups.push({ label: column.group, from: at, to: at + 1 });
    }
    x.push(at);
    at += 1;
  });
  return { x, groups, span: Math.max(1, at) };
}
