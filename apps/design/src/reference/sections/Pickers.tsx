import { ColorSwatchButton, ColorSwatchPicker } from "@graffiti/ui/ColorSwatchPicker";
import { Combobox, InputBase, MultiSelect, Select, Stack, Text, useCombobox } from "@mantine/core";
import { PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const TEAMS = ["Example Team", "Another Team", "Sample Team", "Placeholder Team", "Demo Team"];

/** Picking one or more from a list. */
export function Pickers() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Pickers"
        description="Picking one or more from a list too long to show at once."
        entries={["Select", "MultiSelect", "Combobox", "ColorSwatchPicker"]}
      />

      <Entry
        name="Select"
        from="@mantine/core"
        purpose="Picks one of five or more. Fewer, short options are a SegmentedControl, and two to four that decide what a form is are ChoiceCards."
        props={[
          ["data", "value and label pairs"],
          ["allowDeselect", "false when one must be picked"],
          ["clearable", "when none is a choice"],
          ["comboboxProps", "withinPortal inside a modal"],
        ]}
        insteadOf="NativeSelect, or a Menu of options"
      >
        <Variant label="One picked">
          <Select
            label="Resolution"
            data={["Done", "Won’t do", "Duplicate", "Cannot reproduce", "Obsolete"]}
            defaultValue="Done"
            allowDeselect={false}
          />
        </Variant>
        <Variant label="Clearable, none picked">
          <Select
            label="When"
            placeholder="Any time"
            clearable
            data={["Last hour", "Last day", "Last week", "Last month", "Last year"]}
          />
        </Variant>
      </Entry>

      <Entry
        name="MultiSelect"
        from="@mantine/core"
        purpose="Picks any number from a long list, each picked one shown as a pill in the field. A few sources or kinds to narrow a list by go in ListFilters instead."
        props={[
          ["data", "value and label pairs"],
          ["searchable", "past ten or so"],
        ]}
      >
        <Variant label="Two picked">
          <MultiSelect
            label="Teams"
            data={TEAMS}
            defaultValue={["Example Team", "Sample Team"]}
            searchable
          />
        </Variant>
      </Entry>

      <Entry
        name="Combobox"
        from="@mantine/core"
        purpose="What Select is built on, for a picker Select can’t draw: options of your own, groups, or a search that does more than filter, like the header’s search."
        props={[
          ["store", "from useCombobox"],
          ["onOptionSubmit", "what picking an option does"],
        ]}
        insteadOf="a Popover with a list of buttons and keyboard handling of its own"
      >
        <Variant label="Searchable, with a line per option">
          <TeamCombobox />
        </Variant>
      </Entry>

      <Entry
        name="ColorSwatchPicker"
        from="@graffiti/ui/ColorSwatchPicker"
        purpose="Picks a color from round swatches, as radios: each names itself in a tooltip and the picked one carries a check. A choice that isn’t a color (a default) passes a value of null and a background to draw. ColorSwatchButton, in end, is a swatch that opens a picker for any other color."
        props={[
          ["swatches", "value, label, and an optional background"],
          ["size", "22 inline, 32 in a picker of its own"],
          ["columns", "a grid this many across"],
          ["end", "controls after the swatches"],
        ]}
        insteadOf="round buttons drawn by hand, or a clickable ColorSwatch"
      >
        <Variant label="A row, with a default">
          <SwatchDemo />
        </Variant>
        <Variant label="ColorSwatchButton in end, for any other color">
          <SwatchDemo custom />
        </Variant>
      </Entry>
    </Stack>
  );
}

/** The custom color `SwatchDemo`'s `ColorSwatchButton` picks, standing in for a color picker. */
const CUSTOM_SWATCH = "var(--mantine-color-violet-6)";

function SwatchDemo({ custom = false }: { custom?: boolean }) {
  const [value, setValue] = useState<string | null>("var(--mantine-color-teal-6)");
  const isCustom = value === CUSTOM_SWATCH;
  return (
    <ColorSwatchPicker
      label="Color"
      value={value}
      onChange={setValue}
      end={
        custom && (
          <ColorSwatchButton
            label={isCustom ? "Violet" : "Custom color"}
            color={isCustom ? value : null}
            picked={isCustom}
            onClick={() => setValue(CUSTOM_SWATCH)}
          >
            <PlusIcon size={12} weight="bold" />
          </ColorSwatchButton>
        )
      }
      swatches={[
        {
          value: null,
          label: "Default",
          background:
            "linear-gradient(135deg, var(--mantine-color-text) 50%, var(--mantine-color-body) 50%)",
        },
        ...["red", "orange", "green", "teal", "blue", "grape"].map((name) => ({
          value: `var(--mantine-color-${name}-6)`,
          label: name,
        })),
      ]}
    />
  );
}

function TeamCombobox() {
  const combobox = useCombobox({ onDropdownClose: () => combobox.resetSelectedOption() });
  const [value, setValue] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const matches = TEAMS.filter((team) => team.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <Combobox
      store={combobox}
      onOptionSubmit={(picked) => {
        setValue(picked);
        setSearch(picked);
        combobox.closeDropdown();
      }}
    >
      <Combobox.Target>
        <InputBase
          label="Team"
          placeholder="Find a team"
          value={search}
          onChange={(event) => {
            setSearch(event.currentTarget.value);
            combobox.openDropdown();
            combobox.updateSelectedOptionIndex();
          }}
          onClick={() => combobox.openDropdown()}
          onFocus={() => combobox.openDropdown()}
          onBlur={() => {
            combobox.closeDropdown();
            setSearch(value ?? "");
          }}
        />
      </Combobox.Target>
      <Combobox.Dropdown>
        <Combobox.Options>
          {matches.length === 0 ? (
            <Combobox.Empty>No team named “{search}”</Combobox.Empty>
          ) : (
            matches.map((team) => (
              <Combobox.Option key={team} value={team}>
                <Text size="sm">{team}</Text>
                <Text size="xs" c="dimmed">
                  example.com/{team.toLowerCase().replaceAll(" ", "-")}
                </Text>
              </Combobox.Option>
            ))
          )}
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  );
}
