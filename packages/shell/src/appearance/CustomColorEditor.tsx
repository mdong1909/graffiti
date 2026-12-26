import "@mantine/core/styles/ColorSwatch.layer.css";
import "@mantine/core/styles/ColorPicker.layer.css";
import "@mantine/core/styles/ColorInput.layer.css";
import type { CustomColor } from "@graffiti/shared/theme/appearance.ts";
import { accentColors } from "@graffiti/shared/theme/baseColors.ts";
import { customBase } from "@graffiti/shared/theme/bases.ts";
import { hexToOklch } from "@graffiti/shared/theme/oklch.ts";
import { ColorInput, Group, SegmentedControl, Stack, Text } from "@mantine/core";
import { InfoIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { pageNeutrals } from "./appearanceBases.ts";
import { CUSTOM_SWATCHES, SURFACE_OPTIONS } from "./appearanceOptions.ts";

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * Custom's editor, opened under the base tiles while Custom is picked: the two things a custom base
 * sets. Its accent, from a swatch or any color, and how much that color tints the surfaces. The page
 * behind the panel is the preview.
 */
export function CustomColorEditor({
  custom,
  onChange,
}: {
  custom: CustomColor;
  onChange: (next: CustomColor) => void;
}) {
  // What's typed, until it's a whole color.
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Stack gap={10}>
      <Stack gap={4}>
        <Text fz="xs" c="dimmed">
          Accent
        </Text>
        <ColorInput
          size="xs"
          aria-label="Accent"
          format="hex"
          swatches={CUSTOM_SWATCHES.map((swatch) => swatch.color)}
          swatchesPerRow={8}
          value={draft ?? custom.color}
          onChange={(next) => {
            setDraft(next);
            if (HEX.test(next)) {
              onChange({ ...custom, color: next.toLowerCase() });
            }
          }}
          onBlur={() => setDraft(null)}
        />
      </Stack>
      <Stack gap={4}>
        <Text fz="xs" c="dimmed">
          Surfaces
        </Text>
        <SegmentedControl
          fullWidth
          size="xs"
          aria-label="Surfaces"
          value={custom.surfaces}
          data={SURFACE_OPTIONS.map((option) => ({
            value: option.value,
            label: (
              <Group gap={6} justify="center" wrap="nowrap">
                <SurfaceSwatch custom={{ ...custom, surfaces: option.value }} />
                <span>{option.label}</span>
              </Group>
            ),
          }))}
          onChange={(next) => {
            const surfaces = SURFACE_OPTIONS.find((option) => option.value === next)?.value;
            if (surfaces) {
              onChange({ ...custom, surfaces });
            }
          }}
        />
      </Stack>
      <AdjustedNote custom={custom} scheme="light" />
      <AdjustedNote custom={custom} scheme="dark" />
    </Stack>
  );
}

/** A surface level drawn as the page and well it gives. */
function SurfaceSwatch({ custom }: { custom: CustomColor }) {
  const n = pageNeutrals(customBase(custom));
  return (
    <span
      aria-hidden
      style={{
        display: "block",
        width: 14,
        height: 14,
        borderRadius: "calc(var(--mantine-radius-xs) + 2px)",
        background: `linear-gradient(135deg, ${n.page} 50%, ${n.sunken} 50%)`,
        boxShadow: `inset 0 0 0 1px ${n.lineStrong}`,
      }}
    />
  );
}

/** A color written out beside a dot of it. */
function ColorChip({ color }: { color: string }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, verticalAlign: "middle" }}>
      <span
        style={{
          width: 10,
          height: 10,
          borderRadius: 999,
          cornerShape: "round",
          background: color,
          boxShadow: "inset 0 0 0 1px var(--mantine-color-default-border)",
        }}
      />
      <Text span fz="xs" ff="monospace">
        {color}
      </Text>
    </span>
  );
}

/**
 * One line under the editor when buttons can't use the color as it is on a page in `scheme`,
 * showing both, drawn only in that scheme.
 */
function AdjustedNote({ custom, scheme }: { custom: CustomColor; scheme: "light" | "dark" }) {
  const accent = accentColors(hexToOklch(custom.color), scheme);
  if (!accent.adjusted) {
    return null;
  }
  const darker = hexToOklch(accent.fill).l < hexToOklch(custom.color).l;
  return (
    <Group
      gap={6}
      wrap="nowrap"
      align="flex-start"
      {...(scheme === "light" ? { darkHidden: true } : { lightHidden: true })}
    >
      <InfoIcon size={14} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden />
      <Text fz="xs" c="dimmed">
        Your <ColorChip color={custom.color} /> is too {darker ? "light" : "dark"} for buttons on a{" "}
        {scheme} page, so they use <ColorChip color={accent.fill} />.
      </Text>
    </Group>
  );
}
