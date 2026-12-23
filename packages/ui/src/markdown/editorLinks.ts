/**
 * Opening the formatting toolbar's link field, and the link the caret is in with what it would
 * become as a reference, for the editor's link toolbar (`EditorLinkMenu`). That is read with the
 * same `pasteLink` that turns a pasted link into a reference, so the toolbar offers exactly what
 * pasting the link again would do.
 */
import { getMarkRange } from "@tiptap/core";
import type { Editor } from "@tiptap/core";
import type { EditorState, Transaction } from "@tiptap/pm/state";

import type { PastedLink } from "./editorPaste.ts";
import { pastedLinkContent } from "./editorPaste.ts";

/** The formatting toolbar's bubble menu (`EditorBubbleMenu`), as transactions name it. */
export const FORMAT_MENU = "formatMenu";

const LINK_FIELD = "linkField";

/**
 * Whether the selection is text the formatting toolbar works on: not in a code block, which has no
 * formatting, nor an island or an image, which is one thing rather than text.
 */
export function hasFormattableSelection(editor: Editor): boolean {
  const { selection, doc } = editor.state;
  return (
    editor.isEditable &&
    !selection.empty &&
    // A node selection (an island, an image) carries the node it selected.
    !("node" in selection) &&
    !editor.isActive("codeBlock") &&
    doc.textBetween(selection.from, selection.to).trim() !== ""
  );
}

/**
 * Turns the formatting toolbar into the link field for the selected text. The toolbar is put in
 * the page at once rather than after its usual delay, so the field can take the focus as it's
 * drawn: anything typed before that would replace the selected text.
 */
export function openLinkField(editor: Editor): void {
  editor.view.dispatch(editor.state.tr.setMeta(FORMAT_MENU, "show").setMeta(LINK_FIELD, true));
}

/** Whether a transaction is `openLinkField`'s, which the toolbar answers by drawing the field. */
export function asksForLinkField(transaction: Transaction): boolean {
  return transaction.getMeta(LINK_FIELD) === true;
}

export type CaretLink = {
  from: number;
  to: number;
  href: string;
  /** What it would become: an island, or a link labeled as it's typed. */
  becomes: PastedLink;
};

/** The link around an empty selection, when it would read differently as a reference. */
export function caretLink(
  state: EditorState,
  pasteLink: (url: string) => PastedLink | null,
): CaretLink | null {
  const { selection, schema, doc } = state;
  const type = schema.marks["link"];
  if (!selection.empty || !type) {
    return null;
  }
  const range = getMarkRange(selection.$from, type);
  const href: unknown =
    range && doc.nodeAt(range.from)?.marks.find((m) => m.type === type)?.attrs["href"];
  if (!range || typeof href !== "string") {
    return null;
  }
  const becomes = pasteLink(href);
  if (!becomes || !pasteChangesLink(doc.textBetween(range.from, range.to), href, becomes)) {
    return null;
  }
  return { from: range.from, to: range.to, href, becomes };
}

/**
 * Whether showing a link as what `pasteLink` makes of it changes anything: always for an island,
 * and for a link only when its text or address would differ (a Jira link already labeled with
 * its key doesn't).
 */
export function pasteChangesLink(text: string, href: string, becomes: PastedLink): boolean {
  return "island" in becomes || becomes.text !== text || becomes.href !== href;
}

/** A link as the toolbar names it: without its scheme or a trailing slash. */
export function linkLabel(href: string): string {
  return href.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

/** Replaces the link with what it becomes, keeping the caret after it. */
export function showLinkAsReference(editor: Editor, link: CaretLink) {
  editor
    .chain()
    .focus()
    .insertContentAt({ from: link.from, to: link.to }, pastedLinkContent(link.href, link.becomes))
    .run();
}

/** Selects the whole link and opens the formatting toolbar's link field over it. */
export function editLink(editor: Editor, link: Pick<CaretLink, "from" | "to">) {
  editor.commands.setTextSelection({ from: link.from, to: link.to });
  openLinkField(editor);
}

/** Removes the link, keeping its text. */
export function unlink(editor: Editor, link: Pick<CaretLink, "from" | "to">) {
  const caret = editor.state.selection.from;
  editor
    .chain()
    .focus()
    .setTextSelection({ from: link.from, to: link.to })
    .unsetLink()
    .setTextSelection(caret)
    .run();
}
