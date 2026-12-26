import "@mantine/core/styles/ColorSwatch.layer.css";
import "@mantine/core/styles/ColorPicker.layer.css";
import { ColorSwatchButton, ColorSwatchPicker } from "@graffiti/ui/ColorSwatchPicker";
import { Popover } from "@graffiti/ui/Popover";
import { ColorPicker, useMantineTheme } from "@mantine/core";
import { PlusIcon } from "@phosphor-icons/react";

/** Theme palettes offered as swatches, in rainbow order; greys stay out of the way. */
const PALETTE_ORDER = [
  "red",
  "orange",
  "yellow",
  "lime",
  "green",
  "teal",
  "cyan",
  "blue",
  "indigo",
  "violet",
  "grape",
  "pink",
];

interface ThemeColorPickerProps {
  /** A hex color, or null for "follow the text color". */
  value: string | null;
  onChange: (value: string | null) => void;
}

/**
 * Picks a color from the theme first: the primary color and the palette as one row of
 * swatches, plus "Default" (the text color). The last swatch opens a full picker for any other.
 */
export function ThemeColorPicker({ value, onChange }: ThemeColorPickerProps) {
  const theme = useMantineTheme();
  const shade =
    typeof theme.primaryShade === "number" ? theme.primaryShade : theme.primaryShade.light;
  const names = [
    theme.primaryColor,
    ...PALETTE_ORDER.filter((name) => name !== theme.primaryColor),
  ];
  const swatches = names.flatMap((name) => {
    const color = theme.colors[name]?.[shade];
    return color ? [{ value: color, label: name }] : [];
  });
  const current = value?.toLowerCase() ?? null;

  const isCustom =
    current !== null && !swatches.some(({ value: color }) => color.toLowerCase() === current);

  return (
    <ColorSwatchPicker
      label="Color"
      value={value}
      onChange={onChange}
      swatches={[
        {
          value: null,
          label: "Default (text color)",
          // The text color, half and half, so it reads as automatic.
          background:
            "linear-gradient(135deg, var(--mantine-color-text) 50%, var(--mantine-color-body) 50%)",
        },
        ...swatches,
      ]}
      end={
        <Popover label="Custom color" position="bottom-end" shadow="md" withinPortal={false}>
          <Popover.Target>
            <ColorSwatchButton
              label={isCustom && value ? value : "Custom color"}
              color={isCustom ? value : null}
              picked={isCustom}
            >
              <PlusIcon size={12} weight="bold" />
            </ColorSwatchButton>
          </Popover.Target>
          <Popover.Dropdown>
            <ColorPicker
              format="hex"
              size="sm"
              value={value ?? ""}
              onChange={(next) => onChange(next || null)}
            />
          </Popover.Dropdown>
        </Popover>
      }
    />
  );
}
