// @ts-nocheck -- it reads records, and there is no server to type them yet

import { NO_HIDDEN_TOOLS } from "../shared/hidden-tools.ts";
import type { HiddenTools } from "../shared/hidden-tools.ts";
import { useSharedData } from "./useSharedData.ts";

/** The tools admins hid (`tools.hidden`), as the page brought them. */
export function useHiddenTools(): HiddenTools {
  return useSharedData()?.hiddenTools ?? NO_HIDDEN_TOOLS;
}
