import "@mantine/core/styles/Chip.layer.css";
import { getLastDay } from "@graffiti/shared/utils/last-day.ts";
import { Chip, Group, Input, Text, TextInput } from "@mantine/core";

import classes from "./DateRangeInput.module.css";

/** Days as `YYYY-MM-DD`, or empty. */
export type DateRange = {
  start: string;
  end: string;
};

type DateRangeInputProps = {
  /** The first day's field name; the last day's is `${name}End`. */
  name?: string;
  label: string;
  /** Shown in place of the field's own check that the days are in order. */
  error?: string;
  value: DateRange;
  onChange: (value: DateRange) => void;
  /** Usual lengths, which set the last day from the first. */
  terms?: ReadonlyArray<{ months: number; label: string }>;
};

/** A first and a last day, with the usual lengths to click. */
export const DateRangeInput = ({
  name,
  label,
  error = "",
  value,
  onChange,
  terms = [],
}: DateRangeInputProps) => {
  const { start, end } = value;
  const isBackwards = start !== "" && end !== "" && end < start;

  return (
    <Input.Wrapper
      label={label}
      labelElement="div"
      error={error || (isBackwards && "The last day is before the first")}
    >
      <div className={classes.range} role="group" aria-label={label}>
        <TextInput
          type="date"
          name={name}
          aria-label="First day"
          error={error !== ""}
          value={start}
          onChange={(event) => onChange({ start: event.currentTarget.value, end })}
        />
        <Text size="sm" c="dimmed">
          to
        </Text>
        <TextInput
          type="date"
          name={name && `${name}End`}
          aria-label="Last day"
          error={error !== "" || isBackwards}
          value={end}
          onChange={(event) => onChange({ start, end: event.currentTarget.value })}
        />
      </div>
      {terms.length > 0 && (
        <Group gap={6} my={8}>
          {terms.map((term) => (
            <Chip
              key={term.months}
              size="xs"
              variant="light"
              disabled={start === ""}
              checked={start !== "" && end === getLastDay(start, term.months)}
              onChange={() => onChange({ start, end: getLastDay(start, term.months) })}
            >
              {term.label}
            </Chip>
          ))}
        </Group>
      )}
    </Input.Wrapper>
  );
};
