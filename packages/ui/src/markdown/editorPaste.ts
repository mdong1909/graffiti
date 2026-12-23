/**
 * What pasting and copying do in the editor. A pasted link becomes what the app says it is (a
 * mention, a wiki page, a link titled with an issue key), or a link on the selected words.
 * Pasted plain text is read as Markdown, so text copied from a Markdown file or another Graffiti
 * editor keeps its formatting, except where that would run its lines together: code and stack
 * traces become a code block, and other plain lines stay on lines of their own. Copying out of the editor gives Markdown as the
 * plain text, so it pastes anywhere as the stored format.
 */
import { Extension } from "@tiptap/core";
import type { Editor, JSONContent } from "@tiptap/core";
import type { Fragment, Slice } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";

import { docToMarkdown, markdownToDoc } from "./editorDocument.ts";
import type { IslandSpec } from "./islands.ts";

/**
 * What a pasted link becomes: an island, or a link labeled as it's typed. `kind` names what it
 * is ("Jira issue"), for the link toolbar's Show as.
 */
export type PastedLink =
  | { island: string; label: string; attrs: Readonly<Record<string, string>>; kind?: string }
  | { href: string; text: string; kind?: string };

export type PasteKind = { kind: "link"; url: string } | { kind: "markdown" } | { kind: "html" };

/**
 * How to read what was pasted: a lone web address is a link, plain text is Markdown, and HTML
 * from anything but a code editor keeps its formatting. Code editors put their highlighting on
 * the clipboard as HTML, which would paste as colored spans rather than the text.
 */
export function pasteKind(text: string, types: ReadonlyArray<string>): PasteKind {
  const trimmed = text.trim();
  if (/^https?:\/\/\S+$/i.test(trimmed) && URL.canParse(trimmed)) {
    return { kind: "link", url: trimmed };
  }
  const fromCodeEditor = types.includes("vscode-editor-data");
  return types.includes("text/html") && !fromCodeEditor ? { kind: "html" } : { kind: "markdown" };
}

/** The editor's content for a pasted link, with nothing selected. */
export function pastedLinkContent(url: string, link: PastedLink | null): Array<JSONContent> {
  if (link && "island" in link) {
    return [{ type: link.island, attrs: { ...link.attrs, label: link.label } }];
  }
  const text = link?.text ?? url;
  const href = link?.href ?? url;
  return [{ type: "text", text, marks: [{ type: "link", attrs: { href } }] }];
}

/** The selection's content as Markdown, for the clipboard's plain text. */
export function sliceMarkdown(
  content: Array<JSONContent>,
  islands: ReadonlyArray<IslandSpec>,
): string {
  const inline = new Set([...INLINE, ...islands.map((island) => island.name)]);
  // Words picked from inside a paragraph come without it.
  const blocks = content.some((node) => inline.has(node.type ?? ""))
    ? [{ type: "paragraph", content }]
    : content;
  return docToMarkdown({ type: "doc", content: blocks }, islands);
}

const INLINE = ["text", "hardBreak", "image", "markdownInline"];

/**
 * What pasted Markdown inserts. A single paragraph goes in as its words, with the spaces copied
 * around them, so pasting a phrase continues the line rather than starting a paragraph.
 */
export function pastedContent(text: string, doc: JSONContent): Array<JSONContent> {
  const blocks = doc.content ?? [];
  const only = blocks.length === 1 ? blocks[0] : undefined;
  if (only?.type !== "paragraph") {
    return blocks;
  }
  const space = (edge: RegExp) => (edge.test(text) ? [{ type: "text", text: " " }] : []);
  return [...space(/^[ \t]/), ...(only.content ?? []), ...space(/[ \t]$/)];
}

/** What VS Code calls text that isn't code. */
const TEXT_MODES = new Set(["markdown", "plaintext"]);

/** VS Code's language names that a fence writes another way. */
const FENCE_NAMES = new Map([
  ["javascriptreact", "jsx"],
  ["typescriptreact", "tsx"],
]);

/** The language of a copy from VS Code, from its `vscode-editor-data`; null for text or no copy. */
function copiedLanguage(editorData: string): string | null {
  const data: unknown = editorData ? JSON.parse(editorData) : null;
  const mode = typeof data === "object" && data !== null && "mode" in data ? data.mode : null;
  return typeof mode === "string" && !TEXT_MODES.has(mode) ? (FENCE_NAMES.get(mode) ?? mode) : null;
}

