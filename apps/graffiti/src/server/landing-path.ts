import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";

import { getVisibleTools } from "../tools/registry";

/**
 * Where `/` sends a signed-in person: the first tool their role may see. Without a membership there is nothing to
 * open, so they go to the page that shows invitations waiting for them.
 */
export const getLandingPath = (role: TeamMemberRole | null) =>
  getVisibleTools(role).at(0)?.href ?? "/settings/teams";
