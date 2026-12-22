import type {
  TEnvelopeExpirationDurationPeriod,
  TEnvelopeExpirationPeriod,
} from "@graffiti/shared/constants/envelope-expiration.ts";
import { ZEnvelopeExpirationDurationPeriod } from "@graffiti/shared/constants/envelope-expiration.ts";
import { Input } from "@graffiti/ui/primitives/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";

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
      <Select value={mode} onValueChange={onModeChange} disabled={disabled}>
        <SelectTrigger data-testid="envelope-expiration-mode">
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="duration">Custom duration</SelectItem>

          <SelectItem value="disabled">Never expires</SelectItem>

          {inheritLabel !== undefined && <SelectItem value="inherit">{inheritLabel}</SelectItem>}
        </SelectContent>
      </Select>

      {mode === "duration" && (
        <div className={classes.row}>
          <Input
            type="number"
            min={1}
            className={classes.amount}
            data-testid="envelope-expiration-amount"
            value={amount}
            onChange={(e) => onAmountChange(Number(e.target.value))}
            disabled={disabled}
          />

          <Select value={unit} onValueChange={onUnitChange} disabled={disabled}>
            <SelectTrigger className={classes.unit} data-testid="envelope-expiration-unit">
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="day">{amount === 1 ? "Day" : "Days"}</SelectItem>
              <SelectItem value="week">{amount === 1 ? "Week" : "Weeks"}</SelectItem>
              <SelectItem value="month">{amount === 1 ? "Month" : "Months"}</SelectItem>
              <SelectItem value="year">{amount === 1 ? "Year" : "Years"}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
};
