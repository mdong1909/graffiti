/**
 * Tables as Markdown has them: the first row is always the header and no other row is. Adding a
 * row above the header, or deleting it, would otherwise leave a table the editor draws one way
 * and Markdown writes another, so the editor keeps every table to that shape after each change.
 */
import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import type { EditorState, Transaction } from "@tiptap/pm/state";

/** Turns cells in each table's first row into header cells and header cells below it into cells. */
export function fixHeaderRows(state: EditorState): Transaction | null {
  const { tableHeader, tableCell } = state.schema.nodes;
  if (!tableHeader || !tableCell) {
    return null;
  }
  const fixes: Array<{ pos: number; header: boolean }> = [];
  state.doc.descendants((node, pos) => {
    if (node.type.name !== "table") {
      return true;
    }
    node.forEach((row, rowOffset, rowIndex) => {
      row.forEach((cell, cellOffset) => {
        const header = rowIndex === 0;
        if ((cell.type === tableHeader) !== header) {
          fixes.push({ pos: pos + 1 + rowOffset + 1 + cellOffset, header });
        }
      });
    });
    return false;
  });
  if (fixes.length === 0) {
    return null;
  }
  // Changing a cell's type keeps its size, so every position stays where it was.
  const tr = state.tr;
  for (const { pos, header } of fixes) {
    tr.setNodeMarkup(pos, header ? tableHeader : tableCell);
  }
  return tr;
}

/** Keeps each table's header in its first row, as Markdown writes it. */
export const TableHeaderRow = Extension.create({
  name: "tableHeaderRow",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction: (transactions, _old, state) =>
          transactions.some((tr) => tr.docChanged) ? fixHeaderRows(state) : null,
      }),
    ];
  },
});
