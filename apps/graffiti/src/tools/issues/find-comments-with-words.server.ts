import { and, desc, eq, isNull, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { issueComments, issueCommentTexts, issues, users } from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { hideEmails, isVisibleIssue } from "./visible-issues.server";

/**
 * The comments that have every word, on the issues a member may see, the latest first. Only what a comment says now is
 * searched, never what it said before an edit or was deleted with.
 */
export const findCommentsWithWords = async (
  member: ActiveMembership,
  words: ReadonlyArray<string>,
  limit: number,
) => {
  const latestTexts = db
    .select({
      text: issueCommentTexts.text,
    })
    .from(issueCommentTexts)
    .where(eq(issueCommentTexts.commentId, issueComments.id))
    .orderBy(desc(issueCommentTexts.createdAt), desc(issueCommentTexts.id))
    .limit(1)
    .as("latestTexts");

  const rows = await db
    .select({
      id: issueComments.id,
      number: issues.number,
      title: issues.title,
      author: users.name,
      text: latestTexts.text,
      at: issueComments.createdAt,
    })
    .from(issueComments)
    .innerJoin(issues, eq(issues.id, issueComments.issueId))
    .innerJoin(users, eq(users.id, issueComments.authorId))
    .innerJoinLateral(latestTexts, sql`true`)
    .where(
      and(
        isVisibleIssue(member),
        isNull(issueComments.deletedAt),
        ...words.map((word) => sql`strpos(lower(${latestTexts.text}), ${word}) > 0`),
      ),
    )
    .orderBy(desc(issueComments.createdAt), desc(issueComments.id))
    .limit(limit);

  return rows.map((row) => ({ ...row, author: hideEmails(row.author || "Someone") }));
};
