import { LANGUAGE_MODULES } from "@graffiti/shared/markdown/highlightLanguages.ts";
import type { CodeThemePair } from "@graffiti/shared/theme/appearance.ts";
import type { CodeHighlighterPlugin, PluginConfig } from "@pierre/words/react";
import { useEffect, useState } from "react";

import { codeThemesKey, loadCodeThemes, useCodeThemes } from "./codeThemes.ts";

/**
 * Syntax highlighting for fenced code in `<Markdown>`, with @pierre/highlights in the person's light
 * and dark code themes, the ones the other code views use (`useCodeThemes`).
 *
 * Code is colored in the browser only. The server and the browser's first render draw it plain, so
 * hydration always matches and nothing waits for the highlighter. Once a Markdown has mounted, the
 * lexers for the languages words asked it to highlight load and it draws again in color.
 *
 * Every token gets both colors as `light-dark(…)`, which follows the `color-scheme` Mantine sets
 * from the app's color scheme. The code keeps the background `prose.module.css` gives code blocks.
 *
 * Only the lexers a page's code needs load: each language's module (a few KB of WebAssembly),
 * found by name in the package's own table (`highlightLanguages.ts`), plus the languages it embeds
 * (`EMBEDDED`). Each block is highlighted by its own language's highlighter, so its colors never
 * depend on what else loaded. That's why this doesn't use words' `createHighlightsPlugin`: it
 * imports @pierre/highlights' full entry, every lexer in one 400 KB module.
 */

/** Languages whose code holds other languages, and the lexers that color those parts. */
export const EMBEDDED: ReadonlyMap<string, ReadonlyArray<string>> = new Map([
  ["astro", ["css", "typescript"]],
  ["html", ["css", "typescript"]],
  ["svelte", ["css", "typescript"]],
  ["vue", ["css", "typescript"]],
]);

/**
 * Code longer than this stays plain: every token gets its own styled span, so a huge block would
 * become many times its size in HTML.
 */
export const MAX_CODE_LENGTH = 100_000;

/**
 * The lexer module that colors a block, or undefined when it stays plain: too long, no language,
 * or a language the highlighter doesn't know. The name is only ever looked up in the package's own
 * table, never put into an import path.
 */
export function lexerFor(code: string, language: string): string | undefined {
  return code.length > MAX_CODE_LENGTH ? undefined : LANGUAGE_MODULES.get(language.toLowerCase());
}

/** Colors one block in a lexer's language: the HTML inside its `<code>`. */
export type BlockHighlighter = (code: string, language: string) => string;

export type Highlighting = {
  plugins: PluginConfig;
  /** Lexers for blocks words asked to highlight that this render drew plain. */
  wanted: Set<string>;
};

export type Lexers = {
  /**
   * Words' plugins for one render of a Markdown. Without `color` every block is drawn plain, as
   * on the server; with it, blocks whose lexers have loaded are colored. Either way, the lexers of
   * blocks drawn plain that could be colored are noted in `wanted`, unless their load has already
   * finished without a highlighter.
   */
  highlighting(color: boolean): Highlighting;
  /** Loads lexers' highlighters. Never rejects: a lexer that fails to load is reported and settled. */
  load(lexers: Iterable<string>): Promise<void>;
};

/**
 * The lexers loaded so far and the plugins that color code with them. `loadLexer` makes a lexer's
 * highlighter; `report` hears about a lexer that fails to load and, once per lexer, one that
 * throws while coloring, whose code then stays plain.
 */
