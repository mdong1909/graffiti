import type { MantineColorsTuple } from "@mantine/core";

// The palette colors Graffiti draws differently from Mantine's, apart from the theme so
// `accentFill` (`color.ts`) can read their shades without importing the theme.

/**
 * Void's plum, matching the dot in the Graffiti logo: the brand's mark (the logo, the tour and
 * hints, customizing, tools whose color it is), never a control's. Controls take the page's
 * accent instead (`accent` in `theme.ts`). 4 and 6 are Void's text-safe dark and light brand colors.
 */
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
