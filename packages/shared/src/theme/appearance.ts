import { z } from "zod";

import { COLOR_MODE_ATTRIBUTE } from "../colorScheme.js";
import { DEFAULT_THEME_BASE_ID, THEME_BASES } from "./bases.ts";
import type { ThemeBaseId } from "./bases.ts";

/**
 * How someone wants every app to look and write: a base, light or dark, how code is drawn, how
 * times, dates, and numbers are written, and accessibility. One preference for every app built on
 * `@graffiti/shared`, kept with the person's account by the app (`AppProvider`'s `appearance`) and drawn
 * on the server through `appearanceHtmlAttrs`, so a page never flashes another look first. The
 * defaults are the look every app had before it was a choice.
 */
export type Appearance = {
  /** One of `THEME_BASES` by id, the company's own (`company`), or the person's color (`custom`). */
  base: AppearanceBaseId;
  /** The person's own color, drawn while `base` is `custom` and kept while it isn't. */
  custom: CustomColor;
  /** Light, dark, or `auto` to follow the device. */
  mode: ColorMode;
  code: CodeAppearance;
  region: RegionFormats;
  access: AccessAppearance;
};

export type ColorMode = "light" | "dark" | "auto";

/** A base a person can pick: a built one, the company's (from its brand color), or their own. */
export type AppearanceBaseId = ThemeBaseId | "company" | "custom";

/** How much a custom color tints pages, panels, and lines. Their lightness never changes. */
export type CustomSurfaces = "none" | "subtle" | "strong";

/** A person's own color: it becomes the accent and tints the surfaces by `surfaces`. */
export type CustomColor = {
  /** `#rrggbb`. */
  color: string;
  surfaces: CustomSurfaces;
};

/**
 * @deprecated A custom palette is `Appearance.custom` (`CustomColor`) with `base: "custom"`. No
 * picker ever saved this shape, so a stored one reads as the default base.
 */
export type CustomBase = { hue: number; accent?: number | undefined };

/**
 * How times, dates, and numbers are written: `@graffiti/shared/time/time.ts` and `@graffiti/shared/format/format.js` read it
 * from the reader's clock. The defaults are how every app wrote them before (en-US).
 */
export type RegionFormats = {
  time: "12" | "24";
  /** Month, day, year (Dec 15, 2026), day first (15 Dec 2026), or year first (2026-12-15). */
  date: "mdy" | "dmy" | "ymd";
  /** 1,234.5, 1.234,5, or 1 234,5. */
  numbers: "comma" | "dot" | "space";
  week: "sunday" | "monday" | "saturday";
};

/** Accessibility: text size, density, motion, contrast, and status colors. */
export type AccessAppearance = {
  text: "default" | "large" | "larger";
  density: "comfortable" | "compact";
  /** `auto` follows the device's reduced-motion setting. */
  motion: "auto" | "reduce" | "full";
  contrast: "standard" | "higher";
  /** `safe` draws status colors a person with color blindness can tell apart. */
  status: "standard" | "safe";
};

/** A change to an appearance, or what's stored of one: any of its fields, and any of theirs. */
export type AppearanceChange = Partial<
  Omit<Appearance, "custom" | "code" | "region" | "access">
> & {
  custom?: Partial<CustomColor> | undefined;
  code?: Partial<CodeAppearance> | undefined;
  region?: Partial<RegionFormats> | undefined;
  access?: Partial<AccessAppearance> | undefined;
};

export type CodeAppearance = {
  font: CodeFontId;
  /** In pixels. */
  size: CodeFontSize;
  highlight: CodeHighlightId;
};

/**
 * The fonts code can be drawn in, Fira Code first, the default, each self-hosted (`fonts.css`) but
 * System. A font only downloads once a page draws text in it, so the ones nobody picked cost
 * nothing.
 */
