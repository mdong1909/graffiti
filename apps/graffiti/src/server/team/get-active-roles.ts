import { getRolesWithPermission } from "@graffiti/shared/constants/permissions.ts";
import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";

/**
 * The roles a person holds now. None once their membership has ended.
 */
export const getActiveRoles = async (userId: number) => {
  const members = await db
    .select({
      role: teamMembers.role,
    })
    .from(teamMembers)
    .where(and(eq(teamMembers.userId, userId), isActiveMember(teamMembers)));

  return members.map((member) => member.role);
};

export const hasActivePermission = async (userId: number, permission: Permission) => {
  const count = await db.$count(
    teamMembers,
    and(
      eq(teamMembers.userId, userId),
      isActiveMember(teamMembers),
      inArray(teamMembers.role, getRolesWithPermission(permission)),
    ),
  );

  return count > 0;
};
