import { Group, NumberInput, SegmentedControl, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";

export type MoneyPeriod = "year" | "month";

type MoneyInputProps = {
  name?: string;
  label: string;
  description?: ReactNode;
  error?: ReactNode;
  /** A string while it's empty or half typed, as Mantine's `NumberInput` gives it. */
  value: number | string;
  onChange: (value: number | string) => void;
  /** What the amount is for. With it, a switch sits under the box, beside the same cost the other way. */
  period?: MoneyPeriod;
  onPeriodChange?: (period: MoneyPeriod) => void;
};

/** An amount in dollars, on its own or for a year or a month. */
export const MoneyInput = ({
  name,
  label,
  description,
  error,
  value,
  onChange,
  period,
  onPeriodChange,
}: MoneyInputProps) => (
  <Stack gap={8}>
    <NumberInput
      name={name}
      label={label}
      description={description}
      error={error}
      leftSection="$"
      thousandSeparator=","
      decimalScale={2}
      min={0}
      hideControls
      value={value}
      onChange={onChange}
    />
    {period && (
      <Group gap="xs">
        <SegmentedControl<MoneyPeriod>
          size="xs"
          aria-label={`${label} is for`}
          data={[
            { value: "year", label: "A year" },
            { value: "month", label: "A month" },
          ]}
          value={period}
          onChange={onPeriodChange}
        />
        {Number(value) > 0 && (
          <Text size="xs" c="dimmed">
            {formatOtherPeriod(Number(value), period)}
          </Text>
        )}
      </Group>
    )}
  </Stack>
);

const formatOtherPeriod = (amount: number, period: MoneyPeriod) =>
  period === "year"
    ? `$${Math.round(amount / 12).toLocaleString("en-US")} a month`
    : `$${(amount * 12).toLocaleString("en-US")} a year`;
