import { headingIds } from "@graffiti/shared/markdown/headings.ts";
import { sizedImageUrl } from "@graffiti/shared/markdown/markdownLinks.ts";
import {
  nodeText,
  parseMarkdown,
  phrasingToMarkdown,
  textNode,
  toMarkdownString,
} from "@graffiti/shared/markdown/markdownTree.ts";
import { personMentionNode } from "@graffiti/shared/markdown/mentions.ts";
/**
 * Confluence's storage format to Markdown, for `@pierre/words` to render. Storage format is a
 * page's source: XHTML where every macro says what it is (`ac:structured-macro` named `code`,
 * `jira`, `info`, …), links name pages by title (`ri:page`) and images name attachments by file
 * (`ri:attachment`). Converting it rather than Confluence's rendered HTML means Graffiti never
 * passes Confluence's markup to the browser: words renders the Markdown and drops any HTML.
 *
 * The XHTML is parsed into a tree (`parseStorage`), converted node by node into a Markdown tree
 * (mdast), and serialized (`toMarkdownString`), which escapes text for where it lands. Macros
 * become what they mean; anything unrecognized keeps its text and loses its markup.
 */
import type { BlockContent, List, ListItem, PhrasingContent } from "mdast";

import { CONFLUENCE_HOSTS, ORIGINS } from "../../shared/origins.ts";
import { confluenceSpaceHref } from "../../shared/wiki.ts";

export interface StorageNode {
  name: string;
  attributes: Map<string, string>;
  children: Array<StorageNode | string>;
}

/** A heading in a converted page's outline (a wiki or TechDocs page), with the id the page gives it. */
export interface StorageHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

/** What the converter needs from outside: where links and attachments go. */
export interface StorageContext {
  /** The page whose attachments `ri:attachment` names, unless it names another page. */
  pageId: string;
  /**
   * The page's title, when it's rendered as the heading above this content: it takes the first
   * heading id, so a heading repeating it is numbered after it, as on the page. Left out for
   * content shown without one, like a comment.
   */
  title?: string | undefined;
  /** The page's space, for links that name a page without one. */
  spaceKey: string;
  /** A Graffiti (or outside) link for a page named by title; `null` when it can't be found. */
  pageHref: (title: string, spaceKey: string) => string | null;
  /** A person's username from Confluence's user key, for mentions. */
  username: (userKey: string) => string | null;
  /** Their name, so a mention can show it with their photo. */
  displayName?: (userKey: string) => string | null;
  /** What a plain link becomes: Confluence and Backstage links may have Graffiti pages. */
  rewriteLink: (url: string) => string;
  /** Where an attachment of a page loads from. */
  attachmentHref: (pageId: string, fileName: string) => string;
  /**
   * The id of a page named by title, for an attachment of another page (`ri:attachment` holding
   * an `ri:page`). Without it, or when it's `null`, the attachment is left out: loading the file of
   * that name from this page would show the wrong one or nothing.
   */
  pageIdOf?: (title: string, spaceKey: string) => string | null;
  /**
   * Where a link (`<a href>`) or an image's URL (`ri:url`) points, for content whose URLs are
   * relative, like TechDocs pages (`techdocsMarkdown.ts`); `null` keeps a link's text and drops
   * an image. Without it, only absolute links are kept, through `rewriteLink`, and only `https`
   * images.
   */
  resolveUrl?: (url: string, kind: "link" | "image") => string | null;
}

/**
 * A heading of the converted page, any level, in order: its depth in the Markdown (`##` for
 * Confluence's h1, since the title is `#`) and the id the page gives it. The id is null when the
 * heading holds a Jira macro, since the page shows the issue's summary there (`fillIssueMacros`)
 * and so names it from text only known then.
 */
export interface HeadingAnchor {
  id: string | null;
  text: string;
  depth: number;
}

export interface StorageMarkdown {
  markdown: string;
  headings: Array<StorageHeading>;
  anchors: Array<HeadingAnchor>;
}

// ---------------------------------------------------------------------------------------------
// Parsing

/**
 * Named entities already decoded. The Markdown parser holds HTML's whole list of them, so each
 * name is read by it once.
 */
const NAMED_ENTITIES = new Map<string, string>();

/** What an entity such as `&eacute;` stands for, or the entity as written when HTML has none. */
function fromName(entity: string): string {
  const known = NAMED_ENTITIES.get(entity);
  if (known !== undefined) {
    return known;
  }
  const decoded = nodeText(parseMarkdown(entity));
  if (decoded !== entity) {
    NAMED_ENTITIES.set(entity, decoded);
  }
  return decoded;
}

function fromCode(code: number): string {
  return code > 0 && code <= 0x10_ff_ff ? String.fromCodePoint(code) : "�";
}

