import { parseGfmMarkdown } from "@graffiti/shared/markdown/markdownGfm.ts";
import { nodeText, toMarkdownString } from "@graffiti/shared/markdown/markdownTree.ts";
/**
 * Markdown to the editor's document (TipTap JSON) and back. Markdown is the stored format; the
 * JSON lives only while someone edits.
 *
 * Both directions go through mdast, with the parser and serializer settings Graffiti-style apps
 * write their Markdown with (`_` emphasis, `-` bullets, fenced code, directives), so a directive
 * the app wrote and nobody edited comes back byte for byte. Islands are directives the app
 * registered (`islands.ts`) and become nodes; anything the editor has no node for (raw HTML,
 * footnotes, reference definitions, block directives) is kept as written in a `markdownBlock` or
 * `markdownInline` node, so editing a document never drops what it can't show.
 *
 * Plain functions with no editor in them, so they run in tests and on the server.
 */
import type { JSONContent } from "@tiptap/core";
import type {
  BlockContent,
  Code,
  DefinitionContent,
  Heading,
  List,
  ListItem,
  Nodes,
  Paragraph,
  PhrasingContent,
  Root,
  RootContent,
  Table,
  TableCell,
  TableRow,
} from "mdast";
import type { TextDirective } from "mdast-util-directive";

import type { IslandSpec } from "./islands.ts";

type Block = BlockContent | DefinitionContent;
/** A mark on inline content, as the editor's JSON has it. */
type Mark = NonNullable<JSONContent["marks"]>[number];

// ---------------------------------------------------------------------------------------------
// Markdown to the document

/** Markdown as the editor's document. Islands not in `islands` stay text. */
export function markdownToDoc(markdown: string, islands: ReadonlyArray<IslandSpec>): JSONContent {
  const tree = parseGfmMarkdown(markdown);
  const reader = new Reader(markdown, new Map(islands.map((island) => [island.name, island])));
  const content = reader.blocks(tree.children);
  return { type: "doc", content: content.length > 0 ? content : [{ type: "paragraph" }] };
}

class Reader {
  private readonly source: string;
  private readonly islands: ReadonlyMap<string, IslandSpec>;

  constructor(source: string, islands: ReadonlyMap<string, IslandSpec>) {
    this.source = source;
    this.islands = islands;
  }

  /** The node as written. */
  private raw(node: Nodes): string {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    return start === undefined || end === undefined
      ? nodeText(node)
      : this.source.slice(start, end);
  }

  blocks(nodes: ReadonlyArray<RootContent>): Array<JSONContent> {
    return nodes.flatMap((node) => this.block(node));
  }

  private block(node: RootContent): Array<JSONContent> {
    switch (node.type) {
      case "paragraph":
        return [paragraph(this.inline(node.children, []))];
      case "heading":
        return [
          {
            type: "heading",
            attrs: { level: node.depth },
            ...content(this.inline(node.children, [])),
          },
        ];
      case "blockquote":
        return [{ type: "blockquote", content: orParagraph(this.blocks(node.children)) }];
      case "list":
        return [this.list(node)];
      case "code":
        return [
          {
            type: "codeBlock",
            attrs: { language: node.lang ?? null, meta: node.meta ?? null },
            ...content(node.value ? [{ type: "text", text: node.value }] : []),
          },
        ];
      case "thematicBreak":
        return [{ type: "horizontalRule" }];
      case "table":
        return [this.table(node)];
      default:
        // Raw HTML, definitions, footnotes and block directives: kept as written.
        return [{ type: "markdownBlock", attrs: { source: this.raw(node) } }];
    }
  }

  private list(node: List): JSONContent {
    const tasks = node.children.some((item) => typeof item.checked === "boolean");
    const items = node.children.map((item): JSONContent => {
      const content = startWithParagraph(this.blocks(item.children));
      return tasks
        ? { type: "taskItem", attrs: { checked: item.checked === true }, content }
        : { type: "listItem", content };
    });
    if (tasks) {
      return { type: "taskList", content: items };
    }
    return node.ordered
      ? { type: "orderedList", attrs: { start: node.start ?? 1 }, content: items }
      : { type: "bulletList", content: items };
  }

  private table(node: Table): JSONContent {
    return {
      type: "table",
      content: node.children.map((row, index) => ({
        type: "tableRow",
        content: row.children.map((cell, column) => {
          const align = node.align?.[column];
          return {
            type: index === 0 ? "tableHeader" : "tableCell",
            ...(align && { attrs: { align } }),
            content: [paragraph(this.inline(cell.children, []))],
          };
        }),
      })),
    };
  }

