import type { CSSProperties } from "react";

import type { Oklch } from "./oklch.ts";

/** Colors a tool, mark or tile can take: Mantine's palette, plus the theme's plum. */
export const TOOL_COLORS = [
  "plum",
  "blue",
  "cyan",
  "teal",
  "green",
  "lime",
  "yellow",
  "orange",
  "red",
  "pink",
  "grape",
  "violet",
  "indigo",
] as const;

/**
 * Graffiti's own color, for the brand and whatever has no color of its own. It is kept out of
 * `TOOL_COLORS`, so no tool can be mistaken for the app.
 */
export const BRAND_COLOR = "spruce";

export type BrandColor = typeof BRAND_COLOR;

/** One of `TOOL_COLORS`. */
export type ToolColor = (typeof TOOL_COLORS)[number];

/**
 * The status color for something going well (passing, up, online, done): teal's shades under a
 * name of its own, which color-blind safe status colors (`data-graffiti-status="safe"`) redraw in
 * blue, so it never has to be told from red. Warnings stay yellow and failures red. Draw a good
 * state in it, never in teal or green, so the setting reaches it: `color="positive"`,
 * `var(--mantine-color-positive-6)`, `tintText("positive")`.
 */
export const POSITIVE_COLOR = "positive";

export type PositiveColor = typeof POSITIVE_COLOR;

/**
 * The color of what needs the viewer, and of nothing else: something waits until they answer, decide,
 * review, or do it. It's yellow's shades under a name of its own, on the page's own surface and never a
 * tint. A warning is orange, and what waits on someone else is gray.
 */
export const ASKS_COLOR = "asks";

export type AsksColor = typeof ASKS_COLOR;

/**
 * @deprecated An agent's name and mark take the color of its look (`AgentLook`), and an unknown
 * model's are plain text and a gray robot, so nothing in Graffiti reads this. Kept for apps that
 * still do until they switch.
 */
export const AGENT_COLOR = "violet" satisfies ToolColor;

/** Whether `color` names a palette color (or gray) rather than giving a CSS color of its own. */
export function isPaletteColor(color: string): color is ToolColor | "gray" {
  return color === "gray" || isToolColor(color);
}

/** Whether `color` is one of `TOOL_COLORS`. */
export function isToolColor(color: string): color is ToolColor {
  return TOOL_COLORS.some((name) => name === color);
}

/**
 * The colors a chart's series take, and swatches that stand for them (an account's mark in a
 * list), when the series have no color of their own: the first series grape, the second orange,
 * and so on. The order passes the colorblind check for each pair of neighbors in light and dark,
 * and leaves out the state tones' yellow and red. It doesn't wrap: past the last, series are
 * gray, since a repeated color would make two series read as one. Things with a registry color
 * (a tool, a kind of change) keep it. Draw any of them through `seriesColor` or `seriesSwatch`:
 * `seriesColor(SERIES_COLORS[i] ?? "gray")`.
 */
export const SERIES_COLORS: ReadonlyArray<ToolColor> = [
  "grape",
  "orange",
  "blue",
  "teal",
  "violet",
  "cyan",
  "indigo",
];

/**
 * The Mantine color a series draws in ("grape.6"): shade 6, which passes the colorblind check
 * beside its neighbors in both schemes, except orange at 7, since the logo orange (6) is 2.6:1
 * on a white panel and too light on a dark one. Orange 7 sits apart from the warning tone, which
 * is yellow and whose words are amber (`readableText`).
 */
export function seriesColor(color: ToolColor | "gray"): string {
  return `${color}.${color === "orange" ? 7 : 6}`;
}

/**
 * What a chart fills a bar, an area, or a dot in this color with, as CSS, for marks drawn outside one:
 * a legend's or a row's swatch.
 */
export function seriesSwatch(color: ToolColor | "gray"): string {
  return `var(--graffiti-chart-${color}-solid)`;
}

/** A style setting `--tool-color` (for icons and text) and `--tool-tint` (for backgrounds). */
export type ToolColorStyle = CSSProperties & { "--tool-color": string; "--tool-tint": string };

/**
 * CSS variables for a color, drawn the way tools' own colors are: a readable shade for text and
 * icons in each scheme, and a faint tint behind them. Falls back to the brand's.
 */
export function toolColorVars(color: ToolColor | BrandColor | "gray" | undefined): ToolColorStyle {
  const name = color ?? BRAND_COLOR;
  return { "--tool-color": tintText(name), "--tool-tint": tint(name) };
}

