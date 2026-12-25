import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { SavedSettingsRow } from "@graffiti/ui/SavedSettingsRow";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { useState } from "react";

import { VIEWER } from "./people";
import { SettingControl } from "./setting-control";
import type { Setting, SettingChange, SettingValue } from "./settings";
import { formatSettingValue } from "./settings";

/** The moment the sketches are drawn at, so they look the same whenever they're opened. */
const NOW = new Date("2026-12-23T15:10:00+08:00");

/** A setting that says its value, who changed it and when, and is changed and saved on its own. */
export const SavedSetting = ({ setting }: { setting: Setting }) => {
  const { timeZone } = useTimeClock();
  const [value, setValue] = useState(setting.initial);
  const [change, setChange] = useState<SettingChange | null>(setting.changed ?? null);

  return (
    <SavedSettingsRow<SettingValue>
      label={setting.label}
      description={setting.description}
      value={value}
      format={(shown) => formatSettingValue(setting, shown)}
      standard={setting.standard ?? undefined}
      changed={change && `Changed by ${change.by} on ${formatDate(change.at, { timeZone })}.`}
      renderControl={(control) => <SettingControl setting={setting} {...control} />}
      onSave={async (next) => {
        setValue(next);
        setChange({ by: VIEWER, at: NOW });
      }}
    />
  );
};
