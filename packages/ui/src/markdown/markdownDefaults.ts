import type { IslandPicker } from "@graffiti/client/markdown/islandPicker.ts";
/**
 * What an app sets once for every `<Markdown>` and `<MarkdownEditor>` under its
 * `<MarkdownProvider>`, and the rules for how a call's own props win over it. Types only from the
 * editor's modules, so reading this keeps TipTap out of pages that only render Markdown.
 */
import type { ReactiveIslands } from "@pierre/words/react";

import type { EditorImages } from "./editorImages.ts";
import type { PastedLink } from "./editorPaste.ts";
import type { Island } from "./islands.ts";
import type { MentionSource } from "./MarkdownEditor.tsx";

/**
 * An app's defaults. Safety isn't here: `remoteContent` and `urlTransform` are decided by each
 * call, where the text's source is known, so no provider can let untrusted text fetch.
 */
export interface MarkdownDefaults {
  /** The islands text can name and the editor inserts. Keep the array stable (a module constant). */
  islands?: ReadonlyArray<Island> | undefined;
  /** A link's target, pointed at the app's own page for it. */
  rewriteHref?: ((url: string) => string) | undefined;
  /** What `@` mentions in the editor. */
  mentions?: MentionSource | undefined;
  /** Other menus that insert an island as you type, like `:` for emoji. */
  pickers?: ReadonlyArray<IslandPicker> | undefined;
  /** Where the editor stores images, and which image addresses may show. */
  images?: EditorImages | undefined;
  /** What a link pasted into the editor becomes; null for a plain link. */
  pasteLink?: ((url: string) => PastedLink | null) | undefined;
}

/** The defaults as `<Markdown>` reads them, with the islands already in Words' form. */
export interface ProvidedDefaults extends MarkdownDefaults {
  renderIslands?: ReactiveIslands | undefined;
}

/**
 * A call's value, else the provider's. `null` on the call turns the provider's off, for
 * text that should render or edit without it.
 */
export function ownOrProvided<T>(
  own: T | null | undefined,
  provided: T | undefined,
): T | undefined {
  return own === undefined ? provided : (own ?? undefined);
}

export interface MarkdownCallOptions {
  islands?: ReactiveIslands | null | undefined;
  rewriteHref?: ((url: string) => string) | null | undefined;
}

/** The islands and link rewriting a `<Markdown>` renders with. */
export function markdownCallOptions(own: MarkdownCallOptions, provided: ProvidedDefaults) {
  return {
    islands: ownOrProvided(own.islands, provided.renderIslands),
    rewriteHref: ownOrProvided(own.rewriteHref, provided.rewriteHref),
  };
}

export interface EditorCallOptions {
  islands?: ReadonlyArray<Island> | undefined;
  mentions?: MentionSource | null | undefined;
  pickers?: ReadonlyArray<IslandPicker> | undefined;
  images?: EditorImages | null | undefined;
  pasteLink?: ((url: string) => PastedLink | null) | null | undefined;
  placeholder?: string | undefined;
}

const NO_ISLANDS: ReadonlyArray<Island> = [];
const NO_PICKERS: ReadonlyArray<IslandPicker> = [];

/**
 * What a `<MarkdownEditor>` edits with. An empty `islands` or `pickers` array on the call turns
 * the provider's off; without either, the editor has blocks and formatting and nothing else.
 */
export function editorCallOptions(own: EditorCallOptions, provided: MarkdownDefaults) {
  const mentions = ownOrProvided(own.mentions, provided.mentions);
  const pickers = own.pickers ?? provided.pickers ?? NO_PICKERS;
  return {
    islands: own.islands ?? provided.islands ?? NO_ISLANDS,
    mentions,
    pickers,
    images: ownOrProvided(own.images, provided.images),
    pasteLink: ownOrProvided(own.pasteLink, provided.pasteLink),
    placeholder:
      own.placeholder ??
      (mentions || pickers.some((picker) => picker.char === "@")
        ? "Type / for blocks or @ to mention someone"
        : "Type / for blocks"),
  };
}
