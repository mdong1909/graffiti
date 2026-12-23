import type {
  TEnvelopeReminderDurationPeriod,
  TEnvelopeReminderPeriod,
  TEnvelopeReminderSettings,
} from "@graffiti/shared/constants/envelope-reminder.ts";
import { ZEnvelopeReminderDurationPeriod } from "@graffiti/shared/constants/envelope-reminder.ts";
import { Input, Select, TextInput } from "@mantine/core";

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
      <Select
        aria-label="Reminder mode"
        value={mode}
        onChange={(newMode) => newMode && onModeChange(newMode)}
        disabled={disabled}
        allowDeselect={false}
        data={[
          { value: "enabled", label: "Enabled" },
          { value: "disabled", label: "No reminders" },
          ...(inheritLabel === undefined ? [] : [{ value: "inherit", label: inheritLabel }]),
        ]}
        data-testid="reminder-mode-select"
      />

      {mode === "enabled" && (
        <div className={classes.stackLoose}>
          <div className={classes.stack}>
            <Input.Label className={classes.label}>Send first reminder after</Input.Label>

            <div className={classes.row}>
              <TextInput
                type="number"
                min={1}
                aria-label="First reminder amount"
                classNames={{ input: classes.amount }}
                value={sendAfterAmount}
                onChange={(e) => updateSendAfter({ amount: Number(e.target.value) })}
                disabled={disabled}
                data-testid="reminder-send-after-amount"
              />

              <UnitSelect
                label="First reminder unit"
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
            <Input.Label className={classes.label}>Then repeat every</Input.Label>

            <Select
              aria-label="Repeat mode"
              value={repeatMode}
              onChange={(newMode) => newMode && onRepeatModeChange(newMode)}
              disabled={disabled}
              allowDeselect={false}
              data={[
                { value: "enabled", label: "Custom interval" },
                { value: "disabled", label: "Don't repeat" },
              ]}
              data-testid="reminder-repeat-mode-select"
            />

            {repeatMode === "enabled" && (
              <div className={classes.row}>
                <TextInput
                  type="number"
                  min={1}
                  aria-label="Repeat amount"
                  classNames={{ input: classes.amount }}
                  value={repeatEveryAmount}
                  onChange={(e) => updateRepeatEvery({ amount: Number(e.target.value) })}
                  disabled={disabled}
                  data-testid="reminder-repeat-amount"
                />

                <UnitSelect
                  label="Repeat unit"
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
  label,
  value,
  amount,
  onChange,
  disabled,
  testId,
}: {
  label: string;
  value: string;
  amount: number;
  onChange: (value: string) => void;
  disabled: boolean;
  testId: string;
}) => (
  <Select
    aria-label={label}
    value={value}
    onChange={(unit) => unit && onChange(unit)}
    disabled={disabled}
    allowDeselect={false}
    data={[
      { value: "day", label: amount === 1 ? "Day" : "Days" },
      { value: "week", label: amount === 1 ? "Week" : "Weeks" },
      { value: "month", label: amount === 1 ? "Month" : "Months" },
    ]}
    className={classes.unit}
    data-testid={testId}
  />
);
