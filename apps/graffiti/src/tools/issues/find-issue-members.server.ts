import { and, asc, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMembers, users, vendors } from "../../../db/schema/index";
import { isActiveMember } from "../../server/team/active-member";
import { findDefaultOwner } from "./default-owner.server";

/** Everyone who can have an issue, by name. A contractor can only have one shared with their vendor. */
export const findIssueMembers = async (estateId: number) => {
  const defaultOwnerId = await findDefaultOwner(db, estateId);
  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      avatarImageId: users.avatarImageId,
      vendorId: vendors.id,
      vendorName: vendors.name,
    })
    .from(estateMembers)
    .innerJoin(users, eq(users.id, estateMembers.userId))
    .leftJoin(vendors, eq(vendors.id, estateMembers.vendorId))
    .where(and(eq(estateMembers.estateId, estateId), isActiveMember(estateMembers)))
    .orderBy(asc(users.name), asc(users.id));

  return rows.map(({ userId, name, email, ...member }) => ({
    userId,
    name: name || email,
    ...member,
    /** New issues go to them. */
    isDefaultOwner: userId === defaultOwnerId,
  }));
};

export type IssueMember = Awaited<ReturnType<typeof findIssueMembers>>[number];
