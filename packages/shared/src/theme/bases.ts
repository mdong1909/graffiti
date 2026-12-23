import type { MantineColorsTuple } from "@mantine/core";

import {
  accentColors,
  accentShades,
  baseCodeColors,
  COMPANY_SURFACE_CHROMA,
  higherContrast,
  ladder,
  SURFACE_CHROMA,
} from "./baseColors.ts";
import { hexToOklch, oklchToHexInGamut } from "./oklch.ts";
import type { Oklch } from "./oklch.ts";

/**
 * One scheme of a base: the neutrals every surface, line, and word is drawn from.
 *
 * `page` is the canvas behind panels, `panel` a card's or section's surface, `side` the sidebar,
 * `raised` a field or control, `sunken` a recessed well, `line` a hairline and `lineStrong` a
 * control's border, and `text`, `muted`, and `faint` the three weights of words.
 */
export interface ThemeBaseNeutrals {
  page: string;
  panel: string;
  side: string;
  raised: string;
  sunken: string;
  line: string;
  lineStrong: string;
  text: string;
  muted: string;
  faint: string;
}

/**
 * What a person can pick for every Void app to be drawn in: neutrals for both schemes and an
 * accent. Built bases are `THEME_BASES`; the company's and a person's own are generated
 * (`companyBase`, `customBase`).
 */
export interface ThemeBase {
  id: ThemeBaseId | "company" | "custom";
  name: string;
  /** A few words on its look: "Cool blue-gray, blue accent". */
  summary: string;
  light: ThemeBaseNeutrals;
  dark: ThemeBaseNeutrals;
  /** The accent buttons, links, and selection take, or null for ink (Void's). */
  accent: Oklch | null;
  /** The hue Match base highlighting turns from: the accent's, or the neutrals' tint's. */
  hue: number;
}

export type ThemeBaseId = "void" | "hearth" | "slate" | "olive" | "graphite" | "midnight";

/** An OKLCH color, written `#rrggbb`. */
function oklch(l: number, c: number, h: number): string {
  return oklchToHexInGamut({ l, c, h });
}

/**
 * Light-scheme neutrals, with VoidZero's faint violet cast: 0 alt surface, 3 hairline
 * (`--mantine-color-default-border`), 4 control border (`--graffiti-color-control-border`),
 * 5 placeholder, 6 muted text, 8 "nickel", 9 ink ("primary"). Void's, which other bases restate.
 */
export const VOID_GRAY: MantineColorsTuple = [
  "#f6f6f7",
  "#f0eff1",
  "#eae9ec",
  "#e5e4e7",
  "#c2c2c4",
  "#929295",
  "#67676c",
  "#4a4750",
  "#3b3440",
  "#16171d",
];

/**
 * Dark-scheme neutrals. Surfaces step up from the page: 7 page ("primary"), 6 controls, 5 hover.
 * Panels are #1b1a22 and hairlines #2e2a35, between the steps (see `cssVariablesResolver`). 4 is
 * the control border ("nickel"), 2 muted text, 8 and 9 are the recessed "slate" and "midnight".
 */
export const VOID_DARK: MantineColorsTuple = [
  "#e5e4e7",
  "#bdb9c4",
  "#98989f",
  "#6a6a71",
  "#3b3440",
  "#2a2631",
  "#1e1d25",
  "#16171d",
  "#14121a",
  "#0c0912",
];

/**
 * Void's ink: the near-black (white in dark) its buttons are filled with, so the brand purple is
 * left for selection and focus, as Mantine's ten shades in each scheme. 6 fills a button, 7 is a
 * step off it, 9 and 0 are a subtle button's words in light and dark, 4 a tinted button's words in
 * dark, and 1 and 2 light washes. The theme's `ink` and `accent` colors read it; other bases have
 * their own (`baseInk`).
 */
export const VOID_INK = {
  light: [
    "#f6f6f7",
    "#eae9ec",
    "#d5d3d8",
    "#c2c2c4",
    "#929295",
    "#4a4750",
    "#16171d",
    "#2a2631",
    "#16171d",
    "#0c0912",
  ],
  dark: [
    "#ffffff",
    "#f6f6f7",
    "#e5e4e7",
    "#d5d3d8",
    "#c2c2c4",
    "#bdb9c4",
    "#f6f6f7",
    "#d5d3d8",
    "#98989f",
    "#6a6a71",
  ],
} as const satisfies Record<"light" | "dark", MantineColorsTuple>;

