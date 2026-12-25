import { and } from "drizzle-orm";

import type { teamMembers } from "../../../../db/schema/index";
import { isActiveMember } from "../../team/active-member";
import { memberHasPermission } from "../../team/member-permission";

/**
 * Limits a team member query to the members who may manage people.
 */
export const isTeamManager = (member: Pick<typeof teamMembers, "role" | "isAdmin" | "endedAt">) => {
  return and(memberHasPermission(member, "people.manage"), isActiveMember(member));
};
