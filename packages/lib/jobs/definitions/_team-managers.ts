import type { teamMembers } from "@graffiti/db/schema";
import { inArray } from "drizzle-orm";

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "../../constants/teams";

/**
 * Limits a team member query to the members who manage the team.
 */
export const isTeamManager = (role: typeof teamMembers.role) => {
  return inArray(role, TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"]);
};
