import type { CSSProperties, ReactNode } from "react";

import type { GridColumnPart, LongGridColumn } from "./useGridColumns.ts";

import classes from "./LongGrid.module.css";

export function partKey(part: GridColumnPart<LongGridColumn>): string {
  return part.kind === "gap" ? part.key : `column ${part.column.id}`;
}

/** One row of a `LongGrid`: the cells near the screen, between spaces for the rest. */
export function GridRow<Column extends LongGridColumn>({
  id,
  index,
  across,
  height,
  children,
}: {
  /** The row's key; null for a placeholder. */
  id: string | null;
  index: number;
  across: ReadonlyArray<GridColumnPart<Column>>;
  /** How tall a placeholder is, since what it holds is shorter than what it stands for. */
  height?: number | undefined;
  children: (column: Column) => ReactNode;
}) {
  return (
    <div
      role="row"
      style={height === undefined ? undefined : { height }}
      className={classes.row}
      data-row={id ?? undefined}
      // The headings are the first row.
      aria-rowindex={index + 2}
    >
      {across.map((part, at) => (
        <GridCell key={partKey(part)} part={part} before={across[at - 1]} next={across[at + 1]}>
          {children}
        </GridCell>
      ))}
    </div>
  );
}

/** A cell, a column's heading, or the space for the columns that aren't drawn. */
export function GridCell<Column extends LongGridColumn>({
  part,
  before,
  next,
  heads = false,
  children,
}: {
  part: GridColumnPart<Column>;
  before: GridColumnPart<Column> | undefined;
  next: GridColumnPart<Column> | undefined;
  /** Draws a heading rather than a cell. */
  heads?: boolean | undefined;
  children: (column: Column) => ReactNode;
}) {
  if (part.kind === "gap") {
    return <div role="presentation" className={classes.gap} style={{ width: part.width }} />;
  }
  const { column, index, inset } = part;
  const style: CSSProperties = {
    flex: `${column.fill ? 1 : 0} 0 ${column.width}px`,
    ...(column.pinned === "start" && { left: inset }),
    ...(column.pinned === "end" && { right: inset }),
  };
  return (
    <div
      role={heads ? "columnheader" : "gridcell"}
      aria-colindex={index + 1}
      tabIndex={heads ? undefined : -1}
      className={classes.cell}
      style={style}
      data-column={heads ? undefined : column.id}
      data-pinned={column.pinned}
      data-edge={
        (column.pinned === "start" && !isPinned(next, "start") && "start") ||
        (column.pinned === "end" && !isPinned(before, "end") && "end") ||
        undefined
      }
    >
      {children(column)}
    </div>
  );
}

function isPinned(part: GridColumnPart<LongGridColumn> | undefined, side: "start" | "end") {
  return part?.kind === "column" && part.column.pinned === side;
}