/**
 * A palette color's mark: the shade for icons, marks, and lines, on the page or on its tint. In
 * light mode shade 7 with a quarter black, since shade 7 alone falls under 3:1 for the light hues
 * (yellow, lime, green, teal); in dark mode shade 4. Every palette color meets WCAG's 3:1 for
 * graphics on each base's panel, canvas, and its own tint, light and dark (`bases.test.ts`). Words
 * take `readableText`.
 */
export function tintText(name: string): string {
  return `light-dark(${tintTextIn(name, "light")}, ${tintTextIn(name, "dark")})`;
}

/** `tintText` for one scheme, for CSS that's already per scheme. */
export function tintTextIn(name: string, scheme: "light" | "dark"): string {
  if (scheme === "dark") {
    return `var(--mantine-color-${name}-4)`;
  }
  // The clearest amber that keeps 3:1 on every base: black mixed into yellow turns it ochre.
  return name === ASKS_COLOR
    ? "#b47500"
    : `color-mix(in srgb, var(--mantine-color-${name}-7) 75%, black)`;
}

/**
 * A palette color's words, readable at 12px on the page or on its tint: in light mode shade 9
 * with a little black, or amber (orange 8) for yellow, which falls under 4.5:1 at any shade; in
 * dark mode shade 4. Badges' words use it, and the theme makes it every palette color's
 * `--mantine-color-<name>-text`, so `c="yellow"` and CSS reading that variable meet 4.5:1 on every
 * base. Shades 6 and 7 are for marks, fills, and icons.
 */
export function readableText(name: string): string {
  return `light-dark(${readableTextIn(name, "light")}, ${readableTextIn(name, "dark")})`;
}

/** `readableText` for one scheme, for CSS that's already per scheme. */
export function readableTextIn(name: string, scheme: "light" | "dark"): string {
  if (scheme === "dark") {
    return `var(--mantine-color-${name}-4)`;
  }
  // No yellow reads as words on a light page, so beside its mark they're ordinary text.
  if (name === ASKS_COLOR) {
    return "var(--mantine-color-black)";
  }
  return name === "yellow"
    ? "var(--mantine-color-orange-8)"
    : `color-mix(in srgb, var(--mantine-color-${name}-9) 80%, black)`;
}

/** A faint wash of a palette color: its shade 6 at `percent`, over whatever is behind it. */
export function tint(name: string, percent = 16): string {
  return `color-mix(in srgb, var(--mantine-color-${name}-6) ${percent}%, transparent)`;
}

/**
 * The class that gives an element, and everything inside, an accent of its own: every control
 * without a `color` takes it. Pair it with `accentStyle(color)`. A page sets its accent with
 * `PageAccent` (`@graffiti/ui/PageAccent.tsx`) rather than this.
 */
export const ACCENT_CLASS = "graffiti-accent";

/**
 * The accents an app may give things it names (a project, a space), round the hue circle in order:
 * the palette's colors except plum, whose hue is grape's, and seven of their own where the palette
 * has gaps. Every one meets the accent washes' contrast minimums in light and dark
 * (`identityAccents.test.ts`), so contrast doesn't narrow the choice. The set includes the state
 * colors; an app whose list shows state in color leaves those out of its own picker. Neighbors'
 * washes look alike, and the icon in the accent's text color tells them apart.
 */
export const IDENTITY_ACCENTS = [
  "pink",
  "red",
  "coral",
  "orange",
  "amber",
  "yellow",
  "citron",
  "lime",
  "green",
  "teal",
  "aqua",
  "cyan",
  "sky",
  "blue",
  "indigo",
  "violet",
  "purple",
  "grape",
  "magenta",
] as const;

/** One of `IDENTITY_ACCENTS`. */
export type IdentityAccent = (typeof IDENTITY_ACCENTS)[number];

/** Seeds for the identity accents the palette has no color for. */
export const ACCENT_SEEDS: Record<Exclude<IdentityAccent, ToolColor>, Oklch> = {
  coral: { l: 0.66, c: 0.19, h: 40 },
  amber: { l: 0.77, c: 0.16, h: 66 },
  citron: { l: 0.8, c: 0.166, h: 105 },
  aqua: { l: 0.7, c: 0.119, h: 188 },
  sky: { l: 0.68, c: 0.133, h: 230 },
  purple: { l: 0.62, c: 0.19, h: 304 },
  magenta: { l: 0.63, c: 0.2, h: 340 },
};

