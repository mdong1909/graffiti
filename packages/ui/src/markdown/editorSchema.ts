/**
 * The editor's schema: every node and mark the Markdown converter (`editorDocument.ts`) reads
 * and writes, and nothing Markdown can't hold (StarterKit's underline is off). Behavior that isn't
 * schema (menus, paste handling, highlighting) is added by `MarkdownEditor`.
 */
import type { AnyExtension } from "@tiptap/core";
import { mergeAttributes, Node } from "@tiptap/core";
import { CodeBlock } from "@tiptap/extension-code-block";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableCell, TableHeader, TableKit } from "@tiptap/extension-table";
import { StarterKit } from "@tiptap/starter-kit";

import { referenceCards } from "./editorCards.ts";
import { imageNode } from "./editorImageNode.tsx";
import { islandNode } from "./islandNode.tsx";
import type { Island } from "./islands.ts";

export function editorSchema(
  islands: ReadonlyArray<Island>,
  { allowImage }: { allowImage?: ((src: string) => boolean) | undefined } = {},
): Array<AnyExtension> {
  return [
    StarterKit.configure({
      underline: false,
      codeBlock: false,
      link: { openOnClick: false, autolink: true, linkOnPaste: false, defaultProtocol: "https" },
    }),
    CodeBlockWithMeta,
    TaskList,
    TaskItem.configure({ nested: true }),
    TableKit.configure({ table: { resizable: false }, tableCell: false, tableHeader: false }),
    // Lines of text only: Markdown has no list, quote, or code block inside a cell.
    TableCell.extend({ content: "paragraph+" }),
    TableHeader.extend({ content: "paragraph+" }),
    imageNode(allowImage),
    MarkdownBlock,
    MarkdownInline,
    ...islands.map((island) => islandNode(island, islands)),
    referenceCards(islands),
  ];
}

/** A fence keeps what follows its language (`title="a.ts" {3-5}`), which Words reads. */
const CodeBlockWithMeta = CodeBlock.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      meta: { default: null, rendered: false },
    };
  },
});

/** Block Markdown the editor has no node for (raw HTML, footnotes), kept as written. */
const MarkdownBlock = Node.create({
  name: "markdownBlock",
  group: "block",
  atom: true,
  addAttributes() {
    return { source: { default: "", rendered: false } };
  },
  parseHTML() {
    return [
      {
        tag: "pre[data-markdown-source]",
        getAttrs: (element) => ({ source: element.textContent ?? "" }),
      },
    ];
  },
  renderHTML({ node, HTMLAttributes }) {
    return [
      "pre",
      mergeAttributes(HTMLAttributes, { "data-markdown-source": "" }),
      String(node.attrs["source"]),
    ];
  },
});

/** Inline Markdown the editor has no node for (inline HTML, a footnote reference). */
const MarkdownInline = Node.create({
  name: "markdownInline",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes() {
    return { source: { default: "", rendered: false } };
  },
  parseHTML() {
    return [
      {
        tag: "code[data-markdown-source]",
        getAttrs: (element) => ({ source: element.textContent ?? "" }),
      },
    ];
  },
  renderHTML({ node, HTMLAttributes }) {
    return [
      "code",
      mergeAttributes(HTMLAttributes, { "data-markdown-source": "" }),
      String(node.attrs["source"]),
    ];
  },
  renderText({ node }) {
    return String(node.attrs["source"]);
  },
});
