import { lastAtOrBefore } from "@graffiti/shared/long-list/index.ts";

/** A node in a tree drawn as rows: a trace's spans, a call tree, coordinators and their workers. */
export interface ChartTreeRow<N> {
  readonly node: N;
  readonly depth: number;
  readonly hasChildren: boolean;
  readonly collapsed: boolean;
}

/**
 * A tree's nodes as rows, depth first, leaving out the children of collapsed nodes: what a
 * waterfall or a call tree draws, one row each.
 */
export function flattenChartTree<N>(
  roots: ReadonlyArray<N>,
  children: (node: N) => ReadonlyArray<N>,
  id: (node: N) => string,
  collapsed: ReadonlySet<string>,
): Array<ChartTreeRow<N>> {
  const rows: Array<ChartTreeRow<N>> = [];
  const stack: Array<{ node: N; depth: number }> = [];
  for (const node of roots.toReversed()) {
    stack.push({ node, depth: 0 });
  }
  for (let entry = stack.pop(); entry; entry = stack.pop()) {
    const { node, depth } = entry;
    const kids = children(node);
    const closed = collapsed.has(id(node));
    rows.push({ node, depth, hasChildren: kids.length > 0, collapsed: closed });
    if (!closed) {
      for (const kid of kids.toReversed()) {
        stack.push({ node: kid, depth: depth + 1 });
      }
    }
  }
  return rows;
}

/** How many rows past the screen are laid out on each side, and how far a scroll goes before laying out again. */
export const ROW_CHUNK = 32;

/** The rows to lay out, `from` up to but not including `to`. */
export interface ChartRowWindow {
  from: number;
  to: number;
}

/**
 * The rows to lay out for a scroll position: those on screen and up to `ROW_CHUNK` more on each
 * side, moving in whole chunks so scrolling lays out again once per chunk, not once per pixel.
 */
export function chartRowWindow(
  scrollTop: number,
  viewport: number,
  rowHeight: number,
  count: number,
): ChartRowWindow {
  const chunk = Math.floor(Math.max(0, scrollTop) / rowHeight / ROW_CHUNK);
  const from = Math.max(0, (chunk - 1) * ROW_CHUNK);
  const visible = Math.ceil(viewport / rowHeight);
  const to = Math.min(count, (chunk + 2) * ROW_CHUNK + visible);
  return { from, to };
}

/**
 * The rows' scroll box: as tall as the rows, or, when they don't all fit in the `room` a chart's
 * `maxHeight` leaves once its header and footer are drawn, the rows that fit whole, so the box
 * never ends partway through a row. At least one row, even where the room is smaller.
 */
export function chartRowsViewport(
  room: number,
  geometry: ChartRowGeometry,
  rowHeight: number,
): number {
  if (geometry.total <= room) {
    return Math.max(rowHeight, geometry.total);
  }
  const cut = geometry.rowAt(room);
  return cut === 0 ? geometry.top(0) + rowHeight : geometry.start(cut);
}

/** Rows narrower than this put each row's name on a line of its own above its marks. */
export const ROW_STACK_WIDTH = 640;

/** How tall a row's name line is when names sit above their marks. */
export const ROW_NAME_LINE = 20;

/** How far each level of a tree's rows indents its name. */
export const ROW_INDENT = 12;

/**
 * Where rows sit, in pixels from the first row's top. Side by side with their names, each row is
 * `rowHeight` tall at `index * rowHeight`. With names stacked, a row gets a name line above its
 * marks, unless it's lineless: a heading whose name sits inside it, or a row that carries on the
 * one above (a lane's second row of bars), whose marks stay against the row above.
 */
export interface ChartRowGeometry {
  /** Every row's height together. */
  readonly total: number;
  /** Whether names sit on a line of their own above their marks. */
  readonly stacked: boolean;
  /** The top of row `index`'s marks; its name line, if it has one, is just above. */
  top(index: number): number;
  /** The top of row `index`, its name line included. */
  start(index: number): number;
  /** Whether row `index` has a name line. */
  hasLine(index: number): boolean;
  /** The row at pixel `y`, kept inside the rows. */
  rowAt(y: number): number;
  /** A y a layout placed at `index * rowHeight` plus an offset, moved to where its row's marks sit. */
  place(y: number): number;
  /** As `place`, for where something ends, so a mark ending on a row's bottom stays above the next row's name. */
  placeEnd(y: number): number;
  /** `place` undone: the y a layout would use for pixel `y`. */
  unplace(y: number): number;
}

/**
 * The geometry of `count` rows `rowHeight` tall, with names stacked when `stacked`; `lineless`
 * says which rows get no name line. Stacked, it reads every row once, so give it only rows that
 * are all there, not a source that makes them on demand.
 */
export function rowGeometry(
  count: number,
  rowHeight: number,
  stacked: boolean,
  lineless?: (index: number) => boolean,
): ChartRowGeometry {
  const line = stacked ? ROW_NAME_LINE : 0;
  // How many name lines there are down to each row, its own included; none side by side.
  const lines = stacked ? new Float64Array(count) : null;
  let seen = 0;
  for (let index = 0; lines && index < count; index += 1) {
    if (!(lineless?.(index) ?? false)) {
      seen += 1;
    }
    lines[index] = seen;
  }
  const linesTo = (index: number) => lines?.[index] ?? 0;
  const clamp = (index: number) => Math.max(0, Math.min(count - 1, index));
  const hasLine = (index: number) => linesTo(index) > (index === 0 ? 0 : linesTo(index - 1));
  const top = (index: number) => index * rowHeight + linesTo(index) * line;
  const start = (index: number) => top(index) - (hasLine(index) ? line : 0);
  const inRow = (y: number, index: number) => top(index) + (y - index * rowHeight);
  const rowAt = (y: number) => {
    if (!stacked) {
      return clamp(Math.floor(y / rowHeight));
    }
    return lastAtOrBefore(count, start, y);
  };
  return {
    total: count * rowHeight + seen * line,
    stacked,
    top,
    start,
    hasLine,
    rowAt,
    place: (y) => (stacked ? inRow(y, clamp(Math.floor(y / rowHeight))) : y),
    placeEnd: (y) => (stacked ? inRow(y, clamp(Math.ceil(y / rowHeight) - 1)) : y),
    unplace(y) {
      if (!stacked) {
        return y;
      }
      const index = rowAt(y);
      return index * rowHeight + Math.max(0, y - top(index));
    },
  };
}
