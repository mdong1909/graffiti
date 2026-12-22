import { CSS_LENGTH_REGEX } from "@graffiti/lib/types/css-vars";
import type { TCssVarsSchema } from "@graffiti/lib/types/css-vars";
import { colord } from "colord";
import { toKebabCase } from "remeda";

// Branding is stored as these shadcn tokens. Gravity's components read Mantine's variables, so each
// token also sets the Mantine variables that play its part.
const MANTINE_VARS: Record<string, Array<string>> = {
  background: ["--mantine-color-body"],
  foreground: ["--mantine-color-text"],
  muted: ["--mantine-color-default-hover"],
  mutedForeground: ["--mantine-color-dimmed"],
  border: ["--mantine-color-default-border"],
  destructive: ["--mantine-color-error", "--mantine-color-red-filled"],
};

const toNativeCssVars = (vars: TCssVarsSchema) => {
  const cssVars: Record<string, string> = {};

  const { radius, ...colorVars } = vars;

  for (const [key, value] of Object.entries(colorVars)) {
    if (!value) {
      continue;
    }

    const color = colord(value);
    const { h, s, l } = color.toHsl();

    // The field renderer reads `--primary` (and custom branding CSS may read any token) via
    // `hsl(var(--token))`. CSS Color 4 space-separated `hsl()` requires `%` on saturation and
    // lightness — without it, the function is invalid and the property falls back to its initial
    // value (which is why bare numeric output here used to silently break customer colours).
    cssVars[`--${toKebabCase(key)}`] = `${h} ${s}% ${l}%`;

    if (!color.isValid()) {
      continue;
    }

    const rgb = color.toRgbString();

    for (const mantineVar of MANTINE_VARS[key] ?? []) {
      cssVars[mantineVar] = rgb;
    }

    if (key === "primary") {
      Object.assign(cssVars, toAccentVars(rgb));
    }
  }

  // Defence in depth: radius is interpolated raw into the rendered <style>
  // block, so anything outside the length pattern is a CSS-injection vector.
  // The Zod schema rejects bad values at the API boundary; this re-check
  // protects against schema drift and any path that bypasses validation.
  if (radius && CSS_LENGTH_REGEX.test(radius)) {
    cssVars[`--radius`] = radius;
    cssVars[`--mantine-radius-default`] = radius;
  }

  return cssVars;
};

/**
 * The accent variables gravity's `.gravity-accent` derives from `--gravity-accent-seed`
 * (`packages/ui/gravity/theme.css`), restated for a seed. The branding style is the only hook
 * recipient pages have at first paint, so it can't lean on that class being on `<body>`.
 */
const toAccentVars = (seed: string): Record<string, string> => {
  const fill = `light-dark(oklch(from ${seed} clamp(0.44, l, 0.54) min(c, 0.2) h), oklch(from ${seed} clamp(0.5, l, 0.54) min(c, 0.17) h))`;
  const text = `light-dark(oklch(from ${seed} clamp(0.42, l, 0.52) min(c, 0.2) h), oklch(from ${seed} clamp(0.76, l, 0.84) min(c, 0.14) h))`;
  const shade = `oklch(from ${seed} 0.54 min(c, 0.2) h)`;

  const accent = {
    filled: fill,
    "filled-hover": `oklch(from ${fill} calc(l - 0.05) c h)`,
    light: `color-mix(in srgb, ${shade} 16%, transparent)`,
    "light-hover": `color-mix(in srgb, ${shade} 24%, transparent)`,
    "light-color": text,
    contrast: "var(--mantine-color-white)",
  };

  const cssVars: Record<string, string> = {
    "--gravity-accent-seed": seed,
    "--gravity-accent-fill": fill,
    "--gravity-accent-text": text,
    "--mantine-color-accent-6": shade,
    "--mantine-color-accent-text": text,
    "--mantine-color-accent-outline": text,
  };

  for (const [part, value] of Object.entries(accent)) {
    cssVars[`--mantine-color-accent-${part}`] = value;
    cssVars[`--mantine-primary-color-${part}`] = value;
  }

  return cssVars;
};

/**
 * Pure-string sibling of `toNativeCssVars` — returns the same set of CSS custom
 * property declarations as a single string suitable for SSR inlining inside a
 * rule block. Does not touch the DOM.
 *
 * Example: { background: '#111', radius: '0.5rem' }
 *  -> "--background: 0 0% 7%; --mantine-color-body: rgb(17, 17, 17); --radius: 0.5rem; ..."
 *
 * Saturation and lightness include the `%` suffix that
 * `hsl(var(--token))` requires under CSS Color 4 space-separated syntax.
 */
export const toNativeCssVarsString = (vars: TCssVarsSchema): string => {
  const map = toNativeCssVars(vars);
  return Object.entries(map)
    .map(([k, v]) => `${k}: ${v};`)
    .join(" ");
};