/** The canvas and panels Void draws on, which `cssVariablesResolver` sets per scheme. */
export const VOID_SURFACES = {
  light: { canvas: "#f3f2f5", panel: "#ffffff" },
  dark: { canvas: "#0f0e14", panel: "#1b1a22", line: "#2e2a35" },
} as const;

/**
 * Void: today's neutrals and every app's default. Its theme is `theme.ts` as it stands, so
 * picking it sets nothing; these are its colors as a base, for its swatch and the contrast tests.
 */
export const VOID_BASE: ThemeBase = {
  id: "void",
  name: "Void",
  summary: "Violet-gray, ink accent",
  accent: null,
  // Void's violet, which Match base highlighting turns from while its accent is ink.
  hue: 290,
  light: {
    page: VOID_SURFACES.light.canvas,
    panel: VOID_SURFACES.light.panel,
    side: VOID_SURFACES.light.panel,
    raised: VOID_SURFACES.light.panel,
    sunken: VOID_GRAY[1],
    line: VOID_GRAY[3],
    lineStrong: VOID_GRAY[4],
    text: VOID_GRAY[9],
    muted: VOID_GRAY[6],
    faint: VOID_GRAY[5],
  },
  dark: {
    page: VOID_SURFACES.dark.canvas,
    panel: VOID_SURFACES.dark.panel,
    side: VOID_SURFACES.dark.panel,
    raised: VOID_DARK[6],
    sunken: VOID_DARK[8],
    line: VOID_SURFACES.dark.line,
    lineStrong: VOID_DARK[4],
    text: VOID_DARK[0],
    muted: VOID_DARK[2],
    faint: VOID_DARK[3],
  },
};

/**
 * The other bases. Slate, Olive, and Graphite keep their neutrals from Bastion's earlier client and
 * gain an accent each. Hearth's are set by hand in OKLCH, so each surface has a warmth of its own:
 * cream panels and raised surfaces, a tan page, and light-brown sidebars and wells in light; dark
 * coffee in dark (its light page sits a hair lighter than the sketch's, 0.958 rather than 0.955, so
 * yellow marks on a yellow tint keep 3:1). Its accent is brown, a dark, low-chroma orange, so it reads as brown beside the
 * company's bright orange.
 */
