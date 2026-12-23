import { choiceFor } from "@graffiti/shared/choice.ts";
import { Group, SegmentedControl, Stack } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import type { CSSProperties, ReactNode } from "react";

import { ChoiceField } from "./ChoiceField.tsx";

/** One of `ChoiceSegments`' options: its name, with an icon or a sample of what it does. */
export type ChoiceSegment<T extends string> = {
  value: T;
  label: string;
  icon?: Icon | undefined;
  sample?: ReactNode | undefined;
  /** Draws the name as what it does: at a text size, in tabular figures. */
  labelStyle?: CSSProperties | undefined;
};

/**
 * A segmented control whose options are drawn as what they do: a text size at its size, a
 * density beside rows at its spacing. Its label marks a change from `resetTo` and offers to put
 * it back (`ChoiceField`).
 */
export function ChoiceSegments<T extends string>({
  label,
  value,
  onChange,
  resetTo,
  options,
  stacked = false,
}: {
  label: string;
  value: T;
  onChange: (next: T) => void;
  /** The default, which the reset puts back. */
  resetTo: T;
  options: ReadonlyArray<ChoiceSegment<T>>;
  /** The sample over the name rather than beside it, for a sample too wide to sit beside. */
  stacked?: boolean | undefined;
}) {
  return (
    <ChoiceField
      label={label}
      changed={value !== resetTo}
      resetLabel={options.find((option) => option.value === resetTo)?.label}
      onReset={() => onChange(resetTo)}
    >
      <SegmentedControl
        fullWidth
        size="xs"
        aria-label={label}
        value={value}
        data={options.map((option) => {
          const name = <span style={option.labelStyle}>{option.label}</span>;
          return {
            value: option.value,
            label: stacked ? (
              <Stack gap={4} align="center" py={4}>
                {option.sample}
                {name}
              </Stack>
            ) : (
              <Group gap={6} justify="center" wrap="nowrap">
                {option.icon && <option.icon size={14} aria-hidden />}
                {option.sample}
                {name}
              </Group>
            ),
          };
        })}
        onChange={(next) => {
          const picked = choiceFor(options, next);
          if (picked) {
            onChange(picked);
          }
        }}
      />
    </ChoiceField>
  );
}
