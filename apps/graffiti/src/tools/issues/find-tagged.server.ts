import { splitMentions } from "@graffiti/shared/people/textMentions.ts";
import { and, eq, exists, isNotNull, or, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { estateMembers, issueFollowers, issues, users } from "../../../db/schema/index";
import { isActiveMember } from "../../server/team/active-member";
import { canSeeIssue } from "./visible-issues.server";

/**
 * The ids of the members that an update of the issue tags. Someone who can't see the issue isn't one, and a contractor
 * tags only whoever is on it: its owner and followers.
 */
export const findTagged = async (
  tx: Tx,
  { id, estateId, authorId }: { id: string; estateId: number; authorId: number | null },
  text: string,
) => {
  if (!text.includes("@")) {
    return [];
  }

  const [contractor] = await tx
    .select({
      id: estateMembers.id,
    })
    .from(estateMembers)
    .where(
      and(
        eq(estateMembers.estateId, estateId),
        eq(estateMembers.userId, sql`${authorId}`),
        isNotNull(estateMembers.vendorId),
      ),
    );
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
        contractor ? isOnIssue(tx, id) : undefined,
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

const isOnIssue = (tx: Tx, issueId: string) =>
  or(
    exists(
      tx
        .select({
          id: issues.id,
        })
        .from(issues)
        .where(and(eq(issues.id, issueId), eq(issues.ownerId, estateMembers.userId))),
    ),
    exists(
      tx
        .select({
          id: issueFollowers.issueId,
        })
        .from(issueFollowers)
        .where(
          and(eq(issueFollowers.issueId, issueId), eq(issueFollowers.userId, estateMembers.userId)),
        ),
    ),
  );
