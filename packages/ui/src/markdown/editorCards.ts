/**
 * References standing alone as cards in the editor, by the same rule as `<Markdown>`
 * (`referenceCards.ts`): a top-level paragraph holding nothing but references with cards draws
 * them as a row of cards. A plugin works it out again on every change, so typing a word beside
 * a card turns it back into an inline reference, and marks each such island with a node
 * decoration that its view reads (`islandNode.tsx`).
 */
import { Extension } from "@tiptap/core";
import type { Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { EditorState } from "@tiptap/pm/state";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

import type { Island } from "./islands.ts";
import { isCardRow, VIEW_ATTRIBUTE } from "./referenceCards.ts";
import type { CardRowPart } from "./referenceCards.ts";

import classes from "./editor.module.css";

const CARD = "referenceCard";
const cardsKey = new PluginKey<DecorationSet>("referenceCards");

/** Whether an island's decorations say it draws as a card. */
export function cardIn(decorations: ReadonlyArray<{ spec: unknown }>): boolean {
  return decorations.some(
    ({ spec }) => typeof spec === "object" && spec !== null && Object.hasOwn(spec, CARD),
  );
}

/** The extension that marks references standing alone as cards. */
export function referenceCards(islands: ReadonlyArray<Island>) {
  const byName = new Map(islands.map((island) => [island.name, island]));
  return Extension.create({
    name: "referenceCards",
    addProseMirrorPlugins() {
      return [
        new Plugin<DecorationSet>({
          key: cardsKey,
          state: {
            init: (_, state) => decorate(state.doc, byName),
            apply: (transaction, decorations) =>
              transaction.docChanged ? decorate(transaction.doc, byName) : decorations,
          },
          props: {
            decorations(state) {
              return this.getState(state);
            },
          },
        }),
      ];
    },
  });
}

/** A paragraph's children as `isCardRow` weighs them; `asCard` reads that child without its `view`. */
function partsOf(
  paragraph: ProseMirrorNode,
  byName: ReadonlyMap<string, Island>,
  asCard?: number,
): Array<CardRowPart> {
  const parts: Array<CardRowPart> = [];
  paragraph.forEach((child, _offset, index) => {
    if (child.isText) {
      parts.push((child.text ?? "").trim() === "" ? { type: "space" } : { type: "other" });
      return;
    }
    if (child.type.name === "hardBreak") {
      parts.push({ type: "space" });
      return;
    }
    const island = byName.get(child.type.name);
    if (!island) {
      parts.push({ type: "other" });
      return;
    }
    const attrs = index === asCard ? { ...child.attrs, [VIEW_ATTRIBUTE]: null } : child.attrs;
    parts.push({ type: "reference", card: island.canCard(attrs) });
  });
  return parts;
}

function decorate(doc: ProseMirrorNode, byName: ReadonlyMap<string, Island>): DecorationSet {
  const decorations: Array<Decoration> = [];
  doc.forEach((block, offset) => {
    if (block.type.name !== "paragraph" || !isCardRow(partsOf(block, byName))) {
      return;
    }
    decorations.push(
      Decoration.node(offset, offset + block.nodeSize, {
        ...(classes.cardRow !== undefined && { class: classes.cardRow }),
      }),
    );
    block.forEach((child, childOffset) => {
      if (byName.has(child.type.name)) {
        const from = offset + 1 + childOffset;
        decorations.push(
          Decoration.node(from, from + child.nodeSize, { "data-view": "card" }, { [CARD]: true }),
        );
      }
    });
  });
  return DecorationSet.create(doc, decorations);
}

/** A reference in the editor, and what its toolbar and right-click menu can do to it. */
export type EditorReference = {
  pos: number;
  /** What kind of thing it names ("Wiki page"), for the toolbar's label; null when unsaid. */
  kind: string | null;
  /** Where it goes, for Open and Copy link; null for one without a card. */
  href: string | null;
  /** Drawn as a card now. */
  card: boolean;
  /** Kept inline with `view="link"`, and a card again without it. */
  canShowAsCard: boolean;
};

/** The reference selected as a whole in the editor, or null when the selection isn't one. */
export function selectedReference(
  state: EditorState,
  islands: ReadonlyArray<Island>,
): EditorReference | null {
  const { selection } = state;
  // A node selection (an island, an image) carries the node it selected.
  if (!("node" in selection) || !isNode(selection.node)) {
    return null;
  }
  return referenceAt(state, islands, selection.from);
}

/** The reference at `pos`, or null when what's there isn't a reference. */
export function referenceAt(
  state: EditorState,
  islands: ReadonlyArray<Island>,
  pos: number,
): EditorReference | null {
  const node = state.doc.nodeAt(pos);
  const island = node && islands.find((each) => each.name === node.type.name);
  if (!node || !island?.reference || island.key(node.attrs) === null) {
    return null;
  }
  const card = (cardsKey.getState(state)?.find(pos, pos + node.nodeSize) ?? []).some((decoration) =>
    cardIn([decoration]),
  );
  const $pos = state.doc.resolve(pos);
  const canShowAsCard =
    node.attrs[VIEW_ATTRIBUTE] === "link" &&
    $pos.depth === 1 &&
    $pos.parent.type.name === "paragraph" &&
    isCardRow(
      partsOf($pos.parent, new Map(islands.map((each) => [each.name, each])), $pos.index()),
    );
  return { pos, kind: island.kind(node.attrs), href: island.href(node.attrs), card, canShowAsCard };
}

function isNode(value: unknown): value is ProseMirrorNode {
  return typeof value === "object" && value !== null && "nodeSize" in value && "attrs" in value;
}

/** Shows a reference as a link where it stands (`view="link"`), or as a card again. */
export function showReferenceAs(editor: Editor, pos: number, view: "link" | "card") {
  editor
    .chain()
    .focus()
    .command(({ tr }) => {
      tr.setNodeAttribute(pos, VIEW_ATTRIBUTE, view === "link" ? "link" : null);
      return true;
    })
    .setNodeSelection(pos)
    .run();
}

/** Replaces a reference with its label as plain text, what it says without being a reference. */
export function showReferenceAsText(editor: Editor, pos: number) {
  const node = editor.state.doc.nodeAt(pos);
  const label: unknown = node?.attrs["label"];
  if (node && typeof label === "string" && label !== "") {
    editor
      .chain()
      .focus()
      .insertContentAt({ from: pos, to: pos + node.nodeSize }, { type: "text", text: label })
      .run();
  }
}

/** Removes a reference from the document. */
export function deleteReference(editor: Editor, pos: number) {
  const node = editor.state.doc.nodeAt(pos);
  if (node) {
    editor
      .chain()
      .focus()
      .deleteRange({ from: pos, to: pos + node.nodeSize })
      .run();
  }
}
