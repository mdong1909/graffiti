import { PIERRE_HIGHLIGHTER } from "@graffiti/shared/markdown/highlighter.ts";
import type { CodeThemePair } from "@graffiti/shared/theme/appearance.ts";
import { useComputedColorScheme } from "@mantine/core";
import { useMemo } from "react";
import type { CSSProperties } from "react";

import { REDACTED_SECRET_CSS } from "../redactedSecret.ts";
import { FOLD_HEIGHT, GAP } from "./codeChrome.ts";
import { useCodeThemes } from "./codeThemes.ts";

export { PIERRE_THEMES } from "@graffiti/shared/markdown/highlighter.ts";

/**
 * Shared setup for Pierre's code components (@pierre/diffs, @pierre/trees). Syntax colors
 * come from the person's highlight theme (`useCodeThemes`), Pierre's own by default; everything
 * else from the Mantine theme, through the variables in `pierre.module.css`.
 */

/** Light or dark to match the app's color scheme, which may differ from the system's. */
export function usePierreThemeType(): "light" | "dark" {
  return useComputedColorScheme("light", { getInitialValueInEffect: true });
}

/**
 * CSS for inside Pierre's shadow root, in diffs' `unsafe` layer, the only one that outranks the
 * background its themes set inline. Light or dark follows the page's `color-scheme`, which Mantine
 * sets from the app's color scheme, so code the server drew before it knew the scheme is right. The rest keeps numbers and folds out of a text selection with
 * the default cursor, gives line numbers a gutter of their own, and insets code from the frame as
 * far as a header's text, with or without numbers (Pierre pads lines by 1ch, numbers by 2ch).
 *
 * The gutter's color is drawn behind the whole scroller (`[data-code]`), not only behind the
 * numbers, so it runs through Pierre's padding above the first line and below the last, and under
 * the scrollbar. `--graffiti-code-gutter` is its width, set per view (`gutterCss`).
 *
 * Pierre's scrollbar thumb is its context background, which is the code's own here, so it would be
 * invisible: it's the text color at 25% (45% on hover), shown whenever code is wider than its frame.
 *
 * Folds in a diff are one flat row in the gutter's color, as tall as `FOLD_HEIGHT`, with the count
 * in the UI's dimmed text where the code starts and Pierre's expand arrows as small icons in the
 * gutter, the same with the whole file or only a patch.
 */
export const CODE_CSS = `:host { color-scheme: inherit; }
:host, pre, [data-diffs] {
  --diffs-bg: var(--graffiti-code-bg) !important;
  --diffs-light-bg: var(--graffiti-code-bg) !important;
  --diffs-dark-bg: var(--graffiti-code-bg) !important;
  background: var(--graffiti-code-bg) !important;
}
pre:not([data-disable-line-numbers]) [data-code] {
  background: linear-gradient(to right,
    var(--graffiti-code-header-bg) calc(var(--graffiti-code-gutter, 0px) - 1px),
    var(--mantine-color-default-border) 0 var(--graffiti-code-gutter, 0px),
    transparent 0);
}
[data-file]:not([data-disable-line-numbers]) [data-gutter],
[data-file]:not([data-disable-line-numbers]) [data-column-number]:not([data-selected-line]) {
  background: var(--graffiti-code-header-bg);
}
pre:not([data-disable-line-numbers]) [data-column-number] { padding-left: var(--diffs-gap-inline); padding-right: 8px; }
[data-line] { padding-inline: var(--diffs-gap-inline); }
[data-disable-line-numbers] [data-line] { padding-inline-start: var(--diffs-gap-inline); }
[data-gutter], [data-column-number], [data-separator] { user-select: none; cursor: default; }
[data-separator] * { cursor: default; }
[data-code]::-webkit-scrollbar-thumb { border-width: 2px; border-radius: 5px; background-color: color-mix(in srgb, var(--mantine-color-text) 25%, transparent); }
[data-code]:hover::-webkit-scrollbar-thumb { background-color: color-mix(in srgb, var(--mantine-color-text) 45%, transparent); }
@supports (-moz-appearance: none) {
  [data-code] { scrollbar-color: color-mix(in srgb, var(--mantine-color-text) 25%, transparent) transparent; }
}
[data-separator=line-info], [data-separator=line-info-basic] {
  height: ${FOLD_HEIGHT}px;
  margin-block: 0 !important;
  background: var(--graffiti-code-header-bg);
  box-shadow: inset 0 1px var(--mantine-color-default-border), inset 0 -1px var(--mantine-color-default-border);
}
/* A fold at the very start or end of a diff sits against the header or the frame's edge. */
[data-code]:has([data-gutter] > [data-separator-first]) { padding-top: 0; }
[data-code]:has([data-gutter] > [data-separator-last]) { padding-bottom: 0; }
[data-separator-wrapper] {
  padding-inline: 0 !important;
  background: transparent !important;
  inset-block: 1px;
  height: auto;
  border-radius: 0 !important;
}
[data-unified] [data-separator=line-info] [data-separator-wrapper],
[data-unified] [data-separator=line-info-basic] [data-separator-wrapper] {
  width: 100cqi;
}
[data-separator-wrapper] > * { border-radius: 0 !important; background: transparent !important; }
[data-gutter] [data-expand-index] [data-separator-wrapper],
[data-gutter] [data-expand-index] [data-separator-wrapper][data-separator-multi-button] {
  display: flex;
  grid-template: none;
}
[data-expand-button] {
  min-width: 0;
  width: 18px;
  border: 0;
  color: var(--mantine-color-dimmed);
}
[data-expand-button]:first-child { margin-left: 4px; }
[data-expand-button] svg { width: 12px; height: 12px; }
[data-expand-button]:hover { color: var(--mantine-color-text); cursor: pointer; }
/* The count starts where the code does, past the gutter; the arrows sit in the gutter. */
[data-separator-content] {
  position: absolute;
  inset-block: 0;
  left: calc(var(--graffiti-code-gutter, 0px) + var(--diffs-gap-inline));
  right: 0;
  padding-inline: 0 !important;
  font-family: var(--mantine-font-family);
  font-size: var(--mantine-font-size-xs);
  color: var(--mantine-color-dimmed);
}
[data-expand-index] [data-separator-content]:hover { text-decoration: none; color: var(--mantine-color-text); cursor: pointer; }
${REDACTED_SECRET_CSS}`;

