import { and, asc, eq, inArray, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import { issueComments, issueCommentTexts, issues } from "../../../db/schema/index";

/** Every text each comment has had, the last one last, by the comment's id. */
export const findCommentTexts = async (commentIds: ReadonlyArray<string>) => {
  if (commentIds.length === 0) {
    return new Map<string, Array<string>>();
  }

  const rows = await db
    .select({
      commentId: issueCommentTexts.commentId,
      text: issueCommentTexts.text,
    })
    .from(issueCommentTexts)
    .where(inArray(issueCommentTexts.commentId, [...commentIds]))
    .orderBy(asc(issueCommentTexts.createdAt), asc(issueCommentTexts.id));

  const texts = new Map<string, Array<string>>();

  for (const { commentId, text } of rows) {
    texts.set(commentId, [...(texts.get(commentId) ?? []), text]);
  }

  return texts;
};

/** What the team's comments say now, by id. One that was deleted, or that is only files, has no words. */
export const findCommentWords = async (estateId: number, commentIds: ReadonlyArray<string>) => {
  const shown = await db
    .select({
      id: issueComments.id,
    })
    .from(issueComments)
    .innerJoin(issues, eq(issues.id, issueComments.issueId))
    .where(
      and(
        eq(issues.estateId, estateId),
        inArray(issueComments.id, [...commentIds]),
        isNull(issueComments.deletedAt),
      ),
    );
  const texts = await findCommentTexts(shown.map(({ id }) => id));

  return new Map(
    [...texts].flatMap(([id, all]): Array<[string, string]> => {
      const last = all.at(-1);

      return last ? [[id, last]] : [];
    }),
  );
};
