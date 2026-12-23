import type { CodeThemePair } from "@graffiti/shared/theme/appearance.ts";
import type {
  LivePosition,
  LiveTextEdit,
  LiveTokenizer,
  ThemedToken,
} from "@pierre/highlights/core";
/**
 * Code blocks in the editor, colored by @pierre/highlights as you type, with the lexers and
 * code themes `<Markdown>` colors fences with (`themes`, the person's, read on every redraw). Each block keeps a `LiveTokenizer`, which
 * re-tokenizes only the lines an edit touched; the plugin hands it each edit as one
 * replacement, found by comparing the block's text before and after.
 */
import { Extension } from "@tiptap/core";
import type { Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

import { codeThemesKey, loadCodeThemes } from "./codeThemes.ts";
import { EMBEDDED, lexerFor } from "./highlighting.ts";
import { PIERRE_THEMES } from "./pierre.ts";

/** One edit turning `before` into `after`: the changed middle, between what they share. */
export function textEdit(before: string, after: string): LiveTextEdit | null {
  if (before === after) {
    return null;
  }
  let start = 0;
  const shortest = Math.min(before.length, after.length);
  while (start < shortest && before[start] === after[start]) {
    start++;
  }
  let end = 0;
  while (
    end < shortest - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  ) {
    end++;
  }
  return {
    range: { start: position(before, start), end: position(before, before.length - end) },
    newText: after.slice(start, after.length - end),
  };
}

/** A UTF-16 offset as a line and column. */
function position(text: string, offset: number): LivePosition {
  const lines = text.slice(0, offset).split("\n");
  return { line: lines.length - 1, character: lines.at(-1)?.length ?? 0 };
}

function ignore(): void {}

/** A token's inline style: its color in both schemes, and its weight and slant. */
export function tokenStyle(token: ThemedToken): string {
  if (token.htmlStyle) {
    return Object.entries(token.htmlStyle)
      .map(([property, value]) => `${property}:${value}`)
      .join(";");
  }
  const style = token.color ? [`color:${token.color}`] : [];
  const flags = token.fontStyle ?? 0;
  if (flags & 1) {
    style.push("font-style:italic");
  }
  if (flags & 2) {
    style.push("font-weight:600");
  }
  return style.join(";");
}

type Tokenizers = {
  create: (code: string, language: string) => LiveTokenizer;
};

/**
 * `LiveTokenizer` runs on the highlighter's own WebAssembly, which the slim `core` entry leaves
 * to the caller. Fetching the `.wasm` file streams and compiles it, rather than the full entry's
 * half-megabyte base64 copy.
 */
let wasm: Promise<void> | undefined;

function loadWasm(): Promise<void> {
  wasm ??= (async () => {
    const [{ init }, { default: url }] = await Promise.all([
      import("@pierre/highlights/core"),
      import("@pierre/highlights/highlights.wasm?url"),
    ]);
    init(await WebAssembly.compileStreaming(fetch(url)));
  })().catch((error: unknown) => {
    wasm = undefined;
    throw error;
  });
  return wasm;
}

/** Loads a lexer and makes tokenizers with it in a pair of themes, once per lexer and pair. */
const loads = new Map<string, Promise<Tokenizers | null>>();

/** What's loaded for a lexer in a pair of themes is kept under this. */
function loadKey(lexer: string, themes: CodeThemePair): string {
  return `${lexer} ${codeThemesKey(themes)}`;
}

/**
 * The editor colors code only once its view is up in the browser, so the server's bundle leaves
 * the lexers and their WebAssembly out.
 */
const loadLexer: (lexer: string, themes: CodeThemePair) => Promise<Tokenizers | null> = import.meta
  .env.SSR
  ? () => Promise.resolve(null)
  : loadBrowserLexer;

function loadBrowserLexer(lexer: string, pair: CodeThemePair): Promise<Tokenizers | null> {
  const key = loadKey(lexer, pair);
  let load = loads.get(key);
  if (!load) {
    load = (async () => {
      const [core, themes, { LEXERS }] = await Promise.all([
        import("@pierre/highlights/core"),
        loadCodeThemes(pair),
        import("@graffiti/shared/markdown/highlightLexers.ts"),
        loadWasm(),
      ]);
      const langs = await Promise.all(
        [lexer, ...(EMBEDDED.get(lexer) ?? [])].map(async (name) => {
          const module = LEXERS.get(name);
          return module ? (await module()).default : null;
        }),
      );
      core.registerLanguages(langs.filter((lang) => lang !== null));
      return {
        create: (code: string, language: string) =>
          new core.LiveTokenizer({ code, lang: language, themes, defaultColor: "light-dark()" }),
      };
    })().catch((error: unknown) => {
      reportError(error);
      return null;
    });
    loads.set(key, load);
  }
  return load;
}

/** Lexers whose load has finished in a pair of themes (`loadKey`), with tokenizers or without. */
const loaded = new Map<string, Tokenizers | null>();

/**
 * A tokenizer and the text it holds. It lives outside the editor's state, which ProseMirror may
 * apply more than once or keep past its view, so edits are worked out from the tokenizer's own
 * text rather than from whichever state is being built.
 */
type Slot = {
  pos: number;
  /** The lexer and themes its tokenizer colors with (`loadKey`). */
  key: string;
  language: string;
  text: string;
  tokenizer: LiveTokenizer;
};

const KEY = new PluginKey<DecorationSet>("codeHighlighting");

export const CodeHighlighting = Extension.create<{ themes: () => CodeThemePair }>({
  name: "codeHighlighting",
  addOptions: () => ({ themes: () => PIERRE_THEMES }),
  addProseMirrorPlugins() {
    let slots: Array<Slot> = [];
    let requestRefresh: (lexer: string, themes: CodeThemePair) => void = ignore;
    const { themes: currentThemes } = this.options;

    const build = (doc: ProseMirrorNode): DecorationSet => {
      const themes = currentThemes();
      const kept: Array<Slot> = [];
      const decorations: Array<Decoration> = [];
      doc.descendants((node, pos) => {
        if (node.type.name !== "codeBlock") {
          return true;
        }
        const language = String(node.attrs["language"] ?? "");
        const text = node.textContent;
        const lexer = language ? lexerFor(text, language) : undefined;
        if (!lexer) {
          return false;
        }
        const key = loadKey(lexer, themes);
        const tokenizers = loaded.get(key);
        if (tokenizers === undefined) {
          requestRefresh(lexer, themes);
          return false;
        }
        if (tokenizers === null) {
          return false;
        }
        const free = slots.filter(
          (slot) => slot.key === key && slot.language === language && !kept.includes(slot),
        );
        const slot =
          free.find((candidate) => candidate.pos === pos) ??
          free.find((candidate) => candidate.text === text) ??
          free[0];
        let tokenizer: LiveTokenizer;
        if (slot) {
          const edit = textEdit(slot.text, text);
          if (edit) {
            slot.tokenizer.applyEdits([edit]);
          }
          slot.text = text;
          slot.pos = pos;
          kept.push(slot);
          tokenizer = slot.tokenizer;
        } else {
          tokenizer = tokenizers.create(text, language);
          kept.push({ pos, key, language, text, tokenizer });
        }
        decorations.push(...blockDecorations(pos, tokenizer));
        return false;
      });
      for (const slot of slots) {
        if (!kept.includes(slot)) {
          slot.tokenizer.dispose();
        }
      }
      slots = kept;
      return DecorationSet.create(doc, decorations);
    };

    return [
      new Plugin<DecorationSet>({
        key: KEY,
        state: {
          init: (_config, state) => build(state.doc),
          apply: (tr: Transaction, value) =>
            tr.docChanged || tr.getMeta(KEY) ? build(tr.doc) : value,
        },
        props: {
          decorations: (state) => KEY.getState(state),
        },
        view: (view) => {
          requestRefresh = (lexer, themes) => {
            void loadLexer(lexer, themes).then((tokenizers) => {
              const key = loadKey(lexer, themes);
              if (!loaded.has(key)) {
                loaded.set(key, tokenizers);
              }
              if (!view.isDestroyed) {
                view.dispatch(view.state.tr.setMeta(KEY, true));
              }
            });
          };
          // Blocks found before the view existed asked no one; ask again once it's up.
          setTimeout(() => {
            if (!view.isDestroyed) {
              view.dispatch(view.state.tr.setMeta(KEY, true));
            }
          });
          return {
            // Frees the tokenizers' WebAssembly memory with the editor.
            destroy: () => {
              requestRefresh = ignore;
              for (const slot of slots) {
                slot.tokenizer.dispose();
              }
              slots = [];
            },
          };
        },
      }),
    ];
  },
});

/**
 * The code themes an open editor colors with, changed without making the editor again: the
 * `themes` option reads `get`, and `set` takes the person's new ones (then redraw).
 */
export function editorCodeThemes(initial: CodeThemePair) {
  let current = initial;
  return {
    get: () => current,
    set: (themes: CodeThemePair) => {
      current = themes;
    },
  };
}

/** Colors the editor's code blocks again, in the themes its `themes` option gives now. */
export function redrawCodeHighlighting(editor: Editor): void {
  editor.view.dispatch(editor.state.tr.setMeta(KEY, true));
}

/** A block's tokens as inline decorations, line by line. */
function blockDecorations(pos: number, tokenizer: LiveTokenizer): Array<Decoration> {
  const decorations: Array<Decoration> = [];
  // The block's text starts one past its own position.
  let lineStart = pos + 1;
  for (let line = 0; line < tokenizer.lineCount; line++) {
    for (const token of tokenizer.getLineTokens(line).tokens) {
      const style = tokenStyle(token);
      if (style && token.content) {
        const from = lineStart + token.offset;
        decorations.push(Decoration.inline(from, from + token.content.length, { style }));
      }
    }
    lineStart += tokenizer.getLineLength(line) + 1;
  }
  return decorations;
}
