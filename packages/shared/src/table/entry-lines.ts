/** A line someone types into. Cells are kept as typed, so what isn't a number can be shown as wrong. */
export type EntryLine = {
  id: number;
  /** By column key. A cell nobody has typed in is missing. */
  cells: Readonly<Record<string, string>>;
};

/** What was typed as a number, "$1,850" included, or null when it's empty or isn't one. */
export const parseAmount = (value: string | undefined) => {
  const digits = value?.replaceAll(/[$,\s]/g, "") ?? "";

  return /^(\d+\.?\d*|\.\d+)$/.test(digits) ? Number(digits) : null;
};

/** Whether something was typed that isn't an amount. An empty cell isn't wrong yet. */
export const isBadAmount = (value: string | undefined) =>
  (value ?? "").trim() !== "" && parseAmount(value) === null;

export const createLine = (lines: ReadonlyArray<EntryLine>): EntryLine => ({
  id: Math.max(0, ...lines.map((line) => line.id)) + 1,
  cells: {},
});

/**
 * Fills cells from the one pasted into, rightwards and down, as a spreadsheet copies them: tabs between
 * cells, a new line for each row and one at the end. An empty cell clears the one it lands on. Lines are
 * added where it runs out, and columns past the last are dropped.
 */
export const pasteCells = (
  lines: ReadonlyArray<EntryLine>,
  keys: ReadonlyArray<string>,
  text: string,
  row: number,
  column: number,
): Array<EntryLine> => {
  const next = [...lines];

  for (const [rowOffset, pastedRow] of text
    .replace(/\r?\n$/, "")
    .split(/\r?\n/)
    .entries()) {
    const line = next[row + rowOffset] ?? createLine(next);
    const cells = { ...line.cells };

    for (const [columnOffset, value] of pastedRow.split("\t").entries()) {
      const key = keys[column + columnOffset];

      if (key !== undefined) {
        cells[key] = value.trim();
      }
    }

    next[row + rowOffset] = { ...line, cells };
  }

  return next;
};