/**
 * An accent by name: a palette color (`ToolColor`) or an identity accent. Props drawn through
 * `accentStyle`, like a sidebar entry's `color`, take it. Props drawn through the palette's
 * shades (`toolColorVars`, `tint`, `Mark`) stay `ToolColor`, since the identity accents the
 * palette lacks (coral, amber, citron, aqua, sky, purple, magenta) have no shades there.
 */
export type AccentColor = ToolColor | IdentityAccent | "gray";

/** An accent wash's chroma cap, for one wash in one scheme. */
type AccentWashChroma = {
  groupLight?: number;
  groupDark?: number;
  activeLight?: number;
  activeDark?: number;
};

/**
 * The washes' chroma for accents whose hue sRGB can't show at the theme's cap (0.036 for the group,
 * 0.06 for the active row) at the wash's lightness: the most that fits, so the browser draws the
 * color meant instead of clipping it and shifting its hue. Plum is drawn like grape.
 */
const ACCENT_WASH_CHROMA: Partial<Record<IdentityAccent | "plum", AccentWashChroma>> = {
  pink: { groupLight: 0.023, activeLight: 0.051 },
  red: { groupLight: 0.021, activeLight: 0.048 },
  coral: { groupLight: 0.022, activeLight: 0.05 },
  orange: { groupLight: 0.025, activeLight: 0.055 },
  amber: { groupLight: 0.03 },
  aqua: { activeDark: 0.054 },
  cyan: { activeDark: 0.054 },
  sky: { groupLight: 0.026, activeLight: 0.056 },
  blue: { groupLight: 0.021, activeLight: 0.046 },
  indigo: { groupLight: 0.02, activeLight: 0.044 },
  violet: { groupLight: 0.022, activeLight: 0.047 },
  purple: { groupLight: 0.025, activeLight: 0.055 },
  grape: { groupLight: 0.033 },
  plum: { groupLight: 0.034 },
  magenta: { groupLight: 0.029 },
};

/** Whether `color` is one of `IDENTITY_ACCENTS`. */
export function isIdentityAccent(color: string): color is IdentityAccent {
  return IDENTITY_ACCENTS.some((name) => name === color);
}

/** What `accentStyle` sets: the seed, and each wash's chroma cap. */
export type AccentStyle = CSSProperties & {
  "--graffiti-accent-seed": string;
  "--graffiti-accent-wash-group-chroma-light": number | "initial";
  "--graffiti-accent-wash-group-chroma-dark": number | "initial";
  "--graffiti-accent-wash-active-chroma-light": number | "initial";
  "--graffiti-accent-wash-active-chroma-dark": number | "initial";
};

/**
 * The style that gives a `.graffiti-accent` element its accent: `--graffiti-accent-seed`, which its
 * shades and washes derive from, and each wash's chroma. `color` is an identity accent or palette
 * color by name, or any CSS color (a person's `#rrggbb`), which takes the theme's caps. The caps
 * are always set, `initial` meaning the theme's, so an accent inside another never inherits them.
 */
export function accentStyle(color: string): AccentStyle {
  const own = isIdentityAccent(color) && !isToolColor(color) ? ACCENT_SEEDS[color] : undefined;
  const seed =
    own === undefined
      ? isPaletteColor(color) || color === BRAND_COLOR
        ? `var(--mantine-color-${color}-6)`
        : color
      : `oklch(${own.l} ${own.c} ${own.h})`;
  const chroma =
    isIdentityAccent(color) || color === "plum" ? (ACCENT_WASH_CHROMA[color] ?? {}) : {};
  return {
    "--graffiti-accent-seed": seed,
    "--graffiti-accent-wash-group-chroma-light": chroma.groupLight ?? "initial",
    "--graffiti-accent-wash-group-chroma-dark": chroma.groupDark ?? "initial",
    "--graffiti-accent-wash-active-chroma-light": chroma.activeLight ?? "initial",
    "--graffiti-accent-wash-active-chroma-dark": chroma.activeDark ?? "initial",
  };
}

/** @deprecated Use `ACCENT_CLASS`. */
export const PROFILE_COLOR_CLASS = ACCENT_CLASS;

/** @deprecated Use `accentStyle`. */
export const profileColorStyle = accentStyle;
