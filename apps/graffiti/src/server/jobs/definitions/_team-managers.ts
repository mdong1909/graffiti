import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { inArray } from "drizzle-orm";

import type { teamMembers } from "../../../../db/schema/index";

/**
 * Limits a team member query to the members who manage the team.
 */
export const isTeamManager = (role: typeof teamMembers.role) => {
  return inArray(role, TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"]);
};