  /** Phrasing as inline nodes, with neighboring text of the same marks joined, as the editor keeps it. */
  inline(nodes: ReadonlyArray<PhrasingContent>, marks: ReadonlyArray<Mark>): Array<JSONContent> {
    const out: Array<JSONContent> = [];
    for (const node of nodes.flatMap((child) => this.phrasing(child, marks))) {
      const last = out.at(-1);
      if (
        last?.type === "text" &&
        node.type === "text" &&
        JSON.stringify(last.marks) === JSON.stringify(node.marks)
      ) {
        out[out.length - 1] = { ...last, text: `${last.text ?? ""}${node.text ?? ""}` };
      } else {
        out.push(node);
      }
    }
    return out;
  }

  private phrasing(node: PhrasingContent, marks: ReadonlyArray<Mark>): Array<JSONContent> {
    switch (node.type) {
      case "text":
        // A soft line break reads as a space, and the editor has no other way to show one.
        return text(node.value.replaceAll(/[ \t]*\n[ \t]*/g, " "), marks);
      case "strong":
        return this.inline(node.children, [...marks, { type: "bold" }]);
      case "emphasis":
        return this.inline(node.children, [...marks, { type: "italic" }]);
      case "delete":
        return this.inline(node.children, [...marks, { type: "strike" }]);
      case "inlineCode":
        return text(node.value, [...marks, { type: "code" }]);
      case "link":
        return this.inline(node.children, [
          ...marks,
          { type: "link", attrs: { href: node.url, title: node.title ?? null } },
        ]);
      case "break":
        return [withMarks({ type: "hardBreak" }, marks)];
      case "image":
        return [
          withMarks(
            {
              type: "image",
              attrs: { src: node.url, alt: node.alt ?? null, title: node.title ?? null },
            },
            marks,
          ),
        ];
      case "textDirective": {
        const island = this.islands.get(node.name);
        if (!island) {
          // Not an island (`in:RM-1` reads as one): text, as `<Markdown>` shows it.
          return text(this.raw(node), marks);
        }
        const attrs = {
          label: nodeText(node),
          ...Object.fromEntries(
            island.attributes.map((name) => [name, node.attributes?.[name] ?? null]),
          ),
        };
        return [withMarks({ type: island.name, attrs }, marks)];
      }
      default:
        // Inline HTML, footnote references, and reference-style links and images.
        return [withMarks({ type: "markdownInline", attrs: { source: this.raw(node) } }, marks)];
    }
  }
}

function text(value: string, marks: ReadonlyArray<Mark>): Array<JSONContent> {
  return value ? [withMarks({ type: "text", text: value }, marks)] : [];
}

function withMarks(node: JSONContent, marks: ReadonlyArray<Mark>): JSONContent {
  return marks.length > 0 ? { ...node, marks: [...marks] } : node;
}

function content(nodes: Array<JSONContent>): { content?: Array<JSONContent> } {
  return nodes.length > 0 ? { content: nodes } : {};
}

function paragraph(nodes: Array<JSONContent>): JSONContent {
  return { type: "paragraph", ...content(nodes) };
}

function orParagraph(nodes: Array<JSONContent>): Array<JSONContent> {
  return nodes.length > 0 ? nodes : [paragraph([])];
}

/** A list item's blocks, starting with a paragraph, as the editor's list items must. */
function startWithParagraph(nodes: Array<JSONContent>): Array<JSONContent> {
  return nodes[0]?.type === "paragraph" ? nodes : [paragraph([]), ...nodes];
}

// ---------------------------------------------------------------------------------------------
// The document to Markdown

/** The editor's document as Markdown, without a trailing newline. */
export function docToMarkdown(doc: JSONContent, islands: ReadonlyArray<IslandSpec>): string {
  const writer = new Writer(new Map(islands.map((island) => [island.name, island])));
  const root: Root = { type: "root", children: writer.blocks(doc.content ?? []) };
  return toMarkdownString(root);
}

/** Marks that wrap phrasing, outermost first when two cover the same run. */
const WRAPPING_MARKS = ["link", "bold", "italic", "strike"];

class Writer {
  private readonly islands: ReadonlyMap<string, IslandSpec>;

  constructor(islands: ReadonlyMap<string, IslandSpec>) {
    this.islands = islands;
  }

  blocks(nodes: ReadonlyArray<JSONContent>): Array<Block> {
    return nodes.flatMap((node) => this.block(node));
  }

