import { and, asc, eq, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMembers, users } from "../../../db/schema/index";
import { isActiveMember } from "../../server/team/active-member";
import { findDefaultOwner } from "./default-owner.server";

/** Everyone who can have any issue, by name. A contractor can only have one shared with their vendor. */
export const findIssueMembers = async (estateId: number) => {
  const defaultOwnerId = await findDefaultOwner(db, estateId);
  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      avatarImageId: users.avatarImageId,
    })
    .from(estateMembers)
    .innerJoin(users, eq(users.id, estateMembers.userId))
    .where(
      and(
        eq(estateMembers.estateId, estateId),
        isActiveMember(estateMembers),
        isNull(estateMembers.vendorId),
      ),
    )
    .orderBy(asc(users.name), asc(users.id));

  return rows.map(({ userId, name, email, avatarImageId }) => ({
    userId,
    name: name || email,
    avatarImageId,
    /** New issues go to them. */
    isDefaultOwner: userId === defaultOwnerId,
  }));
};

export type IssueMember = Awaited<ReturnType<typeof findIssueMembers>>[number];
