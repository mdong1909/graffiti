import { setConfigSource } from "@graffiti/shared/utils/config.ts";
import type { PublicConfig } from "@graffiti/shared/utils/config.ts";

/**
 * Gives the browser's `getConfig()` the public settings the server sent as shared data. The server
 * already reads the full config from `void/env`, so this does nothing there. It runs in the layout
 * before any child renders, so a component never reads an empty config.
 */
export const applyPublicConfig = (config: PublicConfig) => {
  if (typeof window === "undefined") {
    return;
  }

  setConfigSource(() => config);
};
