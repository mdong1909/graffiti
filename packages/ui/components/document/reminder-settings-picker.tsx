import type {
  TEnvelopeReminderDurationPeriod,
  TEnvelopeReminderPeriod,
  TEnvelopeReminderSettings,
} from "@graffiti/shared/constants/envelope-reminder.ts";
import { ZEnvelopeReminderDurationPeriod } from "@graffiti/shared/constants/envelope-reminder.ts";
import { Input } from "@graffiti/ui/primitives/input";
import { Label } from "@graffiti/ui/primitives/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";

import classes from "./duration-picker.module.css";

type ReminderMode = "enabled" | "disabled" | "inherit";

const getMode = (value: TEnvelopeReminderSettings | null | undefined): ReminderMode => {
  if (value === null || value === undefined) {
    return "inherit";
  }

  if ("disabled" in value.sendAfter) {
    return "disabled";
  }

  return "enabled";
};

const getPeriodAmount = (period: TEnvelopeReminderPeriod | undefined): number => {
  if (period && "amount" in period) {
    return period.amount;
  }

  return 1;
};

const getPeriodUnit = (
  period: TEnvelopeReminderPeriod | undefined,
): TEnvelopeReminderDurationPeriod["unit"] => {
  if (period && "unit" in period) {
    return period.unit;
  }

  return "day";
};

export type ReminderSettingsPickerProps = {
  value: TEnvelopeReminderSettings | null | undefined;
  onChange: (value: TEnvelopeReminderSettings | null) => void;
  disabled?: boolean;
  inheritLabel?: string;
};

export const ReminderSettingsPicker = ({
  value,
  onChange,
  disabled = false,
  inheritLabel,
}: ReminderSettingsPickerProps) => {
  const mode = getMode(value);

  const sendAfterAmount = getPeriodAmount(value?.sendAfter);
  const sendAfterUnit = getPeriodUnit(value?.sendAfter);
  const repeatEveryAmount = getPeriodAmount(value?.repeatEvery);
  const repeatEveryUnit = getPeriodUnit(value?.repeatEvery);

  const onModeChange = (newMode: string) => {
    if (newMode === "inherit") {
      onChange(null);
      return;
    }

    if (newMode === "disabled") {
      onChange({
        sendAfter: { disabled: true },
        repeatEvery: { disabled: true },
      });
      return;
    }

    onChange({
      sendAfter: { unit: sendAfterUnit, amount: sendAfterAmount },
      repeatEvery: { unit: repeatEveryUnit, amount: repeatEveryAmount },
    });
  };

  const updateSendAfter = (
    updates: Partial<{ amount: number; unit: TEnvelopeReminderDurationPeriod["unit"] }>,
  ) => {
    const newAmount = Math.max(1, Math.floor(updates.amount ?? sendAfterAmount));
    const newUnit = updates.unit ?? sendAfterUnit;

    onChange({
      sendAfter: { unit: newUnit, amount: newAmount },
      repeatEvery: value?.repeatEvery ?? { unit: repeatEveryUnit, amount: repeatEveryAmount },
    });
  };

  const updateRepeatEvery = (
    updates: Partial<{ amount: number; unit: TEnvelopeReminderDurationPeriod["unit"] }>,
  ) => {
    const newAmount = Math.max(1, Math.floor(updates.amount ?? repeatEveryAmount));
    const newUnit = updates.unit ?? repeatEveryUnit;

    onChange({
      sendAfter: value?.sendAfter ?? { unit: sendAfterUnit, amount: sendAfterAmount },
      repeatEvery: { unit: newUnit, amount: newAmount },
    });
  };

  const onRepeatModeChange = (newMode: string) => {
    if (newMode === "disabled") {
      onChange({
        sendAfter: value?.sendAfter ?? { unit: sendAfterUnit, amount: sendAfterAmount },
        repeatEvery: { disabled: true },
      });
      return;
    }

    onChange({
      sendAfter: value?.sendAfter ?? { unit: sendAfterUnit, amount: sendAfterAmount },
      repeatEvery: { unit: repeatEveryUnit, amount: repeatEveryAmount },
    });
  };

  const repeatMode = value?.repeatEvery && "disabled" in value.repeatEvery ? "disabled" : "enabled";

  return (
    <div className={classes.stackLoose} data-testid="reminder-settings-picker">
      <Select value={mode} onValueChange={onModeChange} disabled={disabled}>
        <SelectTrigger data-testid="reminder-mode-select">
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="enabled">Enabled</SelectItem>

          <SelectItem value="disabled">No reminders</SelectItem>

          {inheritLabel !== undefined && <SelectItem value="inherit">{inheritLabel}</SelectItem>}
        </SelectContent>
      </Select>

      {mode === "enabled" && (
        <div className={classes.stackLoose}>
          <div className={classes.stack}>
            <Label className={classes.label}>Send first reminder after</Label>

            <div className={classes.row}>
              <Input
                type="number"
                min={1}
                className={classes.amount}
                value={sendAfterAmount}
                onChange={(e) => updateSendAfter({ amount: Number(e.target.value) })}
                disabled={disabled}
                data-testid="reminder-send-after-amount"
              />

              <UnitSelect
                value={sendAfterUnit}
                amount={sendAfterAmount}
                onChange={(unit) =>
                  updateSendAfter({
                    unit: ZEnvelopeReminderDurationPeriod.shape.unit.parse(unit),
                  })
                }
                disabled={disabled}
                testId="reminder-send-after-unit"
              />
            </div>
          </div>

          <div className={classes.stack}>
            <Label className={classes.label}>Then repeat every</Label>

            <Select value={repeatMode} onValueChange={onRepeatModeChange} disabled={disabled}>
              <SelectTrigger data-testid="reminder-repeat-mode-select">
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="enabled">Custom interval</SelectItem>

                <SelectItem value="disabled">Don't repeat</SelectItem>
              </SelectContent>
            </Select>

            {repeatMode === "enabled" && (
              <div className={classes.row}>
                <Input
                  type="number"
                  min={1}
                  className={classes.amount}
                  value={repeatEveryAmount}
                  onChange={(e) => updateRepeatEvery({ amount: Number(e.target.value) })}
                  disabled={disabled}
                  data-testid="reminder-repeat-amount"
                />

                <UnitSelect
                  value={repeatEveryUnit}
                  amount={repeatEveryAmount}
                  onChange={(unit) =>
                    updateRepeatEvery({
                      unit: ZEnvelopeReminderDurationPeriod.shape.unit.parse(unit),
                    })
                  }
                  disabled={disabled}
                  testId="reminder-repeat-unit"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const UnitSelect = ({
  value,
  amount,
  onChange,
  disabled,
  testId,
}: {
  value: string;
  amount: number;
  onChange: (value: string) => void;
  disabled: boolean;
  testId: string;
}) => (
  <Select value={value} onValueChange={onChange} disabled={disabled}>
    <SelectTrigger className={classes.unit} data-testid={testId}>
      <SelectValue />
    </SelectTrigger>

    <SelectContent>
      <SelectItem value="day">{amount === 1 ? "Day" : "Days"}</SelectItem>
      <SelectItem value="week">{amount === 1 ? "Week" : "Weeks"}</SelectItem>
      <SelectItem value="month">{amount === 1 ? "Month" : "Months"}</SelectItem>
    </SelectContent>
  </Select>
);