export function createLexers(
  loadLexer: (lexer: string) => Promise<BlockHighlighter>,
  report: (error: unknown) => void,
): Lexers {
  const highlighters = new Map<string, BlockHighlighter>();
  const loading = new Map<string, Promise<void>>();
  /** Lexers whose load has finished, with a highlighter or without one. */
  const settled = new Set<string>();
  /** Lexers that threw while coloring, reported once. */
  const broken = new Set<string>();

  const loadOne = (lexer: string) => {
    let load = loading.get(lexer);
    if (!load) {
      load = loadLexer(lexer)
        .then((highlighter) => void highlighters.set(lexer, highlighter), report)
        .finally(() => settled.add(lexer));
      loading.set(lexer, load);
    }
    return load;
  };

  const highlight = (
    lexer: string,
    highlighter: BlockHighlighter,
    code: string,
    language: string,
  ) => {
    try {
      return highlighter(code, language);
    } catch (error) {
      if (!broken.has(lexer)) {
        broken.add(lexer);
        report(error);
      }
      return null;
    }
  };

  return {
    highlighting(color) {
      const wanted = new Set<string>();
      const code: CodeHighlighterPlugin = {
        highlight: ({ code, language }) => {
          const lexer = lexerFor(code, language);
          if (lexer === undefined) {
            return null;
          }
          const highlighter = color ? highlighters.get(lexer) : undefined;
          if (highlighter) {
            return highlight(lexer, highlighter, code, language);
          }
          if (!color || !settled.has(lexer)) {
            wanted.add(lexer);
          }
          return null;
        },
      };
      return { plugins: { code }, wanted };
    },
    async load(lexers) {
      await Promise.all([...lexers].map(loadOne));
    },
  };
}

/**
 * The browser's lexers for a pair of code themes, made once per pair. The server never colors
 * code, so its bundle leaves the lexers out.
 */
const lexersByThemes = new Map<string, Lexers>();

function lexersFor(themes: CodeThemePair): Lexers {
  const key = codeThemesKey(themes);
  let lexers = lexersByThemes.get(key);
  if (!lexers) {
    lexers = createLexers(
      import.meta.env.SSR
        ? () => Promise.reject(new Error("Code is highlighted in the browser"))
        : (lexer) => loadBrowserLexer(lexer, themes),
      (error) => reportError(error),
    );
    lexersByThemes.set(key, lexers);
  }
  return lexers;
}

/**
 * Words' plugins for a Markdown of `source`. Its first render draws code plain, the same as the
 * server's HTML. Once it has mounted, and again whenever its text changes, the lexers of blocks it
 * drew plain that could be colored load, and the Markdown draws again in color. When the person
 * picks other code themes, it draws again in them.
 */
export function useHighlighting(source: string): PluginConfig {
  const lexers = lexersFor(useCodeThemes());
  const [state, setState] = useState(() => ({ lexers, highlighting: lexers.highlighting(false) }));
  if (state.lexers !== lexers) {
    setState({ lexers, highlighting: lexers.highlighting(true) });
  }
  const { highlighting } = state;
  useEffect(() => {
    if (highlighting.wanted.size === 0) {
      return;
    }
    let current = true;
    void lexers.load(highlighting.wanted).then(() => {
      if (current) {
        setState({ lexers, highlighting: lexers.highlighting(true) });
      }
    });
    return () => {
      current = false;
    };
  }, [highlighting, lexers, source]);
  return highlighting.plugins;
}

async function loadBrowserLexer(lexer: string, themes: CodeThemePair): Promise<BlockHighlighter> {
  const [{ createHighlighter }, loaded, { LEXERS }] = await Promise.all([
    import("@pierre/highlights/core"),
    loadCodeThemes(themes),
    import("@graffiti/shared/markdown/highlightLexers.ts"),
  ]);
  const langs = await Promise.all(
    [lexer, ...(EMBEDDED.get(lexer) ?? [])].map((module) => {
      const load = LEXERS.get(module);
      if (!load) {
        throw new Error(`No lexer module named ${module}`);
      }
      return load();
    }),
  );
  const highlighter = await createHighlighter({
    langs: langs.map((lang) => lang.default),
    themes: [loaded.light, loaded.dark],
  });
  const options = { themes, defaultColor: "light-dark()" } as const;
  const decoder = new TextDecoder();
  return (code, language) => {
    const html = decoder.decode(highlighter.codeToHtml(code, { ...options, lang: language }));
    return html.slice(html.indexOf("<code>") + 6, html.lastIndexOf("</code>"));
  };
}
