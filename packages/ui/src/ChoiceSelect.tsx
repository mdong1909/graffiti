import { choiceFor } from "@graffiti/shared/choice.ts";
import type { ChoiceOption } from "@graffiti/shared/choice.ts";
import { Select } from "@mantine/core";
import type { CSSProperties, ReactNode } from "react";

import { ChoiceField } from "./ChoiceField.tsx";

/** `ChoiceSelect`'s options, flat or in groups. */
export type ChoiceSelectOptions<T extends string> = ReadonlyArray<
  ChoiceOption<T> | { group: string; items: ReadonlyArray<ChoiceOption<T>> }
>;

/**
 * A select whose list draws each option as what it gives: a font in itself, a size at its size,
 * a color theme's dots. Use it over `ChoiceSegments` for five options or more. Its label marks a
 * change from `resetTo` and offers to put it back (`ChoiceField`).
 */
export function ChoiceSelect<T extends string>({
  label,
  value,
  onChange,
  resetTo,
  options,
  preview,
  leftSection,
  inputStyle,
  listWidth,
}: {
  label: string;
  value: T;
  onChange: (next: T) => void;
  /** The default, which the reset puts back. */
  resetTo: T;
  options: ChoiceSelectOptions<T>;
  /** Draws an option in the list. */
  preview: (option: ChoiceOption<T>) => ReactNode;
  /** Drawn in the field before the picked option's name, like its color dots. */
  leftSection?: ReactNode | undefined;
  /** Draws the picked option's name as what it gives, like in its font. */
  inputStyle?: CSSProperties | undefined;
  /** A list wider than the field, aligned to its end, for previews that need the room. */
  listWidth?: number | undefined;
}) {
  const flat = options.flatMap((option) => ("group" in option ? option.items : [option]));
  return (
    <ChoiceField
      label={label}
      changed={value !== resetTo}
      resetLabel={flat.find((option) => option.value === resetTo)?.label}
      onReset={() => onChange(resetTo)}
    >
      <Select
        size="xs"
        aria-label={label}
        data={options.map((option) =>
          "group" in option ? { group: option.group, items: [...option.items] } : option,
        )}
        value={value}
        onChange={(next) => {
          const picked = choiceFor(flat, next);
          if (picked) {
            onChange(picked);
          }
        }}
        renderOption={({ option }) => {
          const found = flat.find((each) => each.value === option.value);
          return found ? preview(found) : option.label;
        }}
        leftSection={leftSection}
        leftSectionWidth={leftSection ? 44 : undefined}
        styles={{ input: inputStyle ?? {} }}
        allowDeselect={false}
        comboboxProps={listWidth ? { width: listWidth, position: "bottom-end" } : {}}
      />
    </ChoiceField>
  );
}
