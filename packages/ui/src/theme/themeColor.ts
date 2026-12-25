import {
  ASKS_COLOR,
  readableTextIn,
  tintTextIn,
  TOOL_COLORS,
} from "@graffiti/shared/theme/color.ts";
import { DEFAULT_THEME, mergeMantineTheme } from "@mantine/core";

import { theme as appTheme } from "./theme.ts";

/*
 * Colors the theme writes in CSS, resolved to `#rrggbb` for one scheme, for code that needs the
 * numbers: the design tokens, and the checks that hold text to a contrast ratio.
 */

/** The whole Mantine theme the app draws with: Mantine's defaults under `theme.ts`'s. */
export const resolvedTheme = mergeMantineTheme(DEFAULT_THEME, appTheme);

/** The CSS color keywords the theme mixes with. */
const COLOR_KEYWORDS = new Map([
  ["black", "#000000"],
  ["white", "#ffffff"],
]);

/** A palette color's shade, `#rrggbb`. */
export function themeShade(name: string, index: number): string {
  const value = resolvedTheme.colors[name]?.[index];
  if (!value) {
    throw new Error(`The theme has no color named ${name}.`);
  }
  return value;
}

/** The arguments of a CSS function, split at its top-level commas. */
function cssArguments(value: string, name: string): Array<string> | null {
  if (!value.startsWith(`${name}(`) || !value.endsWith(")")) {
    return null;
  }
  const parts: Array<string> = [];
  let depth = 0;
  let start = name.length + 1;
  for (let at = start; at < value.length - 1; at++) {
    const char = value[at];
    depth += char === "(" ? 1 : char === ")" ? -1 : 0;
    if (char === "," && depth === 0) {
      parts.push(value.slice(start, at).trim());
      start = at + 1;
    }
  }
  parts.push(value.slice(start, -1).trim());
  return parts;
}

/** One channel of a `#rrggbb` color, 0–255; `at` is 1, 3, or 5. */
function channel(hex: string, at: number): number {
  return Number.parseInt(hex.slice(at, at + 2), 16);
}

/** `#rrggbb` mixed toward `#rrggbb`, `amount` of the way, in sRGB. */
function mix(from: string, to: string, amount: number): string {
  const parts = [1, 3, 5].map((at) =>
    Math.round(channel(from, at) + (channel(to, at) - channel(from, at)) * amount)
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${parts.join("")}`;
}

function isPaletteText(name: string): boolean {
  return name === ASKS_COLOR || TOOL_COLORS.some((color) => color === name);
}

/**
 * A color the theme writes in CSS, resolved for one scheme: `light-dark()`, a palette shade's
 * `var()`, a palette color's `-text` (as the theme sets it, `readableText`) and `-mark`
 * (`tintText`), `color-mix()` in sRGB,
 * and `#rrggbb`. Throws on anything else, like a color the page sets.
 */
export function resolveThemeColor(value: string, scheme: "light" | "dark"): string {
  const trimmed = value.trim();
  if (/^#[\da-f]{6}$/i.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const pick = cssArguments(trimmed, "light-dark");
  if (pick) {
    return resolveThemeColor((scheme === "light" ? pick[0] : pick[1]) ?? "", scheme);
  }
  const text = /^var\(--mantine-color-([a-z]+)-text\)$/.exec(trimmed)?.[1];
  if (text && isPaletteText(text)) {
    return resolveThemeColor(readableTextIn(text, scheme), scheme);
  }
  const mark = /^var\(--graffiti-color-([a-z]+)-mark\)$/.exec(trimmed)?.[1];
  if (mark && isPaletteText(mark)) {
    return resolveThemeColor(tintTextIn(mark, scheme), scheme);
  }
  const ink = INKS.find(({ css }) => css === trimmed);
  if (ink) {
    return ink.hex;
  }
  const variable = /^var\(--mantine-color-([a-z]+)-(\d)\)$/.exec(trimmed);
  if (variable?.[1] && variable[2]) {
    return themeShade(variable[1], Number(variable[2]));
  }
  const [space, first, second] = cssArguments(trimmed, "color-mix") ?? [];
  const weighted = /^(.+) ([\d.]+)%$/.exec(first ?? "");
  if (space === "in srgb" && weighted?.[1] && weighted[2] && second) {
    const other = COLOR_KEYWORDS.get(second) ?? resolveThemeColor(second, scheme);
    return mix(resolveThemeColor(weighted[1], scheme), other, 1 - Number(weighted[2]) / 100);
  }
  throw new Error(`Can’t resolve the color “${value}”.`);
}

/** WCAG relative luminance of a `#rrggbb` color. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const value = channel(hex, at) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The WCAG contrast ratio of two `#rrggbb` colors, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** A `#rgb` or `#rrggbb` color as `#rrggbb`. */
function longHex(hex: string): string {
  return hex.length === 4 ? hex.replaceAll(/[\da-f]/gi, (digit) => digit + digit) : hex;
}

/** The theme's white and black, as CSS and as `#rrggbb`. */
const INKS = [
  { css: "var(--mantine-color-white)", hex: longHex(resolvedTheme.white) },
  { css: "var(--mantine-color-black)", hex: longHex(resolvedTheme.black) },
];

/** The theme's white or black, whichever contrasts more with `fill` in `scheme`. */
function inkOnIn(fill: string, scheme: "light" | "dark"): string {
  const background = resolveThemeColor(fill, scheme);
  const [best] = INKS.toSorted(
    (a, b) => contrastRatio(b.hex, background) - contrastRatio(a.hex, background),
  );
  return best?.css ?? "var(--mantine-color-white)";
}

/**
 * The ink for a numeral or glyph drawn on a palette fill: the theme's white or black, whichever
 * contrasts more with `fill` in each scheme, as a `light-dark()`.
 */
export function inkOn(fill: string): string {
  return `light-dark(${inkOnIn(fill, "light")}, ${inkOnIn(fill, "dark")})`;
}
