import type {
  TEnvelopeExpirationDurationPeriod,
  TEnvelopeExpirationPeriod,
} from "@graffiti/shared/constants/envelope-expiration.ts";
import { ZEnvelopeExpirationDurationPeriod } from "@graffiti/shared/constants/envelope-expiration.ts";
import { Select, TextInput } from "@mantine/core";

import classes from "./duration-picker.module.css";

type ExpirationMode = "duration" | "disabled" | "inherit";

const getMode = (value: TEnvelopeExpirationPeriod | null | undefined): ExpirationMode => {
  if (!value) {
    return "inherit";
  }

  if ("disabled" in value) {
    return "disabled";
  }

  return "duration";
};

const getAmount = (value: TEnvelopeExpirationPeriod | null | undefined): number => {
  if (value && "amount" in value) {
    return value.amount;
  }

  return 1;
};

const getUnit = (
  value: TEnvelopeExpirationPeriod | null | undefined,
): TEnvelopeExpirationDurationPeriod["unit"] => {
  if (value && "unit" in value) {
    return value.unit;
  }

  return "month";
};

export type ExpirationPeriodPickerProps = {
  value: TEnvelopeExpirationPeriod | null | undefined;
  onChange: (value: TEnvelopeExpirationPeriod | null) => void;
  disabled?: boolean;
  inheritLabel?: string;
};

export const ExpirationPeriodPicker = ({
  value,
  onChange,
  disabled = false,
  inheritLabel,
}: ExpirationPeriodPickerProps) => {
  const mode = getMode(value);
  const amount = getAmount(value);
  const unit = getUnit(value);

  const onModeChange = (newMode: string) => {
    if (newMode === "inherit") {
      onChange(null);
      return;
    }

    if (newMode === "disabled") {
      onChange({ disabled: true });
      return;
    }

    onChange({ unit, amount });
  };

  const onAmountChange = (newAmount: number) => {
    const clamped = Math.max(1, Math.floor(newAmount));

    onChange({ unit, amount: clamped });
  };

  const onUnitChange = (newUnit: string) => {
    onChange({ unit: ZEnvelopeExpirationDurationPeriod.shape.unit.parse(newUnit), amount });
  };

  return (
    <div className={classes.stack}>
      <Select
        aria-label="Expiration mode"
        value={mode}
        onChange={(newMode) => newMode && onModeChange(newMode)}
        disabled={disabled}
        allowDeselect={false}
        data={[
          { value: "duration", label: "Custom duration" },
          { value: "disabled", label: "Never expires" },
          ...(inheritLabel === undefined ? [] : [{ value: "inherit", label: inheritLabel }]),
        ]}
        data-testid="envelope-expiration-mode"
      />

      {mode === "duration" && (
        <div className={classes.row}>
          <TextInput
            type="number"
            min={1}
            aria-label="Expiration amount"
            classNames={{ input: classes.amount }}
            data-testid="envelope-expiration-amount"
            value={amount}
            onChange={(e) => onAmountChange(Number(e.target.value))}
            disabled={disabled}
          />

          <Select
            aria-label="Expiration unit"
            value={unit}
            onChange={(newUnit) => newUnit && onUnitChange(newUnit)}
            disabled={disabled}
            allowDeselect={false}
            data={[
              { value: "day", label: amount === 1 ? "Day" : "Days" },
              { value: "week", label: amount === 1 ? "Week" : "Weeks" },
              { value: "month", label: amount === 1 ? "Month" : "Months" },
              { value: "year", label: amount === 1 ? "Year" : "Years" },
            ]}
            className={classes.unit}
            data-testid="envelope-expiration-unit"
          />
        </div>
      )}
    </div>
  );
};
