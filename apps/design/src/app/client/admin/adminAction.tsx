import type { EntityPageAction } from "@graffiti/shell/layouts/index.ts";

import { AdminMark } from "./AdminMark.tsx";

/**
 * An action on an `EntityPage` that only admins see, on someone else's thing: the admin shield as
 * its button's mark, with `audit` as its tip, as `AdminButton` has them.
 */
export function adminAction(action: EntityPageAction, audit: string): EntityPageAction {
  return { ...action, mark: <AdminMark size={14} />, audit: `Admin: ${audit}` };
}
