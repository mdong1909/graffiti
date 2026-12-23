/**
 * Markdown as a tree (mdast): the one place a Graffiti-style app parses and writes Markdown, on
 * the server and in the browser. Nothing writes Markdown by gluing strings: converters (wiki
 * storage, TechDocs, chat, news) and the editor build mdast nodes and `toMarkdownString`
 * serializes them, which escapes text for where it lands, picks fences and backtick runs that
 * fit the code, and quotes link titles. Reading goes through `parseMarkdown`, so a transform
 * walks the tree and never mistakes code, links or URLs for prose.
 *
 * `parseMarkdown` reads only the syntax `<Markdown>` needs to tell apart: CommonMark, GFM's bare
 * links (autolink literals), and directives (`:person[…]{…}`). Leaving out the rest of GFM keeps
 * the browser's bundle small; tables, strikethrough and task lists still serialize. Code that
 * needs them as nodes (the editor, plain text) parses with `parseGfmMarkdown`
 * (`markdownGfm.ts`), which uses these same settings.
 */
import type { Nodes, PhrasingContent, Root, Text } from "mdast";
import { directiveFromMarkdown, directiveToMarkdown } from "mdast-util-directive";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmAutolinkLiteralFromMarkdown } from "mdast-util-gfm-autolink-literal";
import { gfmStrikethroughToMarkdown } from "mdast-util-gfm-strikethrough";
import { gfmTableToMarkdown } from "mdast-util-gfm-table";
import { gfmTaskListItemToMarkdown } from "mdast-util-gfm-task-list-item";
import { toMarkdown } from "mdast-util-to-markdown";
import type { Options as ToMarkdownExtension } from "mdast-util-to-markdown";
import { toString } from "mdast-util-to-string";
import { directive } from "micromark-extension-directive";
import { gfmAutolinkLiteral } from "micromark-extension-gfm-autolink-literal";

/**
 * Strikethrough without its escaping of every `~`, which would stop a typed `~username` from
 * being read as a mention (`linkReferences`). A lone `~` pair in text is rare enough to risk.
 */
const STRIKETHROUGH = { ...gfmStrikethroughToMarkdown(), unsafe: [] };

/**
 * Directives, escaping a `:` in text only before a letter, so a time like `5:30` is written as
 * typed rather than as `5\:30`. The parser reads that as a directive named `30`, which
 * `bareNamesAsText` turns back into text.
 */
const DIRECTIVE = (() => {
  const extension = directiveToMarkdown();
  return {
    ...extension,
    unsafe: (extension.unsafe ?? []).map((pattern) =>
      pattern.character === ":" && pattern.before === "[^:]"
        ? { ...pattern, after: "[A-Za-z]", unicode: false }
        : pattern,
    ),
  };
})();

export function parseMarkdown(markdown: string): Root {
  return bareNamesAsText(
    fromMarkdown(markdown, {
      extensions: [directive(), gfmAutolinkLiteral()],
      mdastExtensions: [directiveFromMarkdown(), gfmAutolinkLiteralFromMarkdown()],
    }),
  );
}

/**
 * The tree with a directive that is only a name (`10:30`, `api.ts:42`, `the :team`) read as the
 * text it is. The parser takes digits for a name too, and a directive with no label has no
 * words of its own, so everything that reads a tree's text would lose it. Each keeps its own node
 * and position, since `rewriteMarkdown` splices by them.
 */
export function bareNamesAsText(tree: Root): Root {
  const visit = (node: Nodes) => {
    if (!("children" in node)) {
      return;
    }
    for (const [i, child] of node.children.entries()) {
      if (
        child.type === "textDirective" &&
        child.children.length === 0 &&
        Object.keys(child.attributes ?? {}).length === 0
      ) {
        node.children[i] = { ...textNode(`:${child.name}`), position: child.position };
      } else {
        visit(child);
      }
    }
  };
  visit(tree);
  return tree;
}

/**
 * A tree (or one node of it) as Markdown, without a trailing newline. Emphasis is `_`, strong
 * `**`, bullets `-`, as Graffiti has always written them.
 */
export function toMarkdownString(tree: Nodes): string {
  return serialize(tree, []);
}

