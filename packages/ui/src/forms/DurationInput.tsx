import { Input, NumberInput, SegmentedControl, Stack, Text } from "@mantine/core";
import { useState } from "react";
import type { ReactNode } from "react";

type DurationInputProps = {
  name?: string;
  label: string;
  description?: ReactNode;
  error?: ReactNode;
  /** In days. A string while it's empty or half typed, as Mantine's `NumberInput` gives it. */
  value: number | string;
  onChange: (days: number | string) => void;
  /** The usual lengths. "Other" comes after them, for any number of days. */
  choices: ReadonlyArray<{ days: number; label: string }>;
  max?: number;
};

/** A length of time in days: the usual ones to click, and a box for any other. */
export const DurationInput = ({
  name,
  label,
  description,
  error,
  value,
  onChange,
  choices,
  max,
}: DurationInputProps) => {
  const [hasPickedOther, setHasPickedOther] = useState(false);
  const isOther = hasPickedOther || !choices.some((choice) => choice.days === value);

  return (
    <Input.Wrapper label={label} description={description} error={error} labelElement="div">
      <Stack gap={8} my={6}>
        <SegmentedControl
          fullWidth
          aria-label={label}
          data={[
            ...choices.map((choice) => ({ value: String(choice.days), label: choice.label })),
            { value: OTHER, label: "Other" },
          ]}
          value={isOther ? OTHER : String(value)}
          onChange={(next) => {
            setHasPickedOther(next === OTHER);

            if (next !== OTHER) {
              onChange(Number(next));
            }
          }}
        />
        {isOther && (
          <NumberInput
            name={name}
            aria-label={`${label}, in days`}
            min={1}
            max={max}
            error={Boolean(error)}
            rightSection={
              <Text size="sm" c="dimmed">
                days
              </Text>
            }
            rightSectionWidth={56}
            hideControls
            value={value}
            onChange={onChange}
          />
        )}
      </Stack>
    </Input.Wrapper>
  );
};

const OTHER = "other";
