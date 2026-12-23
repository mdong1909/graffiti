import type { MantineColorsTuple } from "@mantine/core";

// The palette colors Graffiti draws differently from Mantine's, apart from the theme so
// `accentFill` (`color.ts`) can read their shades without importing the theme.

/**
 * Graffiti's own green: the logo, and the accent every control takes unless its page sets one
 * (`accent` in `theme.ts`). 6 is the brand color and carries white text at 5.7:1 in both schemes. It
 * is darker than the palette's teal, green and lime, so it reads as the brand rather than as the
 * teal of something going well.
 */
export const spruce: MantineColorsTuple = [
  "#ebf9f0",
  "#d1f1dc",
  "#ade4c0",
  "#8dd4a7",
  "#73c694",
  "#419a68",
  "#127646",
  "#096339",
  "#04502d",
  "#033b20",
];

/** Void's plum: a tool's color, a chart's, and the badge for you and yours. 4 and 6 are text-safe. */
export const plum: MantineColorsTuple = [
  "#fdeeff",
  "#f7ccfd",
  "#f0a9fa",
  "#e784f5",
  "#dd59f0",
  "#c238d9",
  "#a800c2",
  "#87009d",
  "#680079",
  "#4a0057",
];

/**
 * Cloudflare orange, as a secondary accent only: it reads as "warning" when used
 * for actions. 6 is the logo orange, 4 its lighter partner.
 */
export const orange: MantineColorsTuple = [
  "#fff5ea",
  "#ffe8cf",
  "#fed7a8",
  "#fdc375",
  "#fbad41",
  "#f9982f",
  "#f6821f",
  "#d4680f",
  "#a8500b",
  "#7a3a08",
];
