import type { Appearance, AppearanceChange, ColorMode } from "@graffiti/shared/theme/appearance.ts";
import { DEFAULT_APPEARANCE } from "@graffiti/shared/theme/appearance.ts";
import type { ThemeBase } from "@graffiti/shared/theme/bases.ts";
import { ChoiceTiles } from "@graffiti/ui/ChoiceTiles";

import { pageNeutrals, useAppearanceBases } from "./appearanceBases.ts";
import { COLOR_MODE_OPTIONS } from "./appearanceOptions.ts";

/**
 * Light, dark, or auto, as tiles drawn in the picked base, marking a change from the default and
 * offering to reset it. Appearance's form starts with it; a settings page that offers only the
 * mode, as Bastion's own settings do, uses it alone.
 */
export function ColorModeTiles({
  appearance,
  onChange,
  maw,
}: {
  appearance: Appearance;
  onChange: (change: AppearanceChange) => void;
  maw?: number | undefined;
}) {
  const bases = useAppearanceBases(appearance.custom);
  const base = bases.find((each) => each.id === appearance.base) ?? bases[0];
  return (
    <ChoiceTiles<ColorMode>
      label="Mode"
      value={appearance.mode}
      onChange={(mode) => onChange({ mode })}
      resetTo={DEFAULT_APPEARANCE.mode}
      columns={3}
      maw={maw}
      options={COLOR_MODE_OPTIONS.map((mode) => ({
        value: mode.value,
        label: mode.label,
        icon: mode.icon,
        preview: base && <ModePreview base={base} mode={mode.value} />,
      }))}
    />
  );
}

/** A small page in one scheme of a base: its page, a panel, and a line of faint text. */
function ModeHalf({
  base,
  scheme,
  clip,
}: {
  base: ThemeBase;
  scheme: "light" | "dark";
  clip?: string | undefined;
}) {
  const n = base[scheme];
  return (
    <div style={{ position: "absolute", inset: 0, background: n.page, clipPath: clip }}>
      <div
        style={{
          position: "absolute",
          inset: "8px 0 0 12px",
          background: n.panel,
          borderTopLeftRadius: "var(--mantine-radius-sm)",
          boxShadow: `inset 0 0 0 1px ${n.line}`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 19,
          top: 15,
          width: "45%",
          height: 3,
          borderRadius: 999,
          cornerShape: "round",
          background: n.faint,
        }}
      />
    </div>
  );
}

/** A mode drawn as the picked base in that scheme, split down its diagonal for Auto. */
function ModePreview({ base, mode }: { base: ThemeBase; mode: ColorMode }) {
  return (
    <div
      aria-hidden
      style={{
        position: "relative",
        height: 30,
        borderRadius: "calc(var(--mantine-radius-md) - 2px)",
        overflow: "hidden",
        boxShadow: `inset 0 0 0 1px ${pageNeutrals(base).line}`,
      }}
    >
      {mode === "auto" ? (
        <>
          <ModeHalf base={base} scheme="light" />
          <ModeHalf base={base} scheme="dark" clip="polygon(55% 0, 100% 0, 100% 100%, 45% 100%)" />
        </>
      ) : (
        <ModeHalf base={base} scheme={mode} />
      )}
    </div>
  );
}