/**
 * Whether text with no Markdown blocks in it is code, or a stack trace: a line is indented right
 * under one that isn't, and nothing is fenced.
 */
function looksLikeCode(text: string, blocks: ReadonlyArray<JSONContent>): boolean {
  return (
    /^\S.*\n(?: {2,}|\t)[ \t]*\S/m.test(text) &&
    !/^ {0,3}(?:```|~~~)/m.test(text) &&
    blocks.every((block) => block.type === "paragraph" || block.type === "codeBlock")
  );
}

/** Whether a block is a paragraph with no formatting of its own; a bare address is still plain. */
function isPlain(block: JSONContent): boolean {
  return (
    block.type === "paragraph" &&
    (block.content ?? []).every(
      (node) =>
        node.type === "text" &&
        (node.marks ?? []).every(
          (mark) => mark.type === "link" && String(mark.attrs?.["href"]).includes(node.text ?? ""),
        ),
    )
  );
}

/**
 * What pasted text inserts. `editorData` is the clipboard's `vscode-editor-data`, which names the
 * language of lines copied from VS Code; a word or a phrase from there is text like any other.
 */
export function pastedText(
  text: string,
  editorData: string,
  islands: ReadonlyArray<IslandSpec>,
): Array<JSONContent> {
  const lines = text.replaceAll(/\r\n?/g, "\n");
  const language = lines.trim().includes("\n") ? copiedLanguage(editorData) : null;
  const doc = markdownToDoc(lines, islands);
  const blocks = doc.content ?? [];
  if (language || looksLikeCode(lines, blocks)) {
    const code = { type: "text", text: lines.replace(/\n+$/, "") };
    return [{ type: "codeBlock", attrs: { language }, content: [code] }];
  }
  // Two spaces at a line's end are Markdown's hard break.
  return pastedContent(
    lines,
    blocks.every(isPlain)
      ? markdownToDoc(lines.replaceAll(/(\S)[ \t]*\n(?=[ \t]*\S)/g, "$1  \n"), islands)
      : doc,
  );
}

export function editorPaste({
  islands,
  pasteLink,
}: {
  islands: ReadonlyArray<IslandSpec>;
  pasteLink?: ((url: string) => PastedLink | null) | undefined;
}) {
  return Extension.create({
    name: "markdownPaste",
    addProseMirrorPlugins() {
      const editor = this.editor;
      return [
        new Plugin({
          key: new PluginKey("markdownPaste"),
          props: {
            handlePaste: (view, event) => {
              const data = event.clipboardData;
              if (!data || view.state.selection.$from.parent.type.spec.code) {
                return false;
              }
              const text = data.getData("text/plain");
              const paste = pasteKind(text, [...data.types]);
              if (paste.kind === "html") {
                return false;
              }
              if (paste.kind === "link") {
                pasteUrl(editor, paste.url, pasteLink?.(paste.url) ?? null);
                return true;
              }
              editor
                .chain()
                .focus()
                .insertContent(pastedText(text, data.getData("vscode-editor-data"), islands))
                .run();
              return true;
            },
            clipboardTextSerializer: (slice: Slice) =>
              sliceMarkdown(fragmentJson(slice.content), islands),
          },
        }),
      ];
    },
  });
}

/** A fragment's nodes as the editor's JSON. */
function fragmentJson(fragment: Fragment): Array<JSONContent> {
  const json: unknown = fragment.toJSON();
  return Array.isArray(json) ? json.filter(isJsonContent) : [];
}

function isJsonContent(value: unknown): value is JSONContent {
  return typeof value === "object" && value !== null && "type" in value;
}

/** A link on the selected words, or the link's own content where nothing is selected. */
function pasteUrl(editor: Editor, url: string, link: PastedLink | null) {
  if (!editor.state.selection.empty) {
    editor
      .chain()
      .focus()
      .setLink({ href: link && "href" in link ? link.href : url })
      .run();
    return;
  }
  editor
    .chain()
    .focus()
    .insertContent([...pastedLinkContent(url, link), { type: "text", text: " " }])
    .unsetMark("link")
    .run();
}