export function decodeEntities(value: string): string {
  return value.replaceAll(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      return fromCode(
        entity[1] === "x" || entity[1] === "X"
          ? Number.parseInt(entity.slice(2), 16)
          : Number.parseInt(entity.slice(1), 10),
      );
    }
    return fromName(match);
  });
}

const VOID_ELEMENTS = new Set(["br", "hr", "img", "col", "input", "meta", "link", "wbr"]);

function parseAttributes(source: string): Map<string, string> {
  const attributes = new Map<string, string>();
  // Values may be quoted, bare (`a=b`) or left out (`checked`, which built HTML writes).
  for (const match of source.matchAll(
    /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g,
  )) {
    const name = match[1]?.toLowerCase();
    if (name && !attributes.has(name)) {
      attributes.set(name, decodeEntities(match[2] ?? match[3] ?? match[4] ?? ""));
    }
  }
  return attributes;
}

/** A tolerant parse: unclosed elements close with their parent, stray closing tags are ignored. */
export function parseStorage(source: string): StorageNode {
  const root: StorageNode = { name: "#root", attributes: new Map(), children: [] };
  const stack: Array<StorageNode> = [root];
  const tokens = source.matchAll(
    /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|[^<]+|</g,
  );
  for (const token of tokens) {
    const top = stack.at(-1) ?? root;
    const [text, cdata, closing, rawName, rawAttributes, selfClosing] = token;
    if (cdata !== undefined) {
      top.children.push(cdata);
      continue;
    }
    if (text.startsWith("<!--")) {
      continue;
    }
    if (!rawName) {
      top.children.push(decodeEntities(text));
      continue;
    }
    const name = rawName.toLowerCase();
    if (closing) {
      let index = stack.length - 1;
      while (index > 0 && stack[index]?.name !== name) {
        index -= 1;
      }
      if (index > 0) {
        stack.length = index;
      }
      continue;
    }
    const node: StorageNode = {
      name,
      attributes: parseAttributes(rawAttributes ?? ""),
      children: [],
    };
    top.children.push(node);
    if (!selfClosing && !VOID_ELEMENTS.has(name)) {
      stack.push(node);
    }
  }
  return root;
}

// ---------------------------------------------------------------------------------------------
// Helpers

function elements(node: StorageNode, name?: string): Array<StorageNode> {
  return node.children.filter(
    (child): child is StorageNode => typeof child !== "string" && (!name || child.name === name),
  );
}

function first(node: StorageNode, name: string): StorageNode | undefined {
  return elements(node, name)[0];
}

/** The first element named `name` anywhere inside `node`. */
function find(node: StorageNode, name: string): StorageNode | undefined {
  for (const child of elements(node)) {
    const found = child.name === name ? child : find(child, name);
    if (found) {
      return found;
    }
  }
  return undefined;
}

/** All the text inside a node, as written. */
export function textOf(node: StorageNode | string): string {
  return typeof node === "string" ? node : node.children.map(textOf).join("");
}

