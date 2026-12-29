import { splitMentions } from "@graffiti/shared/people/textMentions.ts";
import { and, eq, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { estateMembers, users } from "../../../db/schema/index";
import { isActiveMember } from "../../server/team/active-member";
import { canSeeIssue } from "./visible-issues.server";

/** The ids of the members that an update of the issue tags. Someone who can't see the issue isn't one. */
export const findTagged = async (
  tx: Tx,
  { id, estateId }: { id: string; estateId: number },
  text: string,
) => {
  if (!text.includes("@")) {
    return [];
  }

  const members = await tx
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
    })
    .from(estateMembers)
    .innerJoin(users, eq(users.id, estateMembers.userId))
    .where(
      and(
        eq(estateMembers.estateId, estateId),
        isActiveMember(estateMembers),
        canSeeIssue(sql`${id}`),
      ),
    );

  // By the name `findIssueMembers` gives them, which is what the composer writes.
  const people = members.map(({ userId, name, email }) => ({ userId, name: name || email }));

  return [
    ...new Set(
      splitMentions(text, people).flatMap((part) => part.people.map(({ userId }) => userId)),
    ),
  ];
};
