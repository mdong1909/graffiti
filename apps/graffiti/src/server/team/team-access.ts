import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import type { AnyColumn } from "drizzle-orm";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";
import { memberHasPermission } from "./member-permission";

type TeamAccessOptions = {
  estateId: number | undefined;
  userId: number;
  permission?: Permission;
};

/**
 * Limits a team query to the teams the user is a member of, optionally with a role that holds `permission`. Pass
 * the team table, or the aliased table a relational query hands to its `where` callback. The outer
 * column only appears on the left of `inArray`, because aliased columns lose their alias when
 * nested inside a subquery.
 */
export const buildTeamAccessCondition = (
  team: { id: AnyColumn },
  { estateId, userId, permission }: TeamAccessOptions,
) => {
  return and(
    estateId === undefined ? undefined : eq(team.id, estateId),
    inArray(
      team.id,
      db
        .select({ id: estateMembers.estateId })
        .from(estateMembers)
        .where(
          and(
            eq(estateMembers.userId, userId),
            isActiveMember(estateMembers),
            permission ? memberHasPermission(estateMembers, permission) : undefined,
          ),
        ),
    ),
  );
};
