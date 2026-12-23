import { createContext } from "react";

import type { Action } from "./actions.ts";

/**
 * What an app adds to the right-click menu of everything an anchor names (every `Section`, and a
 * heading on its own), after Copy link to section: each anchor and the name its menu goes under.
 * Set it once around the app with `AnchorActions`.
 */
export type AnchorActionsFor = (anchor: string, label: string | undefined) => ReadonlyArray<Action>;

export const AnchorActionsContext = createContext<AnchorActionsFor | null>(null);