const OTHER_BASES: ReadonlyArray<ThemeBase> = [
  {
    id: "hearth",
    name: "Hearth",
    summary: "Cream, tan, and coffee, brown accent",
    accent: { l: 0.45, c: 0.075, h: 58 },
    hue: 58,
    light: {
      page: oklch(0.958, 0.022, 78),
      panel: oklch(0.988, 0.012, 85),
      side: oklch(0.925, 0.032, 70),
      raised: oklch(0.997, 0.006, 85),
      sunken: oklch(0.905, 0.036, 68),
      line: oklch(0.875, 0.036, 68),
      lineStrong: oklch(0.775, 0.045, 62),
      text: oklch(0.24, 0.03, 50),
      muted: oklch(0.465, 0.045, 55),
      faint: oklch(0.6, 0.045, 60),
    },
    dark: {
      page: oklch(0.205, 0.022, 55),
      panel: oklch(0.235, 0.026, 58),
      side: oklch(0.185, 0.022, 52),
      raised: oklch(0.27, 0.03, 58),
      sunken: oklch(0.17, 0.02, 52),
      line: oklch(0.305, 0.03, 58),
      lineStrong: oklch(0.39, 0.035, 60),
      text: oklch(0.935, 0.022, 78),
      muted: oklch(0.75, 0.04, 70),
      faint: oklch(0.58, 0.04, 65),
    },
  },
  {
    id: "slate",
    name: "Slate",
    summary: "Cool blue-gray, blue accent",
    accent: { l: 0.5, c: 0.2, h: 250 },
    hue: 250,
    light: {
      page: "#f3f5f7",
      panel: "#fbfcfd",
      side: "#e9edf1",
      raised: "#ffffff",
      sunken: "#e2e7ec",
      line: "#d9dfe6",
      lineStrong: "#bcc5cf",
      text: "#161b22",
      muted: "#56606c",
      faint: "#87919c",
    },
    dark: {
      page: "#14171b",
      panel: "#181c21",
      side: "#111417",
      raised: "#1f242a",
      sunken: "#0e1013",
      line: "#262c33",
      lineStrong: "#38414b",
      text: "#e6eaef",
      muted: "#a2abb6",
      faint: "#6e7782",
    },
  },
  {
    id: "olive",
    name: "Olive",
    summary: "Green-gray, green accent",
    accent: { l: 0.5, c: 0.2, h: 135 },
    hue: 135,
    light: {
      page: "#f3f4ee",
      panel: "#fbfbf7",
      side: "#e9ebe2",
      raised: "#ffffff",
      sunken: "#e2e4d9",
      line: "#d9dccf",
      lineStrong: "#bfc3b2",
      text: "#1a1d15",
      muted: "#5a5f4f",
      faint: "#898e7c",
    },
    dark: {
      page: "#161814",
      panel: "#1a1c17",
      side: "#121410",
      raised: "#22251e",
      sunken: "#0f110d",
      line: "#2a2e25",
      lineStrong: "#3d4235",
      text: "#e8eadf",
      muted: "#a9ad9b",
      faint: "#747968",
    },
  },
  {
    id: "graphite",
    name: "Graphite",
    summary: "Neutral gray, teal accent",
    accent: { l: 0.5, c: 0.2, h: 195 },
    hue: 195,
    light: {
      page: "#f4f4f4",
      panel: "#fbfbfb",
      side: "#eaeaea",
      raised: "#ffffff",
      sunken: "#e3e3e3",
      line: "#dadada",
      lineStrong: "#c0c0c0",
      text: "#1a1a1a",
      muted: "#5c5c5c",
      faint: "#8a8a8a",
    },
    dark: {
      page: "#161616",
      panel: "#1b1b1b",
      side: "#121212",
      raised: "#232323",
      sunken: "#0f0f0f",
      line: "#2b2b2b",
      lineStrong: "#3e3e3e",
      text: "#ececec",
      muted: "#a8a8a8",
      faint: "#737373",
    },
  },
  {
    // Black and white with the sharpest contrast, and a true black page in dark mode, for people
    // who want more contrast by default or a black screen. Its lines are stronger than the other
    // bases' on purpose.
    id: "midnight",
    name: "Midnight",
    summary: "Black and white, pink accent",
    accent: { l: 0.58, c: 0.24, h: 350 },
    hue: 350,
    light: {
      page: "#f2f2f2",
      panel: "#ffffff",
      side: "#ffffff",
      raised: "#ffffff",
      sunken: "#ebebeb",
      line: "#d4d4d4",
      lineStrong: "#8f8f8f",
      text: "#000000",
      muted: "#3d3d3d",
      faint: "#5e5e5e",
    },
    dark: {
      page: "#000000",
      panel: "#121212",
      side: "#000000",
      raised: "#1c1c1c",
      sunken: "#000000",
      line: "#333333",
      lineStrong: "#6b6b6b",
      text: "#ffffff",
      muted: "#d4d4d4",
      faint: "#a3a3a3",
    },
  },
];

/** Every base, Void first: the order a picker lists them in. */
export const THEME_BASES: ReadonlyArray<ThemeBase> = [VOID_BASE, ...OTHER_BASES];

export const DEFAULT_THEME_BASE_ID: ThemeBaseId = "void";

export function isThemeBaseId(value: unknown): value is ThemeBaseId {
  return THEME_BASES.some((base) => base.id === value);
}

/** The base with this id, or Void for one that isn't known. */
export function themeBase(id: string | null | undefined): ThemeBase {
  return THEME_BASES.find((base) => base.id === id) ?? VOID_BASE;
}

/**
 * The company's own base: near-neutral surfaces tinted barely toward its brand color, and that
 * color, as bright as contrast allows, as the accent.
 */
export function companyBase(company: { name: string; color: string }): ThemeBase {
  const seed = hexToOklch(company.color);
  return {
    id: "company",
    name: company.name,
    summary: `Neutral gray, ${company.name}’s brand color`,
    light: ladder("light", seed.h, COMPANY_SURFACE_CHROMA),
    dark: ladder("dark", seed.h, COMPANY_SURFACE_CHROMA),
    accent: seed,
    hue: seed.h,
  };
}

/**
 * A person's own base: their color becomes the accent and tints the surfaces by `surfaces`, on the
 * same lightness ladder as the built bases, so contrast holds whatever they pick.
 */
