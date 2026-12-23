import { registerCustomTheme } from "@pierre/diffs";
import type { HighlighterTypes } from "@pierre/diffs";
import type { Theme } from "@pierre/highlights";

import { codeThemes } from "../theme/appearance.ts";
import type { CodeThemeName, CodeThemePair } from "../theme/appearance.ts";

/*
 * Pierre's highlighter as every code view and the server's preload (`codeServer.ts`) set it up:
 * which highlighter, the themes a person can pick, and how they load. No React or DOM, so the
 * server reads it without the browser's code.
 */

/**
 * The highlighter every Pierre view and highlighter load names. @pierre/diffs defaults to Shiki,
 * and `pierre.ts` registers `CODE_THEME_LOADERS` for @pierre/highlights only, so code that left
 * it out would draw empty with @pierre/diffs as published.
 */
export const PIERRE_HIGHLIGHTER = "highlights" satisfies HighlighterTypes;

/**
 * Every @pierre/highlights theme a person can pick code to be colored in (`CODE_HIGHLIGHTS` in
 * `@graffiti/shared/theme/appearance.ts`, and Match base's), each loaded only once something draws code in
 * it. Written out,
 * since the bundler can only split imports it can see.
 */
export const CODE_THEME_LOADERS: Record<CodeThemeName, () => Promise<{ default: Theme }>> = {
  "graffiti-base": () => import("./baseCodeTheme.ts"),
  "pierre-light": () => import("@pierre/highlights/themes/pierre-light"),
  "pierre-dark": () => import("@pierre/highlights/themes/pierre-dark"),
  "pierre-light-soft": () => import("@pierre/highlights/themes/pierre-light-soft"),
  "pierre-dark-soft": () => import("@pierre/highlights/themes/pierre-dark-soft"),
  "pierre-light-vibrant": () => import("@pierre/highlights/themes/pierre-light-vibrant"),
  "pierre-dark-vibrant": () => import("@pierre/highlights/themes/pierre-dark-vibrant"),
  "pierre-light-protanopia-deuteranopia": () =>
    import("@pierre/highlights/themes/pierre-light-protanopia-deuteranopia"),
  "pierre-dark-protanopia-deuteranopia": () =>
    import("@pierre/highlights/themes/pierre-dark-protanopia-deuteranopia"),
  "pierre-light-tritanopia": () => import("@pierre/highlights/themes/pierre-light-tritanopia"),
  "pierre-dark-tritanopia": () => import("@pierre/highlights/themes/pierre-dark-tritanopia"),
  "github-light": () => import("@pierre/highlights/themes/github-light"),
  "github-dark": () => import("@pierre/highlights/themes/github-dark"),
  "catppuccin-latte": () => import("@pierre/highlights/themes/catppuccin-latte"),
  "catppuccin-mocha": () => import("@pierre/highlights/themes/catppuccin-mocha"),
  "rose-pine-dawn": () => import("@pierre/highlights/themes/rose-pine-dawn"),
  "rose-pine": () => import("@pierre/highlights/themes/rose-pine"),
  "solarized-light": () => import("@pierre/highlights/themes/solarized-light"),
  "solarized-dark": () => import("@pierre/highlights/themes/solarized-dark"),
  "everforest-light": () => import("@pierre/highlights/themes/everforest-light"),
  "everforest-dark": () => import("@pierre/highlights/themes/everforest-dark"),
  "gruvbox-light-medium": () => import("@pierre/highlights/themes/gruvbox-light-medium"),
  "gruvbox-dark-medium": () => import("@pierre/highlights/themes/gruvbox-dark-medium"),
  "kanagawa-lotus": () => import("@pierre/highlights/themes/kanagawa-lotus"),
  "kanagawa-wave": () => import("@pierre/highlights/themes/kanagawa-wave"),
  "one-light": () => import("@pierre/highlights/themes/one-light"),
  "one-dark-pro": () => import("@pierre/highlights/themes/one-dark-pro"),
  "vitesse-light": () => import("@pierre/highlights/themes/vitesse-light"),
  "vitesse-dark": () => import("@pierre/highlights/themes/vitesse-dark"),
};

/** Pierre's light and dark themes, the default highlight. */
export const PIERRE_THEMES = codeThemes("pierre");

// The themes a person can pick, registered for @pierre/highlights before any code view asks for
// them. @pierre/diffs would find them in its own catalog, which Graffiti's patch leaves out; this
// works either way. Each loads only once something draws in it.
for (const [name, load] of Object.entries(CODE_THEME_LOADERS)) {
  registerCustomTheme(name, load, "zed");
}

/** A theme pair as one string, to key what's loaded or drawn for it. */
export function codeThemesKey(themes: CodeThemePair): string {
  return `${themes.light} ${themes.dark}`;
}

/** Both of a pair's themes, loaded. */
export async function loadCodeThemes(
  themes: CodeThemePair,
): Promise<{ light: Theme; dark: Theme }> {
  const [light, dark] = await Promise.all([
    CODE_THEME_LOADERS[themes.light](),
    CODE_THEME_LOADERS[themes.dark](),
  ]);
  return { light: light.default, dark: dark.default };
}