/**
 * The gutter's width for `CODE_CSS`: Pierre sizes its number column to the widest number, with
 * 12px and 8px of padding and a 1px edge, so it follows the digits in the last line number.
 */
export function gutterCss(lastLine: number): string {
  return `:host { --graffiti-code-gutter: ${gutterWidth(lastLine)}; }`;
}

/** The gutter's width, as CSS, for code whose last line is numbered `lastLine`. */
export function gutterWidth(lastLine: number): string {
  return `calc(${GAP + 8 + 1}px + ${String(lastLine).length}ch)`;
}

/**
 * How far along the first line of `contents` reaches, as CSS, for `CodeCorner` to keep clear of. A
 * tab is two columns, as Pierre draws it.
 */
export function firstLineWidth(contents: string, numbers: boolean, lines: number): string {
  const [first = ""] = contents.split("\n", 1);
  const columns = first.replaceAll("\t", "  ").length;
  return `calc(${numbers ? `${gutterWidth(lines)} + ` : ""}${GAP}px + ${columns}ch)`;
}

/**
 * CSS numbering a file view's lines from `startLine` rather than 1, for an excerpt of a file.
 * Pierre numbers a file from 1 with no way to start elsewhere, so each number cell hides Pierre's
 * and shows its own. Empty when the excerpt starts at line 1.
 */
export function lineNumberCss(startLine: number, lines: number): string {
  if (startLine === 1) {
    return "";
  }
  const numbers = Array.from(
    { length: lines },
    (_, index) =>
      `[data-column-number="${index + 1}"]::before { content: "${startLine + index}"; }`,
  );
  return `[data-column-number] [data-line-number-content] { display: none; }\n${numbers.join("\n")}`;
}

/** Options every diffs view shares: code themes in a scheme, @pierre/highlights, no header of its own. */
export function pierreCodeOptions(theme: CodeThemePair, themeType: "light" | "dark") {
  return {
    theme,
    themeType,
    preferredHighlighter: PIERRE_HIGHLIGHTER,
    unsafeCSS: CODE_CSS,
    disableFileHeader: true,
  } as const;
}

/**
 * `pierreCodeOptions` with the person's code themes in the app's current scheme, the same object
 * until either changes: Pierre draws a file again whenever its options aren't the same ones.
 */
export function usePierreCodeOptions() {
  const themeType = usePierreThemeType();
  const themes = useCodeThemes();
  return useMemo(() => pierreCodeOptions(themes, themeType), [themes, themeType]);
}

export const FILL: CSSProperties = { display: "block", width: "100%" };
