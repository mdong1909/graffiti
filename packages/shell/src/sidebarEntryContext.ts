import { createContext } from "react";

/**
 * Whether a `SidebarLink` is drawn in a `SidebarEntry`, which drags as a whole row and shows the
 * name on the rail itself.
 */
export const SidebarEntryContext = createContext(false);
