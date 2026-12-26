import { eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { feedCommentReactions } from "../../../db/schema/index";
import { takeBack } from "../../server/notifications/notify";

type CommentReaction = Pick<
  typeof feedCommentReactions.$inferSelect,
  "commentId" | "userId" | "emoji"
>;

/** What the bell knows a reaction to a comment by. */
export const getCommentReactionSourceId = ({ commentId, userId, emoji }: CommentReaction) =>
  `${commentId}:${userId}:${emoji}`;

/** Deletes the reactions to a comment, and what its author was told of them. Call it once the comment is gone. */
export const dropCommentReactions = async (tx: Tx, commentId: string) => {
  const dropped = await tx
    .delete(feedCommentReactions)
    .where(eq(feedCommentReactions.commentId, commentId))
    .returning();

  for (const reaction of dropped) {
    await takeBack(tx, getCommentReactionSourceId(reaction));
  }
};
