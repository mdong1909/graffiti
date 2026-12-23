/** A cell of a grid, by its row's and its column's place. */
export interface GridCellPlace {
  readonly row: number;
  readonly column: number;
}

/** What `gridKeyMove` needs of the key pressed. */
interface GridKey {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
}

/**
 * Where a key moves the focus in a grid of `rows` by `columns`, as screen readers' own shortcuts
 * and spreadsheets have it: the arrows a cell at a time, Home and End along the row, with Ctrl or
 * ⌘ to the grid's corners, and Page Up and Page Down by `page` rows. Null for any other key.
 */
export function gridKeyMove(
  { key, ctrlKey, metaKey }: GridKey,
  { row, column }: GridCellPlace,
  { rows, columns, page }: { rows: number; columns: number; page: number },
): GridCellPlace | null {
  const place = (nextRow: number, nextColumn: number): GridCellPlace => ({
    row: Math.max(0, Math.min(rows - 1, nextRow)),
    column: Math.max(0, Math.min(columns - 1, nextColumn)),
  });
  const far = ctrlKey || metaKey;
  switch (key) {
    case "ArrowDown":
      return place(far ? rows - 1 : row + 1, column);
    case "ArrowUp":
      return place(far ? 0 : row - 1, column);
    case "ArrowRight":
      return place(row, far ? columns - 1 : column + 1);
    case "ArrowLeft":
      return place(row, far ? 0 : column - 1);
    case "Home":
      return place(far ? 0 : row, 0);
    case "End":
      return place(far ? rows - 1 : row, columns - 1);
    case "PageDown":
      return place(row + page, column);
    case "PageUp":
      return place(row - page, column);
    default:
      return null;
  }
}
