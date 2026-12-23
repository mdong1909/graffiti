import { Checkbox, MultiSelect, Select, Stack, Switch, Textarea, TextInput } from "@mantine/core";

import type { Setting, SettingValue } from "./settings";

import classes from "./setting-control.module.css";

type SettingControlProps = {
  setting: Setting;
  value: SettingValue;
  onChange: (value: SettingValue) => void;
};

/** The control that changes a setting. Whatever draws it names the setting beside or above it. */
export const SettingControl = ({ setting, value, onChange }: SettingControlProps) => {
  if (setting.kind === "switch") {
    return (
      <Switch
        aria-label={setting.label}
        checked={value === true}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
    );
  }

  if (setting.kind === "choice") {
    return (
      <Select
        className={classes.select}
        aria-label={setting.label}
        data={setting.options}
        value={String(value)}
        allowDeselect={false}
        onChange={(next) => onChange(next ?? value)}
      />
    );
  }

  if (setting.kind === "many") {
    const picked = typeof value === "object" ? [...value] : [];
    // Kept in the options' order, so putting one back leaves nothing to save.
    const onPick = (next: ReadonlyArray<string>) =>
      onChange(setting.options.filter((option) => next.includes(option)));

    return isLongList(setting) ? (
      <Checkbox.Group aria-label={setting.label} value={picked} onChange={onPick}>
        <Stack gap="xs">
          {setting.options.map((option) => (
            <Checkbox key={option} value={option} label={option} />
          ))}
        </Stack>
      </Checkbox.Group>
    ) : (
      <MultiSelect
        className={classes.select}
        aria-label={setting.label}
        data={setting.options}
        value={picked}
        onChange={onPick}
      />
    );
  }

  const Field = setting.kind === "longText" ? Textarea : TextInput;

  return (
    <Field
      aria-label={setting.label}
      placeholder={setting.placeholder}
      value={String(value)}
      onChange={(event) => onChange(event.currentTarget.value)}
    />
  );
};

/** Whether its control needs the page's width, under its name rather than beside it. */
export const isWideSetting = (setting: Setting) =>
  setting.kind === "text" || setting.kind === "longText" || isLongList(setting);

const isLongList = (setting: Setting) => setting.kind === "many" && setting.options.length > 4;