export function customBase(custom: {
  color: string;
  surfaces: keyof typeof SURFACE_CHROMA;
}): ThemeBase {
  const seed = hexToOklch(custom.color);
  return {
    id: "custom",
    name: "Custom",
    summary: "Your color",
    light: ladder("light", seed.h, SURFACE_CHROMA[custom.surfaces]),
    dark: ladder("dark", seed.h, SURFACE_CHROMA[custom.surfaces]),
    accent: seed,
    hue: seed.h,
  };
}

/** One channel of a `#rrggbb` color, 0–255; `at` is 1, 3, or 5. */
function channel(hex: string, at: number): number {
  return Number.parseInt(hex.slice(at, at + 2), 16);
}

/** `#rrggbb` mixed toward `#rrggbb` by `amount` (0 is `from`, 1 is `to`), in sRGB. */
function mix(from: string, to: string, amount: number): string {
  const parts = [1, 3, 5].map((at) =>
    Math.round(channel(from, at) + (channel(to, at) - channel(from, at)) * amount)
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${parts.join("")}`;
}

/**
 * A base's light neutrals as Mantine's ten gray shades, each in the role Void's has: 1 sunken,
 * 3 hairline, 4 control border, 5 faint, 6 muted, 9 text, and the steps between them mixed.
 */
export function baseGray(n: ThemeBaseNeutrals): MantineColorsTuple {
  return [
    mix(n.panel, n.sunken, 0.5),
    n.sunken,
    mix(n.sunken, n.line, 0.5),
    n.line,
    n.lineStrong,
    n.faint,
    n.muted,
    mix(n.muted, n.text, 0.4),
    mix(n.muted, n.text, 0.65),
    n.text,
  ];
}

/**
 * A base's dark neutrals as Mantine's ten dark shades, each in the role Void's has: 0 text,
 * 2 muted, 3 faint, 4 control border, 5 hover, 6 controls, 7 between page and panel, 8 sunken.
 */
export function baseDark(n: ThemeBaseNeutrals): MantineColorsTuple {
  return [
    n.text,
    mix(n.text, n.muted, 0.5),
    n.muted,
    n.faint,
    n.lineStrong,
    mix(n.lineStrong, n.raised, 0.5),
    n.raised,
    mix(n.page, n.panel, 0.5),
    n.sunken,
    mix(n.sunken, "#000000", 0.4),
  ];
}

/**
 * A base's ink in one scheme as Mantine's ten shades, each in the role Void's has (`VOID_INK`):
 * its words for the fill (6 and 8), a step off them (7), and its neutrals for the washes. Void
 * keeps its own.
 */
export function baseInk(base: ThemeBase, scheme: "light" | "dark"): MantineColorsTuple {
  if (base.id === DEFAULT_THEME_BASE_ID) {
    return VOID_INK[scheme];
  }
  const n = base[scheme];
  if (scheme === "light") {
    const gray = baseGray(n);
    return [
      gray[0],
      gray[2],
      mix(gray[2], gray[4], 0.5),
      gray[4],
      gray[5],
      gray[7],
      n.text,
      mix(n.text, n.muted, 0.25),
      n.text,
      mix(n.text, "#000000", 0.4),
    ];
  }
  return [
    "#ffffff",
    mix(n.text, "#ffffff", 0.5),
    n.text,
    mix(n.text, n.muted, 0.25),
    mix(n.text, n.muted, 0.4),
    mix(n.text, n.muted, 0.45),
    n.text,
    mix(n.text, n.muted, 0.4),
    n.muted,
    n.faint,
  ];
}

/** The names the ink is read under in one scheme: its own, `ink`, and the page's `accent`. */
const INK_NAMES = {
  light: ["inkLight", "ink", "accent"],
  dark: ["inkDark", "ink", "accent"],
} as const;

function shades(color: string, tuple: ReadonlyArray<string>): Array<string> {
  return tuple.map((value, shade) => `--mantine-color-${color}-${shade}: ${value};`);
}

/** A base's accent in one scheme, under the names Mantine's variants and links read. */
function accentVars(accent: Oklch, scheme: "light" | "dark"): Array<string> {
  const colors = accentColors(accent, scheme);
  const away = scheme === "light" ? "#000000" : "#ffffff";
  return [
    ...shades("accent", accentShades(accent)),
    `--mantine-color-accent-filled: ${colors.fill};`,
    `--mantine-color-accent-filled-hover: ${mix(colors.fill, away, 0.1)};`,
    `--mantine-color-accent-light: ${colors.soft};`,
    `--mantine-color-accent-light-hover: ${mix(colors.soft, colors.fill, 0.15)};`,
    `--mantine-color-accent-light-color: ${colors.text};`,
    `--mantine-color-accent-outline: ${colors.text};`,
    `--mantine-color-accent-outline-hover: ${colors.soft};`,
    `--mantine-color-accent-text: ${colors.text};`,
    `--mantine-color-accent-contrast: ${colors.onFill};`,
    `--mantine-color-anchor: ${colors.text};`,
  ];
}

/** Match base's code colors in one scheme (`--graffiti-syntax-*`, read by `@graffiti/ui/markdown`). */
function codeVars(base: ThemeBase, neutrals: ThemeBaseNeutrals, scheme: "light" | "dark") {
  return Object.entries(baseCodeColors(neutrals, base.hue, scheme)).map(
    ([token, color]) => `--graffiti-syntax-${token}: ${color};`,
  );
}

/**
 * The rules drawing one base's neutrals under `root`: Mantine's gray and dark shades, which most
 * surfaces read, the canvas, panels, lines, and words the theme sets per scheme, its ink
 * (`baseInk`) under every name a button reads it by, and its accent where it has one, which takes
 * the `accent` name from the ink.
 */
function neutralRules(
  base: ThemeBase,
  light: ThemeBaseNeutrals,
  dark: ThemeBaseNeutrals,
  root: string,
): Array<string> {
  const drawn = { ...base, light, dark };
  const inkNames = (scheme: "light" | "dark") =>
    INK_NAMES[scheme].filter((name) => !(base.accent && name === "accent"));
  const both = [...shades("gray", baseGray(light)), ...shades("dark", baseDark(dark))];
  const lightVars = [
    `--mantine-color-black: ${light.text};`,
    `--mantine-color-text: ${light.text};`,
    `--mantine-color-body: ${light.panel};`,
    `--graffiti-color-canvas: ${light.page};`,
    `--graffiti-color-field: ${light.raised};`,
    ...inkNames("light").flatMap((name) => shades(name, baseInk(drawn, "light"))),
    ...(base.accent ? accentVars(base.accent, "light") : []),
  ];
  // Mantine writes a dark scheme's washes out as colors, not shades, so they're restated.
  const darkInk = baseInk(drawn, "dark");
  const darkVars = [
    `--mantine-color-body: ${dark.panel};`,
    `--mantine-color-default-border: ${dark.line};`,
    `--graffiti-color-canvas: ${dark.page};`,
    ...inkNames("dark").flatMap((name) => [
      ...shades(name, darkInk),
      `--mantine-color-${name}-light: ${mix(darkInk[9], "#000000", 0.5)};`,
      `--mantine-color-${name}-light-hover: ${mix(darkInk[9], "#000000", 0.3)};`,
    ]),
    ...(base.accent ? accentVars(base.accent, "dark") : []),
  ];
  return [
    `${root} { ${both.join(" ")} }`,
    `${root}[data-mantine-color-scheme="light"] { ${lightVars.join(" ")} }`,
    `${root}[data-mantine-color-scheme="dark"] { ${darkVars.join(" ")} }`,
  ];
}

/**
 * The CSS that draws bases, keyed on `data-graffiti-base` on <html>: each base's neutrals, ink, and
 * accent (`neutralRules`), again raised for `data-graffiti-contrast="higher"`, and Match base's code
 * colors. Void is the theme as it stands, so it needs only its higher contrast and code colors.
 * `AppProvider` puts the built bases in the page; the company's and a person's own are generated
 * and drawn by whatever knows them (`companyBase`, `customBase`).
 */
export function themeBaseCss(bases: ReadonlyArray<ThemeBase> = THEME_BASES): string {
  return bases
    .flatMap((base) => {
      const root = `:root[data-graffiti-base="${base.id}"]`;
      const higher = `${root}[data-graffiti-contrast="higher"]`;
      const code = (["light", "dark"] as const).map(
        (scheme) =>
          `${root}[data-mantine-color-scheme="${scheme}"] { ${codeVars(base, base[scheme], scheme).join(" ")} }`,
      );
      return [
        ...(base.id === DEFAULT_THEME_BASE_ID
          ? []
          : neutralRules(base, base.light, base.dark, root)),
        ...code,
        ...neutralRules(
          base,
          higherContrast(base.light, "light"),
          higherContrast(base.dark, "dark"),
          higher,
        ),
      ];
    })
    .join("\n");
}
