import { createContext, useContext } from "react";

import type { SettingsPanelOptions } from "./types.ts";

export const SettingsPanelContext = createContext<SettingsPanelOptions | null>(null);

/** What `SettingsPanel` was given, for the rows inside it. */
export function useSettingsPanel(): SettingsPanelOptions {
  const options = useContext(SettingsPanelContext);
  if (!options) {
    throw new Error("Setting rows render inside SettingsPanel.");
  }
  return options;
}
