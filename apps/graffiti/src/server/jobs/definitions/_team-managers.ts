import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { and, inArray } from "drizzle-orm";

import type { teamMembers } from "../../../../db/schema/index";
import { isActiveMember } from "../../team/active-member";

/**
 * Limits a team member query to the members who manage the team.
 */
export const isTeamManager = (member: Pick<typeof teamMembers, "role" | "endedAt">) => {
  return and(
    inArray(member.role, TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"]),
    isActiveMember(member),
  );
};
