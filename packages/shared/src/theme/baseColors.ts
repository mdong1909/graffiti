import type { ThemeBaseNeutrals } from "./bases.ts";
import { contrastRatio, hexToOklch, oklchToHexInGamut } from "./oklch.ts";
import type { Oklch } from "./oklch.ts";

// The colors a base is drawn in beyond its neutrals: the ladder generated bases share, its accent,
// higher contrast, and Match base's code colors. `bases.ts` writes them into CSS.

type Scheme = "light" | "dark";
type Token = keyof ThemeBaseNeutrals;

const TOKENS: ReadonlyArray<Token> = [
  "page",
  "panel",
  "side",
  "raised",
  "sunken",
  "line",
  "lineStrong",
  "text",
  "muted",
  "faint",
];

function oklch(l: number, c: number, h: number): string {
  return oklchToHexInGamut({ l, c, h });
}

/**
 * Each token's OKLCH lightness and chroma. The company's base and Custom put their color's hue on
 * it, so they pass the same contrast checks as the bases set by hand.
 */
const LADDER: Record<Scheme, Record<Token, readonly [number, number]>> = {
  light: {
    page: [0.965, 0.008],
    panel: [0.988, 0.005],
    side: [0.937, 0.011],
    raised: [1, 0],
    sunken: [0.917, 0.014],
    line: [0.889, 0.017],
    lineStrong: [0.809, 0.023],
    text: [0.222, 0.015],
    muted: [0.477, 0.024],
    faint: [0.633, 0.025],
  },
  dark: {
    page: [0.204, 0.008],
    panel: [0.224, 0.01],
    side: [0.187, 0.008],
    raised: [0.257, 0.013],
    sunken: [0.175, 0.008],
    line: [0.29, 0.015],
    lineStrong: [0.368, 0.021],
    text: [0.935, 0.013],
    muted: [0.735, 0.024],
    faint: [0.561, 0.023],
  },
};

/** The ladder in one hue, its chroma scaled: 0 for gray, 1 as the tinted bases, more for Strong. */
export function ladder(scheme: Scheme, hue: number, scale = 1): ThemeBaseNeutrals {
  const at = (token: Token) => {
    const [l, c] = LADDER[scheme][token];
    return oklch(l, c * scale, hue);
  };
  return {
    page: at("page"),
    panel: at("panel"),
    side: at("side"),
    raised: at("raised"),
    sunken: at("sunken"),
    line: at("line"),
    lineStrong: at("lineStrong"),
    text: at("text"),
    muted: at("muted"),
    faint: at("faint"),
  };
}

/**
 * Higher contrast: muted and faint words and lines move toward the text, in every base. Nothing
 * else changes, so a base still looks like itself.
 */
const HIGHER: Record<Scheme, Partial<Record<Token, number>>> = {
  light: { muted: 0.4, faint: 0.52, line: 0.8, lineStrong: 0.66 },
  dark: { muted: 0.82, faint: 0.68, line: 0.42, lineStrong: 0.54 },
};

/** A scheme's neutrals at higher contrast: each raised token at its new lightness, same hue. */
export function higherContrast(neutrals: ThemeBaseNeutrals, scheme: Scheme): ThemeBaseNeutrals {
  const next = { ...neutrals };
  for (const token of TOKENS) {
    const l = HIGHER[scheme][token];
    if (l !== undefined) {
      const seed = hexToOklch(next[token]);
      next[token] = oklch(l, seed.c, seed.h);
    }
  }
  return next;
}

/** What an accent draws: a button's fill and its label, words and links, and a soft wash. */
export type AccentColors = {
  fill: string;
  onFill: string;
  text: string;
  soft: string;
  /** Whether the fill's lightness had to move from the color's own. */
  adjusted: boolean;
};

/** How far a button's lightness keeps from the page's, so it stands apart from it. */
const FILL_GAP = 0.2;

function labelOn(fill: string, h: number): { color: string; ratio: number } {
  const dark = oklch(0.18, 0.012, h);
  const onDark = contrastRatio(fill, dark);
  const onWhite = contrastRatio(fill, "#ffffff");
  return onDark > onWhite ? { color: dark, ratio: onDark } : { color: "#ffffff", ratio: onWhite };
}

/**
 * An accent's colors in one scheme. Links and washes sit at a fixed lightness, so they read on
 * panels. Buttons keep the color's own lightness when it stands apart from the page and its label
 * reaches 4.5:1; otherwise the lightness moves until both hold (`adjusted`).
 */
export function accentColors(seed: Oklch, scheme: Scheme): AccentColors {
  const { c, h } = seed;
  const page = LADDER[scheme].page[0];
  let l =
    scheme === "light" ? Math.min(seed.l, page - FILL_GAP) : Math.max(seed.l, page + FILL_GAP);
  let label = labelOn(oklch(l, c, h), h);
  while (label.ratio < 4.5 && l > 0.3 && l < 0.95) {
    l += label.color === "#ffffff" ? -0.01 : 0.01;
    label = labelOn(oklch(l, c, h), h);
  }
  return {
    fill: oklch(l, c, h),
    onFill: label.color,
    text: scheme === "light" ? oklch(0.47, Math.min(c, 0.2), h) : oklch(0.8, Math.min(c, 0.14), h),
    soft: scheme === "light" ? oklch(0.95, 0.03, h) : oklch(0.3, 0.05, h),
    adjusted: Math.abs(l - seed.l) > 0.02,
  };
}

/** An accent's ten shades: a lightness ramp at its hue, which light and outline variants read. */
export function accentShades(seed: Oklch): Array<string> {
  const ramp: ReadonlyArray<readonly [number, number]> = [
    [0.97, 0.03],
    [0.93, 0.06],
    [0.87, 0.1],
    [0.8, 0.13],
    [0.78, 0.14],
    [0.64, 0.18],
    [0.54, 0.2],
    [0.47, 0.19],
    [0.4, 0.16],
    [0.32, 0.13],
  ];
  return ramp.map(([l, c]) => oklch(l, Math.min(seed.c, c), seed.h));
}

/** The code colors Match base draws: words, comments, and five kinds of token. */
export type BaseCodeColors = {
  fg: string;
  comment: string;
  keyword: string;
  fn: string;
  string: string;
  number: string;
};

/**
 * Match base: token colors turned around the color wheel from the base's hue, at one lightness and
 * chroma per scheme so each reads on code's background. Types share the function color.
 */
export function baseCodeColors(
  neutrals: ThemeBaseNeutrals,
  hue: number,
  scheme: Scheme,
): BaseCodeColors {
  const [l, c] = scheme === "light" ? [0.46, 0.15] : [0.79, 0.12];
  const at = (turn: number) => oklch(l, c, (hue + turn) % 360);
  return {
    fg: neutrals.text,
    comment: neutrals.muted,
    keyword: at(0),
    fn: at(70),
    string: at(150),
    number: at(210),
  };
}

/** How much a custom color tints the surfaces, as a multiple of the ladder's chroma. */
export const SURFACE_CHROMA = { none: 0, subtle: 1, strong: 2.4 } as const;

/**
 * How much the company's color tints its base's surfaces: barely, so its brand color is the one
 * bright thing on the page.
 */
export const COMPANY_SURFACE_CHROMA = 0.25;
