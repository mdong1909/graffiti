import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { and, asc, eq, inArray, isNull, ne, notInArray, or, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { issues, estateGlobalSettings, estateMembers, estates } from "../../../db/schema/index";
import { isActiveMember } from "../../server/team/active-member";
import { tellOfInherited } from "./tell.server";

/**
 * Who gets an issue nobody was picked for: the member in the estate's settings, or while there is none, the agent who
 * has been a member the longest. Without agents it is the estate's owner, whose account can't be switched off.
 */
export const findDefaultOwner = async (
  tx: Pick<Tx, "select">,
  estateId: number,
  leavingUserIds: ReadonlyArray<number> = [],
) => {
  const [member] = await tx
    .select({
      userId: estateMembers.userId,
    })
    .from(estateMembers)
    .innerJoin(estates, eq(estates.id, estateMembers.estateId))
    .innerJoin(estateGlobalSettings, eq(estateGlobalSettings.id, estates.estateGlobalSettingsId))
    .where(
      and(
        eq(estateMembers.estateId, estateId),
        or(
          eq(estateMembers.userId, estateGlobalSettings.issueOwnerId),
          eq(estateMembers.role, EstateMemberRole.AGENT),
        ),
        isActiveMember(estateMembers),
        // Most issues are none of a contractor's business.
        isNull(estateMembers.vendorId),
        notInArray(estateMembers.userId, [...leavingUserIds]),
      ),
    )
    .orderBy(
      sql`(${estateGlobalSettings.issueOwnerId} is not distinct from ${estateMembers.userId}) desc`,
      asc(estateMembers.createdAt),
      asc(estateMembers.userId),
    )
    .limit(1);

  if (member) {
    return member.userId;
  }

  const [team] = await tx
    .select({
      userId: estates.ownerUserId,
    })
    .from(estates)
    .where(eq(estates.id, estateId));

  return team.userId;
};

/** Gives the unfinished issues of people who are leaving to whoever gets new ones. Hold the team's lock. */
export const moveOpenIssues = async (
  tx: Tx,
  { estateId, userIds }: { estateId: number; userIds: Array<number> },
) => {
  const moved = await tx
    .update(issues)
    .set({
      ownerId: await findDefaultOwner(tx, estateId, userIds),
    })
    .where(
      and(
        eq(issues.estateId, estateId),
        inArray(issues.ownerId, userIds),
        ne(issues.status, "DONE"),
      ),
    )
    .returning();

  await tellOfInherited(tx, moved);
};
