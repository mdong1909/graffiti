import { findIssueNumbers } from "@graffiti/shared/issues/issueReferences.ts";
import { and, desc, eq, exists, inArray, isNull, ne } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { issueReferences, issues } from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { isVisibleIssue } from "./visible-issues.server";

type SaveReferencesOptions = {
  estateId: number;
  issueId: string;
  /** The comment the text is, or null for the issue's description. */
  commentId: string | null;
  /** Empty for a deleted comment. */
  text: string;
};

/**
 * Keeps which issues a text names, in place of what it named before. That is no update of the issues it names, and
 * tells nobody. Whoever wrote it isn't told either whether a number is one they can't see.
 */
export const saveReferences = async (
  tx: Tx,
  { estateId, issueId, commentId, text }: SaveReferencesOptions,
) => {
  await tx
    .delete(issueReferences)
    .where(
      and(
        eq(issueReferences.issueId, issueId),
        commentId === null
          ? isNull(issueReferences.commentId)
          : eq(issueReferences.commentId, commentId),
      ),
    );

  const numbers = findIssueNumbers(text);

  if (numbers.length === 0) {
    return;
  }

  const named = await tx
    .select({
      id: issues.id,
    })
    .from(issues)
    .where(
      and(eq(issues.estateId, estateId), inArray(issues.number, numbers), ne(issues.id, issueId)),
    );

  if (named.length > 0) {
    await tx.insert(issueReferences).values(
      named.map(({ id }) => ({
        issueId,
        mentionedId: id,
        commentId,
      })),
    );
  }
};

/** The issues that name this one and that the member may see, the newest first. */
export const findMentions = async (member: ActiveMembership, issueId: string) =>
  await db
    .select({
      number: issues.number,
      title: issues.title,
      status: issues.status,
    })
    .from(issues)
    .where(
      and(
        isVisibleIssue(member),
        exists(
          db
            .select({
              id: issueReferences.id,
            })
            .from(issueReferences)
            .where(
              and(eq(issueReferences.issueId, issues.id), eq(issueReferences.mentionedId, issueId)),
            ),
        ),
      ),
    )
    .orderBy(desc(issues.number));
