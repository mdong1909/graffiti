import { useAppearance } from "@graffiti/ui/theme/useAppearance";

import { pageAccentFill, pageNeutrals, useAppearanceBases } from "./appearanceBases.ts";

/** The current base as a small swatch, its page and its accent: the end of the Appearance item. */
export function PaletteDot() {
  const { appearance } = useAppearance();
  const bases = useAppearanceBases(appearance.custom);
  const base = bases.find((each) => each.id === appearance.base) ?? bases[0];
  if (!base) {
    return null;
  }
  const n = pageNeutrals(base);
  return (
    <span
      aria-hidden
      style={{
        display: "block",
        width: 14,
        height: 14,
        borderRadius: 999,
        cornerShape: "round",
        background: `linear-gradient(135deg, ${n.page} 50%, ${pageAccentFill(base)} 50%)`,
        boxShadow: `inset 0 0 0 1px ${n.lineStrong}`,
      }}
    />
  );
}
