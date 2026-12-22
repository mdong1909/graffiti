import { getRolesWithPermission } from "@graffiti/shared/constants/permissions.ts";
import { and, inArray } from "drizzle-orm";

import type { teamMembers } from "../../../../db/schema/index";
import { isActiveMember } from "../../team/active-member";

/**
 * Limits a team member query to the members who may manage people.
 */
export const isTeamManager = (member: Pick<typeof teamMembers, "role" | "endedAt">) => {
  return and(inArray(member.role, getRolesWithPermission("people.manage")), isActiveMember(member));
};
