import { Group, SegmentedControl, Text } from "@mantine/core";
import { UserIcon, UsersThreeIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import classes from "./SettingsSwitch.module.css";

export type SettingsScope = "you" | "team";

type SettingsSwitchProps = {
  value: SettingsScope;
  onChange: (scope: SettingsScope) => void;
  /** Who else sees the estate's, shown under the switch while it's on them. */
  note?: string;
};

/**
 * Switches between a person's own settings and the estate's, as the `top` of a `SettingsLayout`. Show it only
 * to someone who may open both.
 */
export const SettingsSwitch = ({ value, onChange, note }: SettingsSwitchProps) => (
  <div className={classes.switch}>
    <SegmentedControl<SettingsScope>
      className={classes.control}
      fullWidth
      aria-label="Whose settings"
      data={SCOPES.map(({ value: scope, label, icon: ScopeIcon }) => ({
        value: scope,
        label: (
          <Group gap={6} wrap="nowrap" justify="center">
            <ScopeIcon size={16} weight={scope === value ? "fill" : "regular"} aria-hidden />
            <span>{label}</span>
          </Group>
        ),
      }))}
      value={value}
      onChange={onChange}
    />
    {value === "team" && note && (
      <Text size="xs" c="dimmed" className={classes.note}>
        {note}
      </Text>
    )}
  </div>
);

const SCOPES: Array<{ value: SettingsScope; label: string; icon: Icon }> = [
  { value: "you", label: "You", icon: UserIcon },
  { value: "team", label: "Estate", icon: UsersThreeIcon },
];
