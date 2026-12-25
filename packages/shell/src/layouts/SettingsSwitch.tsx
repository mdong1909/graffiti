import { Group, SegmentedControl, Text } from "@mantine/core";
import { UserIcon, UsersThreeIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import classes from "./SettingsSwitch.module.css";

export type SettingsScope = "you" | "team";

type SettingsSwitchProps = {
  value: SettingsScope;
  onChange: (scope: SettingsScope) => void;
};

/**
 * Switches between a person's own settings and their team's, as the `top` of a `SettingsLayout`. Show it only
 * to someone who may open both: on the team's, it says that nobody else can.
 */
export const SettingsSwitch = ({ value, onChange }: SettingsSwitchProps) => (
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
    {value === "team" && (
      <Text size="xs" c="dimmed" className={classes.note}>
        This section is only available for admins.
      </Text>
    )}
  </div>
);

const SCOPES: Array<{ value: SettingsScope; label: string; icon: Icon }> = [
  { value: "you", label: "Your", icon: UserIcon },
  { value: "team", label: "Team", icon: UsersThreeIcon },
];
