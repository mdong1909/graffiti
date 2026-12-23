/** A list as copying reads it. */
export interface CopiedList {
  /** The drawn row around a node, by index; null when it's in none. */
  rowAround(node: Node): { readonly index: number; readonly element: Element } | null;
  isDrawn(index: number): boolean;
  rowText(index: number): string;
}

/**
 * The text a selection copies when it runs over rows that aren't drawn: what's selected of the
 * first and last rows, with the text of every row between them. Null when they're all on the
 * page, where the browser's own copy is right.
 */
export function copiedRows(selected: Range, list: CopiedList): string | null {
  const from = list.rowAround(selected.startContainer);
  const to = list.rowAround(selected.endContainer);
  if (from === null || to === null) {
    return null;
  }
  const between = Array.from(
    { length: Math.max(0, to.index - from.index - 1) },
    (_, offset) => from.index + 1 + offset,
  );
  if (between.every((index) => list.isDrawn(index))) {
    return null;
  }
  const first = selected.cloneRange();
  first.setEndAfter(from.element);
  const last = selected.cloneRange();
  last.setStartBefore(to.element);
  return [first.toString(), ...between.map((index) => list.rowText(index)), last.toString()].join(
    "\n",
  );
}
