import { avatarInitials } from "@graffiti/shared/initials.ts";
import { ACCENT_SEEDS, isPaletteColor } from "@graffiti/shared/theme/color.ts";
import type { AccentColor, ToolColor } from "@graffiti/shared/theme/color.ts";
import { hexToOklch, oklchToHex } from "@graffiti/shared/theme/oklch.ts";
import { orange, plum } from "@graffiti/shared/theme/palette.ts";
import { DEFAULT_THEME } from "@mantine/core";

/*
 * Accent fills as values, for drawing where CSS variables can't reach (a favicon's SVG data URL).
 * Apart from `./color.ts` because they read Mantine's palette, which only the browser side loads.
 */

/** A palette color's shade 6 as the theme draws it: Mantine's, or Graffiti's plum and orange. */
function paletteSix(name: ToolColor | "gray"): string {
  return (name === "plum" ? plum : name === "orange" ? orange : DEFAULT_THEME.colors[name])[6];
}

/**
 * `--graffiti-accent-fill`'s lightness clamp and chroma cap in each scheme, as in `theme.css`
 * (`identityAccents.test.ts` checks they match).
 */
const ACCENT_FILL = {
  light: { min: 0.44, max: 0.54, c: 0.2 },
  dark: { min: 0.5, max: 0.54, c: 0.17 },
} as const;

/**
 * An accent's fill in one scheme as `#rrggbb`, the color `--graffiti-accent-fill` resolves to: for
 * drawing where CSS variables can't reach, like a favicon's SVG data URL. It carries white text at
 * 4.5:1 or more.
 */
export function accentFill(accent: AccentColor, scheme: "light" | "dark"): string {
  const seed = isPaletteColor(accent) ? hexToOklch(paletteSix(accent)) : ACCENT_SEEDS[accent];
  const fill = ACCENT_FILL[scheme];
  return oklchToHex({
    l: Math.min(Math.max(seed.l, fill.min), fill.max),
    c: Math.min(seed.c, fill.c),
    h: seed.h,
  });
}

/**
 * A browser tab's icon for something with a name and an accent but no picture: a squircle tile of
 * its initials (`avatarInitials`) in white on the accent's fill, the dark scheme's fill when the
 * system is dark, as a data URL. A tab's icon can't read the page's CSS, so the fills are values.
 */
export function initialsFavicon(name: string, accent: AccentColor): string {
  const initials = avatarInitials(name).replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">',
    `<style>rect{fill:${accentFill(accent, "light")}}`,
    `@media (prefers-color-scheme:dark){rect{fill:${accentFill(accent, "dark")}}}</style>`,
    '<rect width="32" height="32" rx="9"/>',
    '<text x="16" y="21.5" text-anchor="middle" font-family="system-ui, sans-serif"',
    ` font-size="15" font-weight="700" fill="#fff">${initials}</text>`,
    "</svg>",
  ].join("");
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
