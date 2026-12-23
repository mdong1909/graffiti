import { referenceLengths } from "@graffiti/shared/markdown/referenceLengths.ts";
import { Menu } from "@mantine/core";
import type { Editor } from "@tiptap/core";
import { mergeAttributes, Node } from "@tiptap/core";
import type { Attributes } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import type { ReactNodeViewProps } from "@tiptap/react";
import type { MouseEvent } from "react";

import { ContextMenu } from "../ContextMenu.tsx";
import { ReferenceEmbed } from "../ReferenceEmbed.tsx";
import { ReferenceLengthProvider } from "../ReferenceLengthProvider.tsx";
import { cardIn, referenceAt } from "./editorCards.ts";
import type { Island } from "./islands.ts";
import { referenceActions } from "./referenceActions.ts";

import classes from "./editor.module.css";

/**
 * An island as the editor's node: inline and atomic, with the directive's label and attributes
 * as its attributes, drawn by the island's own component, so it looks as it does in
 * `<Markdown>`. Copying it carries the attributes as `data-*` on a span, so pasting it into
 * another editor keeps it. Repeat mentions of a reference, and mentions in headings and table
 * cells, draw compact, as in `<Markdown>`. A reference standing alone on its line draws as its
 * card (`editorCards.ts`). Right-clicking a reference, card or inline, lists the actions its
 * toolbar has (`referenceActions`), in the same order.
 */
export function islandNode(island: Island, islands: ReadonlyArray<Island>) {
  const attributes: Attributes = {};
  for (const name of ["label", ...island.attributes]) {
    attributes[name] = {
      default: null,
      parseHTML: (element) => element.getAttribute(`data-${name}`),
      renderHTML: (attrs) => {
        const value: unknown = attrs[name];
        return typeof value === "string" ? { [`data-${name}`]: value } : {};
      },
    };
  }
  return Node.create({
    name: island.name,
    group: "inline",
    inline: true,
    atom: true,
    selectable: true,
    addAttributes() {
      return attributes;
    },
    parseHTML() {
      return [{ tag: `span[data-island="${island.name}"]` }];
    },
    renderHTML({ node, HTMLAttributes }) {
      return [
        "span",
        mergeAttributes({ "data-island": island.name }, HTMLAttributes),
        String(node.attrs["label"] ?? ""),
      ];
    },
    renderText({ node }) {
      return String(node.attrs["label"] ?? "");
    },
    addProseMirrorPlugins() {
      return island.reference ? [compactRepeats(island)] : [];
    },
    addNodeView() {
      return ReactNodeViewRenderer(
        (props: ReactNodeViewProps) => <IslandView island={island} islands={islands} {...props} />,
        {
          as: "span",
          // TipTap skips drawing again when only the decorations change, so a mention that
          // becomes the first (the one before it deleted) would stay compact, and one that
          // comes to stand alone would stay inline.
          update: ({ oldNode, newNode, oldDecorations, newDecorations, updateProps }) => {
            if (
              newNode !== oldNode ||
              compactIn(oldDecorations) !== compactIn(newDecorations) ||
              cardIn(oldDecorations) !== cardIn(newDecorations)
            ) {
              updateProps();
            }
            return true;
          },
        },
      );
    },
  });
}

function IslandView({
  island,
  islands,
  node,
  selected,
  decorations,
  editor,
  getPos,
}: ReactNodeViewProps & { island: Island; islands: ReadonlyArray<Island> }) {
  // Worked out when the menu opens, so it reads the document as it is then.
  const actions =
    editor.isEditable && island.reference
      ? () => <ReferenceMenuItems editor={editor} islands={islands} pos={getPos()} />
      : undefined;
  const card = cardIn(decorations) ? island.drawCard(node.attrs) : null;
  if (card) {
    return (
      <NodeViewWrapper as="span" className={classes.cardIsland} onClick={keepInEditor}>
        <ReferenceEmbed
          href={island.href(node.attrs) ?? undefined}
          selected={selected}
          actions={actions}
        >
          {card}
        </ReferenceEmbed>
      </NodeViewWrapper>
    );
  }
  const shown = island.draw(node.attrs);
  const compact = compactIn(decorations);
  const drawn =
    shown && compact ? (
      <ReferenceLengthProvider length="compact">{shown}</ReferenceLengthProvider>
    ) : (
      shown
    );
  const content = drawn ?? String(node.attrs["label"] ?? "");
  // The wrapper stays outermost, with the menu inside it: TipTap throws unless a node view's
  // first element is its NodeViewWrapper.
  return (
    <NodeViewWrapper
      as="span"
      className={classes.island}
      data-selected={selected || undefined}
      onClick={keepInEditor}
    >
      {actions ? (
        <ContextMenu items={actions} linkItems={false}>
          {content}
        </ContextMenu>
      ) : (
        content
      )}
    </NodeViewWrapper>
  );
}

/** A reference's actions as right-click menu items, the same as its toolbar's. */
function ReferenceMenuItems({
  editor,
  islands,
  pos,
}: {
  editor: Editor;
  islands: ReadonlyArray<Island>;
  pos: number | undefined;
}) {
  const reference = pos === undefined ? null : referenceAt(editor.state, islands, pos);
  if (!reference) {
    return null;
  }
  return referenceActions(editor, reference).map((action) => (
    <Menu.Item
      key={action.id}
      {...(action.danger && { color: "red" })}
      leftSection={<action.icon size={14} />}
      onClick={action.run}
    >
      {action.menuLabel ?? action.label}
    </Menu.Item>
  ));
}

/** A click on an island selects it rather than following the link it draws. */
function keepInEditor(event: MouseEvent) {
  event.preventDefault();
}

const COMPACT = "referenceCompact";

function compactIn(decorations: ReadonlyArray<{ spec: unknown }>): boolean {
  return decorations.some(
    ({ spec }) => typeof spec === "object" && spec !== null && Object.hasOwn(spec, COMPACT),
  );
}

/** Nodes whose references are tight, so they draw compact. */
const TIGHT = new Set(["heading", "tableCell", "tableHeader"]);

/**
 * Marks this island's references that should draw compact (repeats, and those in headings and
 * table cells) with a node decoration, which its view reads. Worked out again on every change
 * to the document, so deleting the first mention makes the next one full.
 */
function compactRepeats(island: Island): Plugin<DecorationSet> {
  const decorate = (doc: ProseMirrorNode): DecorationSet => {
    const found: Array<{ from: number; to: number; key: string | null; tight: boolean }> = [];
    doc.descendants((node, pos) => {
      if (node.type.name !== island.name) {
        return true;
      }
      const $pos = doc.resolve(pos);
      let tight = false;
      for (let depth = $pos.depth; depth > 0; depth--) {
        if (TIGHT.has($pos.node(depth).type.name)) {
          tight = true;
        }
      }
      found.push({ from: pos, to: pos + node.nodeSize, key: island.key(node.attrs), tight });
      return false;
    });
    const lengths = referenceLengths(found, "full");
    return DecorationSet.create(
      doc,
      found.flatMap(({ from, to }, index) =>
        lengths[index] === "compact"
          ? [Decoration.node(from, to, { "data-length": "compact" }, { [COMPACT]: true })]
          : [],
      ),
    );
  };
  return new Plugin<DecorationSet>({
    key: new PluginKey(`referenceLength:${island.name}`),
    state: {
      init: (_, state) => decorate(state.doc),
      apply: (transaction, decorations) =>
        transaction.docChanged ? decorate(transaction.doc) : decorations,
    },
    props: {
      decorations(state) {
        return this.getState(state);
      },
    },
  });
}
