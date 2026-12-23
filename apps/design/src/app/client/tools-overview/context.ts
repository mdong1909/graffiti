import { createContext, useContext } from "react";

import type { SidebarPrefs } from "../sidebar/prefs.ts";

interface ToolsContext {
  /** The user's pinned and recent tools, or null outside the Shell. */
  prefs: SidebarPrefs | null;
}

/** What the Shell knows about tools, for whatever lists them (search, the homepage). */
export const ToolsContext = createContext<ToolsContext>({ prefs: null });

export function useToolsContext(): ToolsContext {
  return useContext(ToolsContext);
}
