import { ActionIcon, SegmentedControl, Stack, Switch, Text } from "@mantine/core";
import { GearSixIcon } from "@phosphor-icons/react";

import { Popover } from "./Popover.tsx";

/** A switch in a section's settings. */
export interface SectionSwitchSetting {
  /** Says what it does when on: "Notify me about new posts". */
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** A short line under the label, when the label alone isn't enough. */
  description?: string | undefined;
}

/** One of a few values, picked from a segmented control: "Rows shown" 3, 5, 8, or 10. */
export interface SectionChoiceSetting {
  /** Names what's chosen: "Rows shown". */
  label: string;
  value: string;
  /** A handful of short choices, all shown at once. */
  choices: ReadonlyArray<{ value: string; label: string }>;
  onChange: (value: string) => void;
  /** A short line under the label, when the label alone isn't enough. */
  description?: string | undefined;
}

/** One setting in a section's settings: a switch, or a choice when it has `choices`. */
export type SectionSetting = SectionSwitchSetting | SectionChoiceSetting;

/**
 * Settings for one section of a page, behind a gear at the end of its heading: a small popover
 * of switches and choices that apply as they change. Put it in the heading's action slot, so
 * every section's settings sit in the same place and look the same. Renders nothing with no
 * settings.
 */
export function SectionSettings({
  label,
  settings,
}: {
  /** What the gear is called when read out: "Wall settings". */
  label: string;
  settings: ReadonlyArray<SectionSetting>;
}) {
  if (settings.length === 0) {
    return null;
  }
  return (
    <Popover label={label} position="bottom-end" shadow="md" withinPortal>
      <Popover.Target>
        <ActionIcon variant="subtle" color="gray" size={24} aria-label={label}>
          <GearSixIcon size={16} />
        </ActionIcon>
      </Popover.Target>
      <Popover.Dropdown p="sm" maw={280}>
        <Stack gap="sm">
          {settings.map((setting) =>
            "choices" in setting ? (
              <SectionChoice key={setting.label} setting={setting} />
            ) : (
              <Switch
                key={setting.label}
                size="sm"
                label={setting.label}
                description={setting.description}
                checked={setting.checked}
                onChange={(event) => setting.onChange(event.currentTarget.checked)}
              />
            ),
          )}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}

function SectionChoice({ setting }: { setting: SectionChoiceSetting }) {
  return (
    <Stack gap={6}>
      <div>
        <Text size="sm">{setting.label}</Text>
        {setting.description && (
          <Text size="xs" c="dimmed">
            {setting.description}
          </Text>
        )}
      </div>
      <SegmentedControl
        size="xs"
        fullWidth
        aria-label={setting.label}
        data={[...setting.choices]}
        value={setting.value}
        onChange={setting.onChange}
      />
    </Stack>
  );
}
