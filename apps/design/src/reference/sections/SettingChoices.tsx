import { ChoiceField } from "@graffiti/ui/ChoiceField";
import { ChoiceSegments } from "@graffiti/ui/ChoiceSegments";
import { ChoiceSelect } from "@graffiti/ui/ChoiceSelect";
import { ChoiceTiles } from "@graffiti/ui/ChoiceTiles";
import { ResetToDefaults } from "@graffiti/ui/ResetToDefaults";
import { Box, Group, NumberInput, Stack, Text } from "@mantine/core";
import { DesktopIcon, MoonIcon, SunIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Entry, Variant } from "../Reference.tsx";

type Mode = "light" | "dark" | "auto";
type Density = "comfortable" | "compact";
type Size = "11" | "12" | "13" | "14";

const SIZES: ReadonlyArray<{ value: Size; label: string }> = [
  { value: "11", label: "11" },
  { value: "12", label: "12" },
  { value: "13", label: "13" },
  { value: "14", label: "14" },
];

/** A page in light, dark, or split down its diagonal for Auto. */
function ModeSample({ mode }: { mode: Mode }) {
  const light = "linear-gradient(#f4f4f5, #f4f4f5)";
  const dark = "linear-gradient(#1c1c1f, #1c1c1f)";
  const background =
    mode === "auto"
      ? "linear-gradient(135deg, #f4f4f5 50%, #1c1c1f 50%)"
      : mode === "light"
        ? light
        : dark;
  return (
    <Box
      h={44}
      style={{ borderRadius: "calc(var(--mantine-radius-md) - 2px)", background }}
      aria-hidden
    />
  );
}

/** Three rows at a density's spacing. */
function DensitySample({ density }: { density: Density }) {
  return (
    <Stack gap={density === "compact" ? 1.5 : 3.5} w={12} aria-hidden>
      {[0, 1, 2].map((row) => (
        <Box
          key={row}
          h={1.5}
          bg="currentColor"
          style={{ borderRadius: 999, cornerShape: "round" }}
        />
      ))}
    </Stack>
  );
}

/** The shared parts for a settings panel: each setting marks a change and offers to reset it. */
export function SettingChoices() {
  const [mode, setMode] = useState<Mode>("dark");
  const [density, setDensity] = useState<Density>("compact");
  const [size, setSize] = useState<Size>("12");
  const [rows, setRows] = useState(8);
  const changed = mode !== "auto" || density !== "comfortable" || size !== "12";
  return (
    <>
      <Entry
        name="ChoiceField"
        from="@graffiti/ui/ChoiceField"
        purpose="A setting’s label over its control. Changed from its default, it carries the accent dot and a bold label, ends its line with “Reset to” the default’s name, and offers the same in its right-click menu. The mark and label are its state, read down the left edge; the reset ends the line, as actions end a row. The choice components draw one; wrap any other control in one yourself."
        props={[
          ["changed", "whether the value differs from its default"],
          ["resetLabel", "the default’s name, as the reset says it"],
          ["onReset", "puts the default back"],
        ]}
        insteadOf="a label with a reset button placed by hand"
      >
        <Variant label="Changed, around a number input">
          <Box maw={280}>
            <ChoiceField
              label="Rows"
              changed={rows !== 5}
              resetLabel="5"
              onReset={() => setRows(5)}
            >
              <NumberInput
                size="xs"
                min={1}
                max={10}
                value={rows}
                onChange={(next) => setRows(typeof next === "number" ? next : 5)}
                aria-label="Rows"
              />
            </ChoiceField>
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="ChoiceTiles"
        from="@graffiti/ui/ChoiceTiles"
        purpose="Picks one of a few options drawn as small previews of what each gives, like color themes and modes. An option’s detail opens under the grid while it’s picked, joined to its tile."
        props={[
          ["options", "value, label, preview, icon, and detail"],
          ["resetTo", "the default, which its reset puts back"],
          ["columns", "tiles per row, or one count for phones and one from sm up"],
        ]}
        insteadOf="radio cards drawn as previews by hand"
      >
        <Variant label="Changed from Auto">
          <Box maw={320}>
            <ChoiceTiles
              label="Mode"
              value={mode}
              onChange={setMode}
              resetTo="auto"
              columns={3}
              options={[
                {
                  value: "auto",
                  label: "Auto",
                  icon: DesktopIcon,
                  preview: <ModeSample mode="auto" />,
                },
                {
                  value: "light",
                  label: "Light",
                  icon: SunIcon,
                  preview: <ModeSample mode="light" />,
                },
                {
                  value: "dark",
                  label: "Dark",
                  icon: MoonIcon,
                  preview: <ModeSample mode="dark" />,
                },
              ]}
            />
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="ChoiceSegments"
        from="@graffiti/ui/ChoiceSegments"
        purpose="A SegmentedControl whose options are drawn as what they do: a text size at its size, a density beside rows at its spacing."
        props={[
          ["options", "value, label, icon, sample, and labelStyle"],
          ["resetTo", "the default, which its reset puts back"],
          ["stacked", "the sample over the name, for a sample too wide to sit beside it"],
        ]}
        insteadOf="a SegmentedControl with a label and reset added by hand"
      >
        <Variant label="With samples">
          <Box maw={320}>
            <ChoiceSegments
              label="Density"
              value={density}
              onChange={setDensity}
              resetTo="comfortable"
              options={[
                {
                  value: "comfortable",
                  label: "Comfortable",
                  sample: <DensitySample density="comfortable" />,
                },
                { value: "compact", label: "Compact", sample: <DensitySample density="compact" /> },
              ]}
            />
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="ChoiceSelect"
        from="@graffiti/ui/ChoiceSelect"
        purpose="A Select whose list draws each option as what it gives: a font in itself, a size at its size. Use it over ChoiceSegments for five options or more."
        props={[
          ["options", "value and label, flat or in groups"],
          ["preview", "draws an option in the list"],
          ["leftSection, inputStyle", "draw the picked option in the field"],
          ["listWidth", "a list wider than the field, for previews that need the room"],
        ]}
        insteadOf="a Select with renderOption, a label, and a reset added by hand"
      >
        <Variant label="Each size at its size">
          <Box maw={160}>
            <ChoiceSelect
              label="Size"
              value={size}
              onChange={setSize}
              resetTo="12"
              options={SIZES}
              preview={(option) => <Text fz={Number(option.value)}>{option.label}</Text>}
            />
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="ResetToDefaults"
        from="@graffiti/ui/ResetToDefaults"
        purpose="Resets every setting a panel or page holds, beside its close button, drawn only while one differs from its default."
        props={[
          ["changed", "whether any setting differs"],
          ["onReset", "puts every default back"],
        ]}
      >
        <Variant label="With the settings above changed">
          <Group h={24}>
            {changed ? (
              <ResetToDefaults
                changed
                onReset={() => {
                  setMode("auto");
                  setDensity("comfortable");
                  setSize("12");
                }}
              />
            ) : (
              <Text fz="xs" c="dimmed">
                Hidden while every setting is its default.
              </Text>
            )}
          </Group>
        </Variant>
      </Entry>
    </>
  );
}