  private block(node: JSONContent): Array<Block> {
    const children = node.content ?? [];
    switch (node.type) {
      case "paragraph": {
        const line = trimLine(children);
        // An empty paragraph is a blank line, which Markdown already has between blocks.
        return line.length > 0
          ? [{ type: "paragraph", children: this.phrasing(line) } satisfies Paragraph]
          : [];
      }
      case "heading":
        return [
          {
            type: "heading",
            depth: clampDepth(node.attrs?.["level"]),
            children: this.phrasing(trimLine(children)),
          } satisfies Heading,
        ];
      case "blockquote":
        return [{ type: "blockquote", children: this.blocks(children) }];
      case "bulletList":
      case "orderedList":
      case "taskList":
        return [this.list(node)];
      case "codeBlock":
        return [
          {
            type: "code",
            lang: stringOrNull(node.attrs?.["language"]),
            meta: stringOrNull(node.attrs?.["meta"]),
            value: children.map((child) => child.text ?? "").join(""),
          } satisfies Code,
        ];
      case "horizontalRule":
        return [{ type: "thematicBreak" }];
      case "table":
        return [this.table(node)];
      case "markdownBlock":
        return [{ type: "html", value: String(node.attrs?.["source"] ?? "") }];
      default:
        return [];
    }
  }

  private list(node: JSONContent): List {
    const items = (node.content ?? []).map((item): ListItem => {
      const children = this.blocks(item.content ?? []);
      return {
        type: "listItem",
        // Two paragraphs in an item need a blank line between them, or they'd read as one.
        spread: children.filter((child) => child.type !== "list").length > 1,
        checked: node.type === "taskList" ? item.attrs?.["checked"] === true : null,
        children,
      };
    });
    const ordered = node.type === "orderedList";
    const start = Number(node.attrs?.["start"] ?? 1);
    return {
      type: "list",
      ordered,
      start: ordered ? start : null,
      spread: items.some((item) => item.spread),
      children: items,
    };
  }

  private table(node: JSONContent): Table {
    const rows = (node.content ?? []).map((row): TableRow => ({
      type: "tableRow",
      children: (row.content ?? []).map((cell): TableCell => ({
        type: "tableCell",
        // A table cell holds one line: paragraphs in it join with a space.
        children: (cell.content ?? [])
          .flatMap(cellLines)
          .flatMap((line, index) => [
            ...(index > 0 ? [{ type: "text" as const, value: " " }] : []),
            ...this.phrasing(trimLine(line)),
          ]),
      })),
    }));
    // A column is aligned as its header is: Markdown has one alignment for all of it.
    const align = (node.content?.[0]?.content ?? []).map((cell) => alignOf(cell.attrs?.["align"]));
    return {
      type: "table",
      ...(align.some((side) => side !== null) && { align }),
      children: rows,
    };
  }

  /** Inline nodes as phrasing, rebuilding the nesting the editor's flat marks stand for. */
  phrasing(nodes: ReadonlyArray<JSONContent>): Array<PhrasingContent> {
    const out: Array<PhrasingContent> = [];
    let index = 0;
    for (let node = nodes[index]; node; node = nodes[index]) {
      const [first, ...others] = wrappingMarks(node);
      if (!first) {
        out.push(...this.leaf(node));
        index++;
        continue;
      }
      // The mark covering the longest run from here wraps it; ties go to the outermost kind.
      let best = first;
      let bestEnd = runEnd(nodes, index, first);
      for (const mark of others) {
        const end = runEnd(nodes, index, mark);
        if (end > bestEnd) {
          best = mark;
          bestEnd = end;
        }
      }
      // Spaces at a run's edges go outside its mark: Markdown can't open or close one there.
      const run = nodes.slice(index, bestEnd).map((child) => withoutMark(child, best));
      const { before, inside, after } = trimRun(run);
      if (before) {
        out.push({ type: "text", value: before });
      }
      if (inside.length > 0) {
        out.push(wrap(best, this.phrasing(inside)));
      }
      if (after) {
        out.push({ type: "text", value: after });
      }
      index = bestEnd;
    }
    return out;
  }

  private leaf(node: JSONContent): Array<PhrasingContent> {
    const attrs = node.attrs ?? {};
    switch (node.type) {
      case "text":
        return node.marks?.some((mark) => mark.type === "code")
          ? [{ type: "inlineCode", value: node.text ?? "" }]
          : [{ type: "text", value: node.text ?? "" }];
      case "hardBreak":
        return [{ type: "break" }];
      case "image": {
        const url = String(attrs["src"] ?? "");
        // Still uploading: its address only works on this page, so it waits for the stored one.
        if (url.startsWith("blob:")) {
          return [];
        }
        return [
          {
            type: "image",
            url,
            alt: stringOrNull(attrs["alt"]),
            title: stringOrNull(attrs["title"]),
          },
        ];
      }
      case "markdownInline":
        return [{ type: "html", value: String(attrs["source"] ?? "") }];
      default: {
        const island = node.type ? this.islands.get(node.type) : undefined;
        if (!island) {
          return [];
        }
        const attributes: Record<string, string> = {};
        for (const name of island.attributes) {
          const value: unknown = attrs[name];
          if (typeof value === "string") {
            attributes[name] = value;
          }
        }
        const label = typeof attrs["label"] === "string" ? attrs["label"] : "";
        return [
          {
            type: "textDirective",
            name: island.name,
            attributes,
            children: label ? [{ type: "text", value: label }] : [],
          } satisfies TextDirective,
        ];
      }
    }
  }
}