export const CODE_FONTS = [
  {
    id: "fira",
    name: "Fira Code",
    stack: "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace",
  },
  {
    id: "plex",
    name: "IBM Plex Mono",
    stack: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  },
  {
    id: "source",
    name: "Source Code Pro",
    stack: "'Source Code Pro', ui-monospace, SFMono-Regular, Menlo, monospace",
  },
  {
    id: "cascadia",
    name: "Cascadia Code",
    stack: "'Cascadia Code', ui-monospace, SFMono-Regular, Menlo, monospace",
  },
  {
    id: "roboto",
    name: "Roboto Mono",
    stack: "'Roboto Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  },
  {
    id: "jetbrains",
    name: "JetBrains Mono",
    stack: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  },
  {
    id: "system",
    name: "System",
    stack: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  },
] as const;

export type CodeFontId = (typeof CODE_FONTS)[number]["id"];

export const CODE_FONT_SIZES = [11, 12, 13, 14, 15, 16] as const;

export type CodeFontSize = (typeof CODE_FONT_SIZES)[number];

/**
 * The highlight themes code can be colored in, each a pair of @pierre/highlights themes, so it
 * follows light and dark. `@graffiti/ui/markdown` loads them by these names. The default, Match base
 * (`CODE_HIGHLIGHT_BASE`), isn't one of them: its colors come from the base and mode.
 */
export const CODE_HIGHLIGHTS = [
  { id: "pierre", name: "Pierre", light: "pierre-light", dark: "pierre-dark" },
  { id: "pierre-soft", name: "Pierre soft", light: "pierre-light-soft", dark: "pierre-dark-soft" },
  {
    id: "pierre-vibrant",
    name: "Pierre vibrant",
    light: "pierre-light-vibrant",
    dark: "pierre-dark-vibrant",
  },
  {
    id: "pierre-red-green",
    name: "Pierre, red-green safe",
    light: "pierre-light-protanopia-deuteranopia",
    dark: "pierre-dark-protanopia-deuteranopia",
  },
  {
    id: "pierre-blue-yellow",
    name: "Pierre, blue-yellow safe",
    light: "pierre-light-tritanopia",
    dark: "pierre-dark-tritanopia",
  },
  { id: "github", name: "GitHub", light: "github-light", dark: "github-dark" },
  { id: "catppuccin", name: "Catppuccin", light: "catppuccin-latte", dark: "catppuccin-mocha" },
  { id: "rose-pine", name: "Rosé Pine", light: "rose-pine-dawn", dark: "rose-pine" },
  { id: "solarized", name: "Solarized", light: "solarized-light", dark: "solarized-dark" },
  { id: "everforest", name: "Everforest", light: "everforest-light", dark: "everforest-dark" },
  { id: "gruvbox", name: "Gruvbox", light: "gruvbox-light-medium", dark: "gruvbox-dark-medium" },
  { id: "kanagawa", name: "Kanagawa", light: "kanagawa-lotus", dark: "kanagawa-wave" },
  { id: "one", name: "One", light: "one-light", dark: "one-dark-pro" },
  { id: "vitesse", name: "Vitesse", light: "vitesse-light", dark: "vitesse-dark" },
] as const;

/**
 * Match base: token colors turned from the base's hue, so code follows the base and mode. Its one
 * theme, `graffiti-base`, colors tokens with the `--graffiti-syntax-*` variables each base sets per
 * scheme (`themeBaseCss`), so the same theme serves light and dark.
 */
export const CODE_HIGHLIGHT_BASE = {
  id: "base",
  name: "Match base",
  light: "graffiti-base",
  dark: "graffiti-base",
} as const;

export type CodeHighlightId =
  | typeof CODE_HIGHLIGHT_BASE.id
  | (typeof CODE_HIGHLIGHTS)[number]["id"];

/** A @pierre/highlights theme a highlight draws with: one of `CODE_HIGHLIGHTS`', or Match base's. */
export type CodeThemeName =
  | typeof CODE_HIGHLIGHT_BASE.light
  | (typeof CODE_HIGHLIGHTS)[number]["light" | "dark"];

export type CodeThemePair = { light: CodeThemeName; dark: CodeThemeName };

export const DEFAULT_APPEARANCE: Appearance = {
  base: DEFAULT_THEME_BASE_ID,
  // Lagoon, the first color a person sees when they pick Custom.
  custom: { color: "#058379", surfaces: "subtle" },
  mode: "auto",
  code: { font: "fira", size: 12, highlight: CODE_HIGHLIGHT_BASE.id },
  region: { time: "12", date: "mdy", numbers: "comma", week: "sunday" },
  access: {
    text: "default",
    density: "comfortable",
    motion: "auto",
    contrast: "standard",
    status: "standard",
  },
};

/** Each field's schema, in the shape of an `Appearance`. */
const FIELDS = {
  base: z.literal([...THEME_BASES.map((base) => base.id), "company", "custom"]),
  custom: {
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
    surfaces: z.enum(["none", "subtle", "strong"]),
  },
  mode: z.enum(["light", "dark", "auto"]),
  code: {
    font: z.literal(CODE_FONTS.map((font) => font.id)),
    size: z.literal(CODE_FONT_SIZES),
    highlight: z.literal([
      CODE_HIGHLIGHT_BASE.id,
      ...CODE_HIGHLIGHTS.map((highlight) => highlight.id),
    ]),
  },
  region: {
    time: z.enum(["12", "24"]),
    date: z.enum(["mdy", "dmy", "ymd"]),
    numbers: z.enum(["comma", "dot", "space"]),
    week: z.enum(["sunday", "monday", "saturday"]),
  },
  access: {
    text: z.enum(["default", "large", "larger"]),
    density: z.enum(["comfortable", "compact"]),
    motion: z.enum(["auto", "reduce", "full"]),
    contrast: z.enum(["standard", "higher"]),
    status: z.enum(["standard", "safe"]),
  },
} satisfies {
  [field in keyof Appearance]: Appearance[field] extends object
    ? { [part in keyof Appearance[field]]: z.ZodType<Appearance[field][part]> }
    : z.ZodType<Appearance[field]>;
};

/** A whole appearance, as an app's save mutation should accept it. */
export const appearanceSchema = z.strictObject({
  base: FIELDS.base,
  custom: z.strictObject(FIELDS.custom),
  mode: FIELDS.mode,
  code: z.strictObject(FIELDS.code),
  region: z.strictObject(FIELDS.region),
  access: z.strictObject(FIELDS.access),
});

/**
 * What's stored, read field by field: each field that's missing or no longer fits (a base or theme
 * since removed) catches as its default, so the rest of the person's choices stay.
 */
const storedAppearanceSchema = (() => {
  const fallback = DEFAULT_APPEARANCE;
  const { custom, code, region, access } = FIELDS;
  return z
    .object({
      base: FIELDS.base.catch(fallback.base),
      custom: z
        .object({
          color: custom.color.catch(fallback.custom.color),
          surfaces: custom.surfaces.catch(fallback.custom.surfaces),
        })
        .catch(fallback.custom),
      mode: FIELDS.mode.catch(fallback.mode),
      code: z
        .object({
          font: code.font.catch(fallback.code.font),
          size: code.size.catch(fallback.code.size),
          highlight: code.highlight.catch(fallback.code.highlight),
        })
        .catch(fallback.code),
      region: z
        .object({
          time: region.time.catch(fallback.region.time),
          date: region.date.catch(fallback.region.date),
          numbers: region.numbers.catch(fallback.region.numbers),
          week: region.week.catch(fallback.region.week),
        })
        .catch(fallback.region),
      access: z
        .object({
          text: access.text.catch(fallback.access.text),
          density: access.density.catch(fallback.access.density),
          motion: access.motion.catch(fallback.access.motion),
          contrast: access.contrast.catch(fallback.access.contrast),
          status: access.status.catch(fallback.access.status),
        })
        .catch(fallback.access),
    })
    .catch(fallback);
})();

/** A stored appearance, or anything else, as an `Appearance`, read field by field. */
export function readAppearance(stored: unknown): Appearance {
  return storedAppearanceSchema.parse(stored ?? {});
}

/** The parts of a group that differ from its defaults, or nothing when none do. */
function changedParts<T extends Record<string, unknown>>(value: T, fallback: T): Partial<T> | null {
  const changed = Object.fromEntries(
    Object.entries(value).filter(([part, each]) => each !== fallback[part]),
  );
  // Each entry is one of `value`'s own.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return Object.keys(changed).length > 0 ? (changed as Partial<T>) : null;
}

/**
 * What to store of an appearance: only the fields that differ from `DEFAULT_APPEARANCE`, so a
 * default changed later (a new highlight theme) still reaches everyone who left that field alone.
 * `null` when it's all defaults, which an app stores as no record at all.
 */
export function appearanceToStore(appearance: Appearance): AppearanceChange | null {
  const fallback = DEFAULT_APPEARANCE;
  const custom = changedParts(appearance.custom, fallback.custom);
  const code = changedParts(appearance.code, fallback.code);
  const region = changedParts(appearance.region, fallback.region);
  const access = changedParts(appearance.access, fallback.access);
  const stored: AppearanceChange = {
    ...(appearance.base !== fallback.base && { base: appearance.base }),
    ...(custom && { custom }),
    ...(appearance.mode !== fallback.mode && { mode: appearance.mode }),
    ...(code && { code }),
    ...(region && { region }),
    ...(access && { access }),
  };
  return Object.keys(stored).length > 0 ? stored : null;
}

export function isDefaultAppearance(appearance: Appearance): boolean {
  return appearanceToStore(appearance) === null;
}

/**
 * Every setting back to its default, keeping the person's own color for when they pick Custom
 * again, as Reset to defaults does.
 */
export function resetAppearance(appearance: Appearance): Appearance {
  return { ...DEFAULT_APPEARANCE, custom: appearance.custom };
}

/** Whether any setting differs from its default; the custom color counts only while picked. */
export function appearanceChanged(appearance: Appearance): boolean {
  const custom = appearance.base === "custom" ? appearance.custom : DEFAULT_APPEARANCE.custom;
  return !isDefaultAppearance({ ...appearance, custom });
}

const CODE_THEME_PAIRS: ReadonlyMap<CodeHighlightId, CodeThemePair> = new Map(
  [CODE_HIGHLIGHT_BASE, ...CODE_HIGHLIGHTS].map(({ id, light, dark }) => [id, { light, dark }]),
);

/**
 * The pair of @pierre/highlights themes a highlight draws with: the same object every time, so
 * what's drawn with it stays memoized while the highlight does.
 */
export function codeThemes(highlight: CodeHighlightId): CodeThemePair {
  return CODE_THEME_PAIRS.get(highlight) ?? { light: "pierre-light", dark: "pierre-dark" };
}

/**
 * The attributes `<html>` carries for an appearance, for the page's head on the server
 * (`headDefaults.htmlAttrs` from a middleware) and set again in the browser when it changes. The
 * stylesheet `AppProvider` draws (`appearanceCss`) reads them.
 */
export function appearanceHtmlAttrs(appearance: Appearance) {
  const { access } = appearance;
  return {
    "data-graffiti-base": appearance.base,
    [COLOR_MODE_ATTRIBUTE]: appearance.mode,
    "data-graffiti-code-font": appearance.code.font,
    "data-graffiti-code-size": String(appearance.code.size),
    "data-graffiti-text": access.text,
    "data-graffiti-density": access.density,
    "data-graffiti-motion": access.motion,
    "data-graffiti-contrast": access.contrast,
    "data-graffiti-status": access.status,
  };
}

/**
 * The code font and size for each choice. The font is the theme's monospace, so IDs, paths and
 * keys drawn in it follow too; the size is `--graffiti-code-font-size`, which code views, diffs and
 * editors are drawn at. Fira Code is the theme's monospace already, so it isn't repeated.
 */
export function appearanceCss(): string {
  const fonts = CODE_FONTS.flatMap((font) =>
    font.id === DEFAULT_APPEARANCE.code.font
      ? []
      : [
          `:root[data-graffiti-code-font="${font.id}"] { --mantine-font-family-monospace: ${font.stack}; }`,
        ],
  );
  const sizes = CODE_FONT_SIZES.flatMap((size) =>
    size === DEFAULT_APPEARANCE.code.size
      ? []
      : [`:root[data-graffiti-code-size="${size}"] { --graffiti-code-font-size: ${size}px; }`],
  );
  const size = `:root { --graffiti-code-font-size: ${DEFAULT_APPEARANCE.code.size}px; }`;
  return [size, ...fonts, ...sizes].join("\n");
}
