import { and, asc, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamMembers, users } from "../../../db/schema/index";
import { isActiveMember } from "../../server/team/active-member";
import { findDefaultOwner } from "./default-owner.server";

/** Everyone who can have an issue, by name. */
export const findIssueMembers = async (teamId: number) => {
  const defaultOwnerId = await findDefaultOwner(db, teamId);
  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      avatarImageId: users.avatarImageId,
    })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(and(eq(teamMembers.teamId, teamId), isActiveMember(teamMembers)))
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