/** A run of inline nodes with the spaces at its two ends taken off its outer text. */
type TrimmedRun = { before: string; inside: Array<JSONContent>; after: string };

/**
 * A block's content without spaces at its start or end. Markdown drops them when it's read, so
 * writing them only adds `&#x20;`, as after a mention, which leaves a space to type on from.
 */
function trimLine(nodes: ReadonlyArray<JSONContent>): Array<JSONContent> {
  const line = [...nodes];
  const first = line[0];
  if (first?.type === "text") {
    line[0] = { ...first, text: (first.text ?? "").trimStart() };
  }
  const last = line.at(-1);
  if (last?.type === "text") {
    line[line.length - 1] = { ...last, text: (last.text ?? "").trimEnd() };
  }
  return line.filter((node) => node.type !== "text" || (node.text ?? "") !== "");
}

function trimRun(run: Array<JSONContent>): TrimmedRun {
  const inside = [...run];
  let before = "";
  let after = "";
  const first = inside[0];
  if (first?.type === "text" && !isCode(first)) {
    const text = first.text ?? "";
    const trimmed = text.trimStart();
    before = text.slice(0, text.length - trimmed.length);
    inside[0] = { ...first, text: trimmed };
  }
  const last = inside.at(-1);
  if (last?.type === "text" && !isCode(last)) {
    const text = last.text ?? "";
    const trimmed = text.trimEnd();
    after = text.slice(trimmed.length);
    inside[inside.length - 1] = { ...last, text: trimmed };
  }
  return { before, inside: inside.filter((node) => node.type !== "text" || node.text), after };
}

function isCode(node: JSONContent): boolean {
  return (node.marks ?? []).some((mark) => mark.type === "code");
}

function wrappingMarks(node: JSONContent): Array<Mark> {
  return (node.marks ?? [])
    .filter((mark) => WRAPPING_MARKS.includes(mark.type))
    .sort((a, b) => WRAPPING_MARKS.indexOf(a.type) - WRAPPING_MARKS.indexOf(b.type));
}

function sameMark(a: Mark, b: Mark): boolean {
  return (
    a.type === b.type &&
    (a.type !== "link" ||
      (a.attrs?.["href"] === b.attrs?.["href"] &&
        (a.attrs?.["title"] ?? null) === (b.attrs?.["title"] ?? null)))
  );
}

/** Where the run of nodes carrying `mark` that starts at `start` ends. */
function runEnd(nodes: ReadonlyArray<JSONContent>, start: number, mark: Mark): number {
  let end = start + 1;
  while ((nodes[end]?.marks ?? []).some((other) => sameMark(other, mark))) {
    end++;
  }
  return end;
}

function withoutMark(node: JSONContent, mark: Mark): JSONContent {
  return { ...node, marks: (node.marks ?? []).filter((other) => !sameMark(other, mark)) };
}

function wrap(mark: Mark, children: Array<PhrasingContent>): PhrasingContent {
  switch (mark.type) {
    case "link":
      return {
        type: "link",
        url: String(mark.attrs?.["href"] ?? ""),
        title: stringOrNull(mark.attrs?.["title"]),
        children,
      };
    case "bold":
      return { type: "strong", children };
    case "italic":
      return { type: "emphasis", children };
    default:
      return { type: "delete", children };
  }
}

/**
 * A block's lines of inline content. The editor puts only paragraphs in a cell; anything else
 * there (a document from before it did) is read down to its text, so none of it is lost.
 */
function cellLines(block: JSONContent): Array<Array<JSONContent>> {
  const content = block.content ?? [];
  return content.some((child) => child.type === "text") || block.type === "paragraph"
    ? [content]
    : content.flatMap(cellLines);
}

function alignOf(value: unknown): "left" | "center" | "right" | null {
  return value === "left" || value === "center" || value === "right" ? value : null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

const DEPTHS = [1, 2, 3, 4, 5, 6] as const;

function clampDepth(value: unknown): Heading["depth"] {
  return DEPTHS[Math.round(Number(value)) - 1] ?? 1;
}
