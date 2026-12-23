import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { SavedSettingsRow } from "@graffiti/ui/SavedSettingsRow";
import { useState } from "react";

import { NOW } from "../events";
import { VIEWER } from "./people";
import { SettingControl } from "./setting-control";
import type { Setting, SettingChange, SettingValue } from "./settings";
import { formatSettingValue } from "./settings";

/** A setting that says its value, who changed it and when, and is changed and saved on its own. */
export const SavedSetting = ({ setting }: { setting: Setting }) => {
  const [value, setValue] = useState(setting.initial);
  const [change, setChange] = useState<SettingChange | null>(setting.changed ?? null);

  return (
    <SavedSettingsRow<SettingValue>
      label={setting.label}
      description={setting.description}
      value={value}
      format={(shown) => formatSettingValue(setting, shown)}
      standard={setting.standard ?? undefined}
      changed={change && `Changed by ${change.by} on ${formatDate(change.at)}.`}
      renderControl={(control) => <SettingControl setting={setting} {...control} />}
      onSave={async (next) => {
        setValue(next);
        setChange({ by: VIEWER, at: NOW });
      }}
    />
  );
};
