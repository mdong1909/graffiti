import type { CustomColor } from "@graffiti/shared/theme/appearance.ts";
import { accentColors } from "@graffiti/shared/theme/baseColors.ts";
import { companyBase, customBase, THEME_BASES } from "@graffiti/shared/theme/bases.ts";
import type { ThemeBase, ThemeBaseNeutrals } from "@graffiti/shared/theme/bases.ts";
import { useCompany } from "@graffiti/ui/company";

/**
 * Every base Appearance offers, in the order it lists them: the built ones, the company's when it
 * has a brand color, and the person's own.
 */
export function useAppearanceBases(custom: CustomColor): ReadonlyArray<ThemeBase> {
  const company = useCompany();
  return [
    ...THEME_BASES,
    ...(company?.color ? [companyBase({ name: company.name, color: company.color })] : []),
    customBase(custom),
  ];
}

/** Both schemes' values as one CSS value that follows the page's `color-scheme`. */
export function lightDark(light: string, dark: string): string {
  return light === dark ? light : `light-dark(${light}, ${dark})`;
}

/** A base's neutrals as they draw on the page, light or dark with its mode. */
export function pageNeutrals(base: Pick<ThemeBase, "light" | "dark">): ThemeBaseNeutrals {
  const { light, dark } = base;
  return {
    page: lightDark(light.page, dark.page),
    panel: lightDark(light.panel, dark.panel),
    side: lightDark(light.side, dark.side),
    raised: lightDark(light.raised, dark.raised),
    sunken: lightDark(light.sunken, dark.sunken),
    line: lightDark(light.line, dark.line),
    lineStrong: lightDark(light.lineStrong, dark.lineStrong),
    text: lightDark(light.text, dark.text),
    muted: lightDark(light.muted, dark.muted),
    faint: lightDark(light.faint, dark.faint),
  };
}

/** A base's button fill on the page: its accent's, or ink for a base without one. */
export function pageAccentFill(base: ThemeBase): string {
  const fill = (scheme: "light" | "dark") =>
    base.accent ? accentColors(base.accent, scheme).fill : base[scheme].text;
  return lightDark(fill("light"), fill("dark"));
}
