import { and, eq, exists, inArray, isNotNull, ne, not } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { estateMembers, issueFollowers, issues } from "../../../db/schema/index";
import { findDefaultOwner } from "./default-owner.server";
import { tellOfInherited } from "./tell.server";
import { canSeeIssue } from "./visible-issues.server";

/**
 * After fewer people see these issues: whoever no longer does stops following them, and the open ones they own go to
 * whoever gets new ones. Hold the team's lock.
 */
export const dropWhoCantSee = async (
  tx: Tx,
  { estateId, issueIds }: { estateId: number; issueIds: ReadonlyArray<string> },
) => {
  if (issueIds.length === 0) {
    return;
  }

  const isOutsider = (userId: typeof issues.ownerId | typeof issueFollowers.userId) =>
    and(
      eq(estateMembers.estateId, estateId),
      eq(estateMembers.userId, userId),
      isNotNull(estateMembers.vendorId),
    );

  await tx.delete(issueFollowers).where(
    and(
      inArray(issueFollowers.issueId, [...issueIds]),
      exists(
        tx
          .select({
            id: estateMembers.id,
          })
          .from(estateMembers)
          .where(and(isOutsider(issueFollowers.userId), not(canSeeIssue(issueFollowers.issueId)))),
      ),
    ),
  );

  const moved = await tx
    .update(issues)
    .set({
      ownerId: await findDefaultOwner(tx, estateId),
    })
    .where(
      and(
        inArray(issues.id, [...issueIds]),
        ne(issues.status, "DONE"),
        exists(
          tx
            .select({
              id: estateMembers.id,
            })
            .from(estateMembers)
            .where(and(isOutsider(issues.ownerId), not(canSeeIssue(issues.id)))),
        ),
      ),
    )
    .returning();

  await tellOfInherited(tx, moved);
};
