import type { PickerItem, PickerSection } from "./pickerItems.ts";

/** A section's heading, the height of a row of cells. */
export const HEADER_HEIGHT = 30;
/** The weight and color controls under the first icon section's heading. */
export const STYLE_HEIGHT = 30;
/** A row of cells. */
export const ROW_HEIGHT = 34;

/** One line of the grid: a section's heading, or a row of its cells (null while it loads). */
export type PickerRow =
  | { kind: "header"; key: string; section: PickerSection; top: number; height: number }
  | {
      kind: "cells";
      key: string;
      section: PickerSection;
      top: number;
      height: number;
      items: ReadonlyArray<PickerItem> | null;
    };

/** Where every line of the grid sits, and how tall it is in all. */
export type PickerLayout = {
  rows: ReadonlyArray<PickerRow>;
  height: number;
  /** Each section's top, to jump to it from the bar and to see which one is in view. */
  tops: ReadonlyMap<string, number>;
};

/** The key of a section's heading in the grid. */
export function headerKey(section: string): string {
  return `${section}-header`;
}

/**
 * Lays the grid out with every row one height, so only the rows in view are drawn. A section
 * that hasn't loaded takes the room its `size` will need, so the sections below barely move once
 * it lands.
 */
export function layoutPicker(
  sections: ReadonlyArray<PickerSection>,
  columns: number,
): PickerLayout {
  const rows: Array<PickerRow> = [];
  const tops = new Map<string, number>();
  let top = 0;
  for (const section of sections) {
    tops.set(section.id, top);
    const height = HEADER_HEIGHT + (section.styled ? STYLE_HEIGHT : 0);
    rows.push({ kind: "header", key: headerKey(section.id), section, top, height });
    top += height;
    const count = section.items?.length ?? section.size;
    for (let start = 0; start < count; start += columns) {
      rows.push({
        kind: "cells",
        key: `${section.id}-${start}`,
        section,
        top,
        height: ROW_HEIGHT,
        items: section.items ? section.items.slice(start, start + columns) : null,
      });
      top += ROW_HEIGHT;
    }
  }
  return { rows, height: top, tops };
}

/** The section whose heading was last passed at `offset`: the one the bar marks. */
export function sectionAt(layout: PickerLayout, offset: number): string | null {
  let current: string | null = null;
  for (const [id, top] of layout.tops) {
    if (top > offset + 1) {
      break;
    }
    current = id;
  }
  return current;
}

/** A cell by its row among the grid's rows of loaded cells, and its column. */
export type PickerCell = { row: number; column: number };

/** The grid's rows of loaded cells, in order, which the arrow keys move between. */
export function cellRows(layout: PickerLayout): ReadonlyArray<ReadonlyArray<PickerItem>> {
  return layout.rows.flatMap((row) => (row.kind === "cells" && row.items ? [row.items] : []));
}

/**
 * Where an arrow key moves from `cell`: left and right run on across rows, up and down keep the
 * column or land on a shorter row's last cell. Off the grid's ends it stays put.
 */
export function moveCell(
  rows: ReadonlyArray<ReadonlyArray<PickerItem>>,
  cell: PickerCell,
  key: "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown",
): PickerCell {
  const width = (row: number) => rows[row]?.length ?? 0;
  switch (key) {
    case "ArrowLeft":
      if (cell.column > 0) {
        return { row: cell.row, column: cell.column - 1 };
      }
      return cell.row > 0 ? { row: cell.row - 1, column: width(cell.row - 1) - 1 } : cell;
    case "ArrowRight":
      if (cell.column < width(cell.row) - 1) {
        return { row: cell.row, column: cell.column + 1 };
      }
      return cell.row < rows.length - 1 ? { row: cell.row + 1, column: 0 } : cell;
    case "ArrowUp":
      return cell.row > 0
        ? { row: cell.row - 1, column: Math.min(cell.column, width(cell.row - 1) - 1) }
        : cell;
    case "ArrowDown":
      return cell.row < rows.length - 1
        ? { row: cell.row + 1, column: Math.min(cell.column, width(cell.row + 1) - 1) }
        : cell;
  }
}
