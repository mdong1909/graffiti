import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";

import { wordsIslands } from "./islands.ts";
import type { MarkdownDefaults, ProvidedDefaults } from "./markdownDefaults.ts";

export type { MarkdownDefaults };

const NONE: ProvidedDefaults = {};
const Defaults = createContext<ProvidedDefaults>(NONE);

/**
 * Sets an app's islands, link rewriting, mentions, pickers, images and pasted links once, for
 * every `<Markdown>` and `<MarkdownEditor>` inside it. A prop on a call wins, and `null` turns a
 * default off. Without a provider, Markdown renders with no islands and links as written, and the
 * editor has blocks and formatting only.
 *
 * Whether text may fetch (`remoteContent`, `urlTransform`) stays on each call: the provider
 * can't turn it on.
 *
 * Keep each value stable (module constants, or memoized): the editor rebuilds when one changes.
 * This module imports no editor code, so mounting it at the root keeps TipTap lazy.
 */
export function MarkdownProvider({
  islands,
  rewriteHref,
  mentions,
  pickers,
  images,
  pasteLink,
  children,
}: MarkdownDefaults & { children: ReactNode }) {
  const renderIslands = useMemo(() => (islands ? wordsIslands(islands) : undefined), [islands]);
  const value = useMemo(
    () => ({ islands, renderIslands, rewriteHref, mentions, pickers, images, pasteLink }),
    [islands, renderIslands, rewriteHref, mentions, pickers, images, pasteLink],
  );
  return <Defaults value={value}>{children}</Defaults>;
}

/** The nearest provider's defaults, or none. */
export function useMarkdownDefaults(): ProvidedDefaults {
  return useContext(Defaults);
}
