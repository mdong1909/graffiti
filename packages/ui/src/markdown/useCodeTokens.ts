import type { CodeToken } from "@graffiti/shared/markdown/codeLines.ts";
import type { CodeThemePair } from "@graffiti/shared/theme/appearance.ts";
import { useEffect, useState } from "react";

import { PIERRE_HIGHLIGHTER, useCodeThemes } from "./codeThemes.ts";

/** Languages Pierre has no grammar for; their code stays plain. */
const PLAIN = new Set(["text", "plaintext", "txt", ""]);

/**
 * `code` split into lines of colored tokens in `themes`, or `null` for plain text. The language is
 * `lang`, or what Pierre makes of `path`. Loads Pierre and its highlighter the first time.
 */
export async function loadCodeTokens(
  code: string,
  path: string | undefined,
  lang: string | undefined,
  themes: CodeThemePair,
): Promise<Array<Array<CodeToken>> | null> {
  const { getFiletypeFromFileName, getSharedHighlighter } = await import("@pierre/diffs");
  const language = lang ?? (path ? getFiletypeFromFileName(path) : undefined);
  if (!language || PLAIN.has(language)) {
    return null;
  }
  const highlighter = await getSharedHighlighter({
    themes: [themes.light, themes.dark],
    langs: [language],
    preferredHighlighter: PIERRE_HIGHLIGHTER,
  });
  const { tokens } = highlighter.codeToTokens(code, {
    lang: language,
    themes,
    defaultColor: false,
  });
  return tokens.map((line) =>
    line.map((token) => ({
      content: token.content,
      light: token.htmlStyle?.["--hls-light"],
      dark: token.htmlStyle?.["--hls-dark"],
    })),
  );
}

/**
 * `code` split into lines of colored tokens with the person's light and dark code themes, the
 * same colors `CodeBlock` draws, or `null` until the highlighter and the language have loaded (and
 * always for plain text). The language is `lang`, or what Pierre makes of `path`. Highlighting
 * runs in the browser after the code first shows, so the server and hydration draw it plain and
 * the colors follow. Pierre itself loads then too: it's most of a megabyte, and search results
 * draw code on pages that otherwise never need it.
 */
export function useCodeTokens(
  code: string,
  path: string | undefined,
  lang: string | undefined,
): ReadonlyArray<ReadonlyArray<CodeToken>> | null {
  const themes = useCodeThemes();
  const [state, setState] = useState<{
    code: string;
    path: string | undefined;
    lang: string | undefined;
    lines: Array<Array<CodeToken>>;
  } | null>(null);

  useEffect(() => {
    if (!lang && !path) {
      return;
    }
    let live = true;
    loadCodeTokens(code, path, lang, themes)
      .then((lines) => {
        if (live && lines) {
          setState({ code, path, lang, lines });
        }
      })
      // A grammar that fails to load leaves the code plain.
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [code, path, lang, themes]);

  // After a change of themes, the old colors stay until the new ones are ready.
  return state && state.code === code && state.path === path && state.lang === lang
    ? state.lines
    : null;
}