/** Text to put between HTML tags. */
function htmlText(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/** The text of preformatted content, where a `<br>` is a line break. */
function codeText(node: StorageNode | string): string {
  if (typeof node === "string") {
    return node;
  }
  return node.name === "br" ? "\n" : node.children.map(codeText).join("");
}

/** What brackets a Jira macro's key until `fillIssueMacros` fills in the issue (U+2063). */
const ISSUE_MARK = "\u2063";

/** The text converted inline content shows on the page: no images, raw HTML or attributes. */
function shownText(nodes: ReadonlyArray<PhrasingContent>): string {
  return nodes
    .map((node): string => {
      switch (node.type) {
        case "text":
        case "inlineCode":
          return node.value;
        case "break":
          return " ";
        case "html":
        case "image":
        case "imageReference":
        case "footnoteReference":
          return "";
        default:
          return "children" in node ? shownText(node.children) : "";
      }
    })
    .join("");
}

/** Whether a node holds an image anywhere inside it. */
function hasImage(node: StorageNode): boolean {
  return elements(node).some((child) => child.name === "ac:image" || hasImage(child));
}

/** A macro's parameter: `<ac:parameter ac:name="language">ts</ac:parameter>`. */
function parameter(macro: StorageNode, name: string): string | null {
  const found = elements(macro, "ac:parameter").find(
    (child) => child.attributes.get("ac:name") === name,
  );
  return found ? textOf(found).trim() : null;
}

/** A URL as a link's destination: spaces, which Confluence leaves in, encoded. */
function linkUrl(url: string): string {
  return url.replaceAll(" ", "%20");
}

/** A picture's width or height in pixels (`250`, `250px`), when it's given in them. */
function pixels(size: string | undefined): number | undefined {
  const value = Number(size?.trim().replace(/px$/i, ""));
  return value >= 1 ? Math.round(value) : undefined;
}

/** Collapses whitespace the way HTML does; non-breaking spaces become plain ones. */
function collapse(text: string): string {
  return text.replaceAll(/[\s ]+/g, " ");
}

/**
 * Confluence's panels as Markdown alerts (`> [!NOTE]`), which `Markdown` draws as callouts.
 * Confluence's yellow "note" is a warning and its red "warning" a caution, by color.
 */
const CALLOUTS = new Map([
  ["info", "NOTE"],
  ["tip", "TIP"],
  ["note", "WARNING"],
  ["warning", "CAUTION"],
  ["panel", ""],
]);

/** Mermaid diagram macros from the Confluence apps that draw them, each keeping its source as plain text. */
const MERMAID_MACROS = new Set(["mermaid-macro", "mermaid", "mermaid-cloud"]);

/** Macros that draw something Graffiti has its own version of, or nothing useful: dropped. */
const DROPPED_MACROS = new Set([
  "toc",
  "toc-zone",
  "children",
  "pagetree",
  "pagetreesearch",
  "anchor",
  "recently-updated",
  "contentbylabel",
  "livesearch",
  "excerpt-include",
  "include",
  "gallery",
  "attachments",
  "space-attachments",
  "viewfile",
  "view-file",
  "drawio",
  "gliffy",
  "roadmap",
  "chart",
  "jiraissues",
  "jira-chart",
  "html",
  "widget",
  "iframe",
]);

const EMOTICONS = new Map([
  ["smile", "🙂"],
  ["sad", "🙁"],
  ["cheeky", "😛"],
  ["laugh", "😄"],
  ["wink", "😉"],
  ["thumbs-up", "👍"],
  ["thumbs-down", "👎"],
  ["information", "ℹ️"],
  ["tick", "✅"],
  ["cross", "❌"],
  ["warning", "⚠️"],
  ["plus", "➕"],
  ["minus", "➖"],
  ["question", "❓"],
  ["light-on", "💡"],
  ["light-off", "💡"],
  ["yellow-star", "⭐"],
  ["red-star", "⭐"],
  ["green-star", "⭐"],
  ["blue-star", "⭐"],
  ["heart", "❤️"],
  ["broken-heart", "💔"],
]);

// ---------------------------------------------------------------------------------------------
// Converting

const BLOCK_ELEMENTS = new Set([
  "p",
  "div",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "pre",
  "blockquote",
  "table",
  "hr",
  "ac:task-list",
  "section",
  "ac:layout",
  "ac:layout-section",
  "ac:layout-cell",
]);

type Block = BlockContent;
type Phrasing = PhrasingContent;

/** Spaces at the ends of phrasing, and line breaks there, which show nothing. */
function isBlank(node: Phrasing | undefined): boolean {
  return node?.type === "break" || (node?.type === "text" && !node.value.trim());
}

/**
 * Phrasing as a paragraph shows it: adjacent text joined with runs of spaces collapsed, no
 * space beside a line break, and nothing blank at either end.
 */
function tidy(nodes: Array<Phrasing>): Array<Phrasing> {
  const out: Array<Phrasing> = [];
  for (const node of nodes) {
    const previous = out.at(-1);
    if (node.type === "text" && previous?.type === "text") {
      previous.value = (previous.value + node.value).replaceAll(/ {2,}/g, " ");
    } else {
      out.push(node.type === "text" ? textNode(node.value.replaceAll(/ {2,}/g, " ")) : node);
    }
  }
  while (isBlank(out[0])) {
    out.shift();
  }
  while (isBlank(out.at(-1))) {
    out.pop();
  }
  return out.flatMap((node, index): Array<Phrasing> => {
    if (node.type !== "text") {
      return [node];
    }
    let value = node.value;
    if (index === 0 || out[index - 1]?.type === "break") {
      value = value.trimStart();
    }
    if (index === out.length - 1 || out[index + 1]?.type === "break") {
      value = value.trimEnd();
    }
    return value ? [textNode(value)] : [];
  });
}

function paragraph(nodes: Array<Phrasing>): Array<Block> {
  const children = tidy(nodes);
  return children.length > 0 ? [{ type: "paragraph", children }] : [];
}

/**
 * Phrasing inside a node of its own (a mark, a link), which must touch the text it's around, so
 * spaces at its ends move outside. `empty` is what it holds when the phrasing shows nothing.
 */
function wrap(
  nodes: Array<Phrasing>,
  node: (children: Array<Phrasing>) => Phrasing,
  empty = "",
): Array<Phrasing> {
  const first = nodes[0];
  const last = nodes.at(-1);
  const lead = first?.type === "text" && /^\s/.test(first.value);
  const trail = last?.type === "text" && /\s$/.test(last.value);
  const shown = tidy(nodes);
  const children = shown.length > 0 || !empty ? shown : [textNode(empty)];
  if (children.length === 0) {
    return lead || trail ? [textNode(" ")] : [];
  }
  return [...(lead ? [textNode(" ")] : []), node(children), ...(trail ? [textNode(" ")] : [])];
}

/** Bold, italic or struck text. */
function mark(type: "strong" | "emphasis" | "delete", nodes: Array<Phrasing>): Array<Phrasing> {
  return wrap(nodes, (children) => ({ type, children }));
}

function strong(value: string): Phrasing {
  return { type: "strong", children: [textNode(value)] };
}

function quote(children: Array<Block>): Array<Block> {
  return children.length > 0 ? [{ type: "blockquote", children }] : [];
}

/** A link around `label`, or around `title` when that shows nothing. */
function link(url: string, label: Array<Phrasing>, title: string): Array<Phrasing> {
  return wrap(
    withoutLinks(label),
    (children) => ({ type: "link", url: linkUrl(url), children }),
    title,
  );
}

/**
 * Phrasing as a link can hold it: a link or a mention inside is only its text, and so is a Jira
 * macro, which `fillIssueMacros` would make a link.
 */
function withoutLinks(nodes: Array<Phrasing>): Array<Phrasing> {
  return nodes.flatMap((node): Array<Phrasing> => {
    if (node.type === "text") {
      return [textNode(node.value.replaceAll(ISSUE_MARK, ""))];
    }
    if (!("children" in node)) {
      return [node];
    }
    const children = withoutLinks(node.children);
    return node.type === "link" || node.type === "textDirective"
      ? children
      : [{ ...node, children }];
  });
}

function inlineCode(raw: string): Array<Phrasing> {
  const value = collapse(raw);
  if (!value.trim()) {
    return value ? [textNode(" ")] : [];
  }
  return [{ type: "inlineCode", value }];
}

/** A fenced code block, or nothing for code that's only blank lines. */
function fence(code: string, language: string): Array<Block> {
  if (!code.trim()) {
    return [];
  }
  const lang = /^[\w+#.-]+$/.test(language) ? language.toLowerCase() : null;
  return [{ type: "code", lang, value: code.replaceAll(/^\n+|\n+$/g, "") }];
}

/** A cell's phrasing when it's one line of text, as a GFM table cell must be; else `null`. */
function oneLine(blocks: Array<Block>): Array<Phrasing> | null {
  const [only] = blocks;
  if (!only) {
    return [];
  }
  if (blocks.length > 1 || only.type !== "paragraph") {
    return null;
  }
  return withoutBreaks(only.children);
}

/** Line breaks as spaces, at any depth. */
function withoutBreaks(nodes: Array<Phrasing>): Array<Phrasing> {
  return nodes.map((node) =>
    node.type === "break"
      ? textNode(" ")
      : "children" in node
        ? { ...node, children: withoutBreaks(node.children) }
        : node,
  );
}

/** A cell's `colspan` and `rowspan` where they're more than one, as HTML attributes. */
function spans(cell: StorageNode): string {
  return ["colspan", "rowspan"]
    .flatMap((name) => {
      const value = Number(cell.attributes.get(name));
      return Number.isInteger(value) && value > 1 ? [` ${name}="${value}"`] : [];
    })
    .join("");
}

/**
 * An HTML table with each cell's Markdown between its tags. The serializer puts blank lines
 * around the Markdown, so it renders as Markdown rather than as part of the HTML around it.
 */
function htmlTable(rows: Array<Array<{ cell: StorageNode; blocks: Array<Block> }>>): Array<Block> {
  const out: Array<Block> = [];
  let html: Array<string> = ["<table>"];
  const flush = () => {
    out.push({ type: "html", value: html.join("\n") });
    html = [];
  };
  for (const row of rows) {
    if (row.length === 0) {
      continue;
    }
    html.push("<tr>");
    for (const { cell, blocks } of row) {
      const tag = cell.name === "th" ? "th" : "td";
      const open = `<${tag}${spans(cell)}>`;
      if (blocks.length === 0) {
        html.push(`${open}</${tag}>`);
        continue;
      }
      html.push(open);
      flush();
      out.push(...blocks);
      html.push(`</${tag}>`);
    }
    html.push("</tr>");
  }
  html.push("</table>");
  flush();
  return out;
}

/** The depth each of `h1` to `h6` becomes. */
const HEADING_DEPTHS = [2, 3, 4, 5, 6, 6] as const;

/** What an `ac:link` points at. */
interface StorageLinkTarget {
  /** `null` when Graffiti can't tell where it is. */
  href: string | null;
  /** What the link reads when its author gave it no words. */
  title: string;
}

class Converter {
  readonly headings: Array<StorageHeading> = [];
  readonly anchors: Array<HeadingAnchor> = [];
  private readonly nextId = headingIds();
  private readonly context: StorageContext;

  constructor(context: StorageContext) {
    this.context = context;
    if (context.title !== undefined) {
      this.nextId(context.title.trim());
    }
  }

  /** Blocks, with runs of inline content between them as paragraphs. */
  blocks(nodes: Array<StorageNode | string>): Array<Block> {
    const out: Array<Block> = [];
    let inline: Array<StorageNode | string> = [];
    const flush = () => {
      out.push(...paragraph(this.inline(inline)));
      inline = [];
    };
    for (const node of nodes) {
      if (typeof node !== "string" && (BLOCK_ELEMENTS.has(node.name) || this.isBlockMacro(node))) {
        flush();
        out.push(...this.block(node));
      } else {
        inline.push(node);
      }
    }
    flush();
    return out;
  }

  private isBlockMacro(node: StorageNode): boolean {
    if (node.name !== "ac:structured-macro" && node.name !== "ac:macro") {
      return false;
    }
    const name = node.attributes.get("ac:name") ?? "";
    return name !== "jira" && name !== "status" && name !== "anchor";
  }

  private block(node: StorageNode): Array<Block> {
    switch (node.name) {
      // A paragraph holding a code macro or a list is split around it.
      case "p":
      case "div":
      case "section":
      case "ac:layout":
      case "ac:layout-section":
      case "ac:layout-cell":
        return this.blocks(node.children);
      case "h1":
      case "h2":
      case "h3":
      case "h4":
      case "h5":
      case "h6":
        return this.heading(node);
      case "ul":
      case "ol":
        return [this.list(node)];
      case "ac:task-list":
        return [this.taskList(node)];
      case "pre":
        return fence(codeText(node), "");
      case "blockquote":
        return quote(this.blocks(node.children));
      case "table":
        return this.table(node);
      case "hr":
        return [{ type: "thematicBreak" }];
      default:
        return this.macroBlocks(node);
    }
  }

  private heading(node: StorageNode): Array<Block> {
    // The page's title is its `#`; Confluence's own headings start a level below.
    const depth = HEADING_DEPTHS[Number(node.name[1]) - 1] ?? 6;
    const children = tidy(this.inline(node.children));
    if (children.length === 0) {
      return [];
    }
    // Every heading takes an id, as the renderer gives each one, so the numbering of repeated
    // ones matches; the outline lists the top two levels. The id and the outline's label come
    // from the text the page shows, not the source's, which holds macro parameters (an anchor's
    // name, a status's color). A Jira macro shows its key here, but the page fills in the
    // issue later (`fillIssueMacros`), so a heading holding one can still get another id there.
    const plain = collapse(shownText(children)).trim();
    const id = this.nextId(plain);
    if (depth === 2 || depth === 3) {
      this.headings.push({ id, text: plain, level: depth });
    }
    this.anchors.push({ id: plain.includes(ISSUE_MARK) ? null : id, text: plain, depth });
    return [{ type: "heading", depth, children }];
  }

  private list(node: StorageNode): List {
    const ordered = node.name === "ol";
    const children = elements(node, "li").map((item): ListItem => {
      const body = this.blocks(item.children);
      return {
        type: "listItem",
        // Blocks of their own in an item are apart; a nested list follows its text.
        spread: body.slice(1).some((block) => block.type !== "list"),
        children: body,
      };
    });
    return {
      type: "list",
      ordered,
      start: ordered ? 1 : null,
      spread: children.some((item) => item.spread),
      children,
    };
  }

  private taskList(node: StorageNode): List {
    return {
      type: "list",
      ordered: false,
      spread: false,
      children: elements(node, "ac:task").map((task): ListItem => {
        const done = textOf(first(task, "ac:task-status") ?? "").trim() === "complete";
        const body = first(task, "ac:task-body");
        return {
          type: "listItem",
          checked: done,
          spread: false,
          children: paragraph(body ? this.inline(body.children) : []),
        };
      }),
    };
  }

  /**
   * A table. One whose cells each hold a line of text becomes a GFM table, its first row the
   * header. Confluence pages also lay themselves out with tables, cells holding headings, lists
   * and more tables, which GFM can't hold: those stay HTML tables with Markdown in their cells,
   * which `<Markdown tables>` renders.
   */
  private table(node: StorageNode): Array<Block> {
    const rows = [
      ...elements(node, "tr"),
      ...elements(node)
        .filter((child) => ["thead", "tbody", "tfoot"].includes(child.name))
        .flatMap((section) => elements(section, "tr")),
    ];
    const cells = rows.map((row) =>
      elements(row)
        .filter((cell) => cell.name === "td" || cell.name === "th")
        .map((cell) => ({ cell, blocks: this.blocks(cell.children) })),
    );
    if (cells.every((row) => row.length === 0)) {
      return [];
    }
    const lines = cells.map((row) =>
      row.map(({ cell, blocks }) => (spans(cell) ? null : oneLine(blocks))),
    );
    if (lines.some((row) => row.some((line) => line === null))) {
      return htmlTable(cells);
    }
    const width = Math.max(0, ...lines.map((row) => row.length));
    return [
      {
        type: "table",
        children: lines.map((row) => ({
          type: "tableRow",
          children: Array.from({ length: width }, (_, index) => ({
            type: "tableCell",
            children: row[index] ?? [],
          })),
        })),
      },
    ];
  }

  private macroName(node: StorageNode): string {
    return (node.attributes.get("ac:name") ?? "").toLowerCase();
  }

  private macroBlocks(node: StorageNode): Array<Block> {
    const name = this.macroName(node);
    const body = first(node, "ac:rich-text-body");
    const plain = first(node, "ac:plain-text-body");
    if (DROPPED_MACROS.has(name)) {
      return [];
    }
    if (name === "code" || name === "noformat") {
      return fence(plain ? codeText(plain) : "", parameter(node, "language") ?? "");
    }
    if (MERMAID_MACROS.has(name)) {
      return fence(plain ? codeText(plain) : "", "mermaid");
    }
    const callout = CALLOUTS.get(name);
    if (callout !== undefined) {
      const title = collapse(parameter(node, "title") ?? "").trim();
      const content = body ? this.blocks(body.children) : [];
      if (!callout) {
        return quote([...(title ? paragraph([strong(title)]) : []), ...content]);
      }
      // The marker is syntax, written as is; only the title is text.
      const marker: Phrasing = { type: "html", value: `[!${callout}]` };
      return quote([...paragraph([marker, ...(title ? [textNode(` ${title}`)] : [])]), ...content]);
    }
    if (name === "section" && body) {
      // Columns side by side, as Confluence lays them out: one row of a table.
      const columns = elements(body).filter(
        (child) => this.isBlockMacro(child) && this.macroName(child) === "column",
      );
      if (columns.length > 1) {
        const cell: StorageNode = { name: "td", attributes: new Map(), children: [] };
        return htmlTable([
          columns.map((column) => {
            const content = first(column, "ac:rich-text-body");
            return { cell, blocks: content ? this.blocks(content.children) : [] };
          }),
        ]);
      }
    }
    if (name === "expand") {
      // Collapsed, as Confluence draws it. The blank lines the serializer puts between blocks let
      // the content inside render as Markdown.
      const title = collapse(parameter(node, "title") ?? "").trim() || "Details";
      return [
        { type: "html", value: `<details>\n<summary>${htmlText(title)}</summary>` },
        ...(body ? this.blocks(body.children) : []),
        { type: "html", value: "</details>" },
      ];
    }
    if (body) {
      return this.blocks(body.children);
    }
    // Macros that are inline even among blocks: a mention, an issue, a status.
    return paragraph(this.macroInline(node));
  }

  private macroInline(node: StorageNode): Array<Phrasing> {
    const name = this.macroName(node);
    const body = first(node, "ac:rich-text-body");
    const plain = first(node, "ac:plain-text-body");
    if (DROPPED_MACROS.has(name)) {
      return [];
    }
    if (name === "profile" || name === "profile-picture") {
      // A person's card: their mention, which links to their profile in Graffiti.
      const mention = this.userMention(find(node, "ri:user"));
      return mention ? [mention] : [];
    }
    if (name === "code" || name === "noformat") {
      return inlineCode(plain ? codeText(plain) : "");
    }
    if (name === "jira") {
      // Marked, so it can show the issue's summary like Confluence does once it's looked up.
      const key = parameter(node, "key") ?? "";
      return /^[A-Z][A-Z0-9]+-\d+$/.test(key) ? [textNode(issueMacro(key))] : [];
    }
    if (name === "status") {
      const title = parameter(node, "title");
      return title ? [strong(title)] : [];
    }
    // Anything else keeps its content, if it has any.
    return body ? this.inline(body.children) : [];
  }

  /** Inline content, as one paragraph's phrasing. */
  inline(nodes: Array<StorageNode | string>): Array<Phrasing> {
    return nodes.flatMap((node) => this.inlineNode(node));
  }

  private inlineNode(node: StorageNode | string): Array<Phrasing> {
    if (typeof node === "string") {
      return [textNode(collapse(node))];
    }
    switch (node.name) {
      case "strong":
      case "b":
        return mark("strong", this.inline(node.children));
      case "em":
      case "i":
        return mark("emphasis", this.inline(node.children));
      case "s":
      case "del":
        return mark("delete", this.inline(node.children));
      case "code":
      case "tt":
        // People paste diagrams into code formatting; the image is what they meant to show.
        return hasImage(node) ? this.inline(node.children) : inlineCode(textOf(node));
      case "br":
        return [{ type: "break" }];
      case "a":
        return this.anchor(node);
      case "ac:link":
        return this.link(node);
      case "ac:image":
        return this.image(node);
      case "ac:emoticon":
        return [textNode(EMOTICONS.get(node.attributes.get("ac:name") ?? "") ?? "")];
      case "time":
        return [textNode(node.attributes.get("datetime") ?? textOf(node))];
      case "ac:structured-macro":
      case "ac:macro":
        return this.macroInline(node);
      case "ac:placeholder":
      case "ac:parameter":
        return [];
      default:
        // A block inside inline content (a list in a span) runs on as text, set apart by spaces.
        return BLOCK_ELEMENTS.has(node.name)
          ? [textNode(" "), ...this.inline(node.children), textNode(" ")]
          : this.inline(node.children);
    }
  }

  private anchor(node: StorageNode): Array<Phrasing> {
    const href = node.attributes.get("href") ?? "";
    const label = this.inline(node.children);
    const { resolveUrl } = this.context;
    const url = resolveUrl
      ? resolveUrl(href, "link")
      : /^(https?:|mailto:)/i.test(href)
        ? this.context.rewriteLink(href)
        : null;
    return url ? link(url, label, url) : label;
  }

  /** `ac:link`: to a page by title, a person, an attachment or an anchor on this page. */
  private link(node: StorageNode): Array<Phrasing> {
    const body = first(node, "ac:link-body") ?? first(node, "ac:plain-text-link-body");
    const label = body ? this.inline(body.children) : [];
    const mention = this.userMention(first(node, "ri:user"));
    if (mention) {
      return [mention];
    }
    const { href, title } = this.linkTarget(node);
    if (href) {
      return link(href, label, title);
    }
    return tidy(label).length > 0 ? label : [textNode(title)];
  }

  private linkTarget(node: StorageNode): StorageLinkTarget {
    const target = elements(node).find((child) => child.name.startsWith("ri:"));
    const attribute = (name: string) => target?.attributes.get(name) ?? "";
    const space = attribute("ri:space-key") || this.context.spaceKey;
    const title = attribute("ri:content-title");
    switch (target?.name) {
      case "ri:page":
        return { href: this.context.pageHref(title, space), title };
      case "ri:blog-post": {
        // Confluence finds a post by its day too, since posts may share a title.
        const day = attribute("ri:posting-day");
        const path = `/display/${encodeURIComponent(space)}/${day}/${encodeURIComponent(title)}`;
        return { href: day ? `${ORIGINS.confluence}${path}` : null, title };
      }
      case "ri:space":
        return { href: confluenceSpaceHref(space), title: space };
      case "ri:user":
        return { href: null, title: "Someone" };
      case "ri:attachment": {
        const file = attribute("ri:filename");
        const owner = this.attachmentOwner(target);
        return { href: owner && this.context.attachmentHref(owner, file), title: file };
      }
      case "ri:shortcut":
        return { href: null, title: attribute("ri:parameter") };
      default:
        return { href: null, title: node.attributes.get("ac:anchor") ?? "" };
    }
  }

  /**
   * A mention: `:person[Name]{username="…"}`, which `<Markdown>` draws as their photo and name
   * with their card, named `~username` when Confluence didn't say their name.
   */
  private userMention(user: StorageNode | undefined): Phrasing | null {
    if (!user) {
      return null;
    }
    const key = user.attributes.get("ri:userkey") ?? "";
    const username = user.attributes.get("ri:username") ?? this.context.username(key);
    if (!username) {
      return null;
    }
    const name = key ? this.context.displayName?.(key) : null;
    return personMentionNode(name ?? `~${username}`, username);
  }

  private image(node: StorageNode): Array<Phrasing> {
    const url = this.imageUrl(node);
    if (!url) {
      return [];
    }
    const alt = node.attributes.get("ac:alt") ?? node.attributes.get("ac:title") ?? "";
    const file = first(node, "ri:attachment")?.attributes.get("ri:filename") ?? "";
    const size = {
      width: pixels(node.attributes.get("ac:width")),
      height: pixels(node.attributes.get("ac:height")),
    };
    return [{ type: "image", url: sizedImageUrl(linkUrl(url), size), alt: alt || file }];
  }

  private imageUrl(node: StorageNode): string | null {
    const attachment = first(node, "ri:attachment");
    if (attachment) {
      const owner = this.attachmentOwner(attachment);
      const file = attachment.attributes.get("ri:filename") ?? "";
      return owner && this.context.attachmentHref(owner, file);
    }
    const value = first(node, "ri:url")?.attributes.get("ri:value");
    if (!value) {
      return null;
    }
    const { resolveUrl } = this.context;
    if (resolveUrl) {
      return resolveUrl(value, "image");
    }
    const download = confluenceDownload(value);
    if (download) {
      return this.context.attachmentHref(download.pageId, download.fileName);
    }
    return /^https:/i.test(value) ? value : null;
  }

  /**
   * The id of the page an `ri:attachment` belongs to: this page, unless it names another by id
   * (`ri:content-entity`) or by title (`ri:page`); `null` for one it can't find, or a blog post.
   */
  private attachmentOwner(attachment: StorageNode): string | null {
    const entity = first(attachment, "ri:content-entity");
    if (entity) {
      return entity.attributes.get("ri:content-id") ?? null;
    }
    const page = first(attachment, "ri:page");
    if (page) {
      const title = page.attributes.get("ri:content-title") ?? "";
      const space = page.attributes.get("ri:space-key") ?? this.context.spaceKey;
      return this.context.pageIdOf?.(title, space) ?? null;
    }
    return elements(attachment).length === 0 ? this.context.pageId : null;
  }
}

/**
 * The attachment a Confluence download URL loads (`/download/attachments/<page>/<file>`, or its
 * thumbnail), when it's pasted as an image's URL rather than attached. It goes through the
 * attachment proxy like any attachment: Confluence's own address sends the browser to Access.
 */
function confluenceDownload(url: string): { pageId: string; fileName: string } | null {
  const parsed = URL.parse(url);
  if (parsed?.protocol !== "https:" || !CONFLUENCE_HOSTS.has(parsed.host)) {
    return null;
  }
  const match = /^\/download\/(?:attachments|thumbnails)\/(\d+)\/([^/]+)$/.exec(parsed.pathname);
  if (!match?.[1] || !match[2]) {
    return null;
  }
  try {
    return { pageId: match[1], fileName: decodeURIComponent(match[2]) };
  } catch {
    return null;
  }
}

/**
 * Where a Jira macro was: its key between invisible separators (U+2063), which `fillIssueMacros`
 * replaces with the key and the issue's summary.
 */
function issueMacro(key: string): string {
  return `${ISSUE_MARK}${key}${ISSUE_MARK}`;
}

const ISSUE_MACRO = /\u2063([A-Z][A-Z0-9]+-\d+)\u2063/g;

/** Jira macros' keys in converted Markdown. */
export function issueMacroKeys(markdown: string): Array<string> {
  return [...new Set([...markdown.matchAll(ISSUE_MACRO)].map((match) => match[1] ?? ""))];
}

/**
 * Jira macros as their issue: a link to it and its summary when it's known, else just the key
 * (which `linkReferences` links).
 */
export function fillIssueMacros(
  markdown: string,
  issue: (key: string) => { summary: string; link: string } | null,
): string {
  return markdown.replaceAll(ISSUE_MACRO, (_match, key: string) => {
    const known = issue(key);
    return known ? `${known.link} ${phrasingToMarkdown([textNode(known.summary)])}` : key;
  });
}

/** Converts a page's (or comment's) storage-format body to Markdown and its outline. */
export function storageToMarkdown(source: string, context: StorageContext): StorageMarkdown {
  return storageTreeToMarkdown(parseStorage(source), context);
}

/**
 * `storageToMarkdown` for a tree already parsed, which another converter may have rewritten
 * into storage's terms first, as TechDocs pages are (`techdocsMarkdown.ts`).
 */
export function storageTreeToMarkdown(root: StorageNode, context: StorageContext): StorageMarkdown {
  const converter = new Converter(context);
  const children = converter.blocks(root.children);
  return {
    markdown: toMarkdownString({ type: "root", children }),
    headings: converter.headings,
    anchors: converter.anchors,
  };
}

/**
 * A Confluence page as Markdown: its title as the `#` heading, which Confluence keeps outside
 * the body, then the converted body.
 */
export function pageMarkdown(title: string, body: string): string {
  return `# ${title.replaceAll(/([\\`*_[\]<>])/g, String.raw`\$1`)}\n\n${body}`;
}

/** Page titles a body links to, by space, so they can be looked up before converting. */
export function linkedPageTitles(source: string, defaultSpace: string): Array<[string, string]> {
  const found = new Map<string, [string, string]>();
  for (const match of source.matchAll(/<ri:page\s((?:[^>"']|"[^"]*"|'[^']*')*?)\/?>/g)) {
    const attributes = parseAttributes(match[1] ?? "");
    const title = attributes.get("ri:content-title");
    if (title) {
      const space = attributes.get("ri:space-key") ?? defaultSpace;
      found.set(`${space}\n${title}`, [space, title]);
    }
  }
  return [...found.values()];
}

/** User keys a body mentions, so they can be looked up before converting. */
export function mentionedUserKeys(source: string): Array<string> {
  return [
    ...new Set([...source.matchAll(/ri:userkey="([^"]+)"/g)].map((match) => match[1] ?? "")),
  ].filter(Boolean);
}