function serialize(tree: Nodes, extra: Array<ToMarkdownExtension>): string {
  return toMarkdown(tree, {
    emphasis: "_",
    bullet: "-",
    rule: "-",
    fences: true,
    listItemIndent: "one",
    extensions: [
      DIRECTIVE,
      STRIKETHROUGH,
      gfmTableToMarkdown({ tablePipeAlign: false }),
      gfmTaskListItemToMarkdown(),
      ...extra,
    ],
  }).replace(/\n+$/, "");
}

/**
 * Phrasing as Markdown, as written in the middle of a line: what only needs escaping where a
 * line starts (`#`, `~`, `1.`) isn't. For text, links and directives spliced into prose
 * (`rewriteMarkdown`); a paragraph of its own goes through `toMarkdownString`. That prose may be a
 * table's cell, which a bare `|` would end, so every `|` is escaped.
 */
export function phrasingToMarkdown(nodes: Array<PhrasingContent>): string {
  // Written after a letter, which is then dropped, so none of it is at the start of a line.
  return serialize({ type: "paragraph", children: [textNode("x"), ...nodes] }, [
    { unsafe: [{ character: "|", inConstruct: "phrasing" }] },
  ]).slice(1);
}

export function textNode(value: string): Text {
  return { type: "text", value };
}

/** A node's text with every mark dropped: a link's label, an image's alt, code's contents. */
export function nodeText(node: Nodes): string {
  return toString(node);
}

/**
 * Directives `<Markdown>` draws, whose label and attributes a rewrite never reads as prose; any
 * other is text to both. A new one in Graffiti's `ISLANDS` goes here too (`islands.test.ts` checks).
 */
export const DIRECTIVES: ReadonlySet<string> = new Set([
  "person",
  "team",
  "github",
  "wiki",
  "emoji",
]);

/** Nodes whose source is never prose: code, HTML, links, images and Graffiti's directives. */
const OPAQUE = new Set<Nodes["type"]>([
  "code",
  "inlineCode",
  "html",
  "link",
  "linkReference",
  "image",
  "imageReference",
  "definition",
  "footnoteDefinition",
]);

export interface MarkdownRewrite {
  /**
   * A run of prose, as written (escapes included): a text node's source, or the markup of a
   * directive `<Markdown>` doesn't draw. Returns its replacement.
   */
  prose?: (source: string) => string;
  /**
   * Any other node, with its source: a replacement, `false` to keep it as written, or nothing
   * to look inside it (or keep it, for code, links and the like).
   */
  node?: (node: Nodes, source: string) => string | false | undefined;
}

/**
 * Markdown with some of its nodes rewritten, and everything else exactly as written. Parsing
 * finds the nodes, so code, links and URLs are never mistaken for prose; splicing replacements
 * into the source, rather than serializing the whole tree, keeps the rest byte for byte.
 */
export function rewriteMarkdown(markdown: string, rewrite: MarkdownRewrite): string {
  let out = "";
  let last = 0;
  const replace = (start: number, end: number, value: string) => {
    out += markdown.slice(last, start) + value;
    last = end;
  };
  const prose = (start: number, end: number) => {
    if (rewrite.prose && end > start) {
      replace(start, end, rewrite.prose(markdown.slice(start, end)));
    }
  };
  const visit = (node: Nodes) => {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) {
      return;
    }
    const replacement = rewrite.node?.(node, markdown.slice(start, end));
    if (typeof replacement === "string") {
      replace(start, end, replacement);
      return;
    }
    if (replacement === false || OPAQUE.has(node.type)) {
      return;
    }
    if (node.type === "text") {
      prose(start, end);
      return;
    }
    const isDirective =
      node.type === "textDirective" ||
      node.type === "leafDirective" ||
      node.type === "containerDirective";
    if (isDirective && DIRECTIVES.has(node.name)) {
      return;
    }
    if (!("children" in node)) {
      return;
    }
    // A directive `<Markdown>` doesn't draw is text to it (`10:30`, `in:RM-1`): the markup
    // around its children is prose.
    let cursor = start;
    for (const child of node.children) {
      if (isDirective) {
        prose(cursor, child.position?.start.offset ?? cursor);
      }
      visit(child);
      cursor = child.position?.end.offset ?? cursor;
    }
    if (isDirective) {
      prose(cursor, end);
    }
  };
  visit(parseMarkdown(markdown));
  return out + markdown.slice(last);
}
