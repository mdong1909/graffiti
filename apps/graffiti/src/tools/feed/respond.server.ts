import {
  hasPermission,
  hasSomePermission,
  SEE_FEED,
} from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq, isNull, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  feedCommentReactions,
  feedComments,
  feedPosts,
  feedReactions,
  feedReads,
  issueComments,
} from "../../../db/schema/index";
import { DATABASE_NOW, takeBack } from "../../server/notifications/notify";
import { getActiveMembership } from "../../server/team/get-active-team";
import { commentOnIssue, deleteComment } from "../issues/comments.server";
import { issuesEvents } from "../issues/events";
import { dropCommentReactions, getCommentReactionSourceId } from "./comment-reactions.server";
import { findReadablePosts, getCommentPermission, getReactPermission } from "./find-posts.server";
import { lockPost, resetActive } from "./post-activity.server";
import type {
  CommentFeedPostInput,
  DeleteFeedPostCommentInput,
  ReactFeedPostCommentInput,
  ReactFeedPostInput,
} from "./schema";
import { tellOfComment, tellOfCommentReaction, tellOfReaction } from "./tell.server";
import type { VisiblePost } from "./visible-posts.server";

/** Adds the person's reaction to a post, or takes it back. The post stays where it is in the feed. */
export const reactToPost = async (
  userId: number,
  { id: postId, emoji, isOn }: ReactFeedPostInput,
) => {
  const { post } = await requirePost(userId, postId, getReactPermission);
  const sourceId = `${postId}:${userId}:${emoji}`;

  await db.transaction(async (tx) => {
    if (!isOn) {
      await tx
        .delete(feedReactions)
        .where(
          and(
            eq(feedReactions.postId, postId),
            eq(feedReactions.userId, userId),
            eq(feedReactions.emoji, emoji),
          ),
        );
      await takeBack(tx, sourceId);

      return;
    }

    const added = await tx
      .insert(feedReactions)
      .values({
        postId,
        userId,
        emoji,
        createdAt: new Date(),
      })
      .onConflictDoNothing()
      .returning();

    if (added.length > 0) {
      await tellOfReaction(tx, { post, userId, emoji, sourceId });
    }
  });
};

/** Adds the person's reaction to a comment under a post, or takes it back. */
export const reactToComment = async (
  userId: number,
  { id: postId, commentId, emoji, isOn }: ReactFeedPostCommentInput,
) => {
  const { post } = await requirePost(userId, postId, getReactPermission);
  const sourceId = getCommentReactionSourceId({ commentId, userId, emoji });

  await db.transaction(async (tx) => {
    const authorId = await lockCommentAuthor(tx, post, commentId);

    if (!isOn) {
      await tx
        .delete(feedCommentReactions)
        .where(
          and(
            eq(feedCommentReactions.commentId, commentId),
            eq(feedCommentReactions.userId, userId),
            eq(feedCommentReactions.emoji, emoji),
          ),
        );
      await takeBack(tx, sourceId);

      return;
    }

    const added = await tx
      .insert(feedCommentReactions)
      .values({
        commentId,
        postId,
        userId,
        emoji,
        createdAt: new Date(),
      })
      .onConflictDoNothing()
      .returning();

    if (added.length > 0) {
      await tellOfCommentReaction(tx, { post, userId, authorId, emoji, sourceId });
    }
  });
};

/** Comments on a post, which moves it to the top. On an issue's, it's a comment on the issue. */
export const commentOnPost = async (userId: number, { id, text }: CommentFeedPostInput) => {
  const { post } = await requirePost(userId, id, getCommentPermission);

  if (post.thingType === issuesEvents.thingType && post.thingId !== null) {
    await commentOnIssue(userId, { id: post.thingId, text, fileIds: [] });

    return;
  }

  await db.transaction(async (tx) => {
    // Before the comment gets its time, so the last of two written at once is the one that counts.
    await lockPost(tx, id);

    const [comment] = await tx
      .insert(feedComments)
      .values({
        postId: id,
        authorId: userId,
        text,
        createdAt: DATABASE_NOW,
      })
      .returning({
        id: feedComments.id,
        createdAt: feedComments.createdAt,
      });

    await tx
      .update(feedPosts)
      .set({
        activeAt: comment.createdAt,
        activeById: userId,
      })
      .where(eq(feedPosts.id, id));
    await tellOfComment(tx, { post, userId, commentId: comment.id });
  });
};

/** Deletes one's own comment, or anyone's with the permission for it. */
export const deletePostComment = async (
  userId: number,
  { id, commentId }: DeleteFeedPostCommentInput,
) => {
  const { post, membership } = await requirePost(userId, id, getCommentPermission);

  if (post.thingType === issuesEvents.thingType) {
    const [comment] = await db
      .select({
        issueId: issueComments.issueId,
      })
      .from(issueComments)
      .where(eq(issueComments.id, commentId));

    if (!comment || comment.issueId !== post.thingId) {
      throw notFound("Comment");
    }

    await deleteComment(userId, commentId);

    return;
  }

  await db.transaction(async (tx) => {
    const [comment] = await tx
      .select({
        authorId: feedComments.authorId,
      })
      .from(feedComments)
      .where(and(eq(feedComments.id, commentId), eq(feedComments.postId, id)));

    if (!comment) {
      throw notFound("Comment");
    }

    if (comment.authorId !== userId && !hasPermission(membership, "feed.moderate")) {
      throw refused();
    }

    await tx.delete(feedComments).where(eq(feedComments.id, commentId));
    await takeBack(tx, commentId);
    await dropCommentReactions(tx, commentId);
    await resetActive(tx, id);
  });
};

/** Keeps how far the person has read. An earlier time than the one kept, or one still to come, changes nothing more. */
export const readFeed = async (userId: number, upTo: number) => {
  const membership = await getActiveMembership(userId);

  if (!membership || !hasSomePermission(membership, SEE_FEED)) {
    throw refused();
  }

  const readAt = sql`least(${new Date(upTo).toISOString()}::timestamp, ${DATABASE_NOW})`;

  await db
    .insert(feedReads)
    .values({
      estateId: membership.estateId,
      userId,
      readAt,
    })
    .onConflictDoUpdate({
      target: [feedReads.estateId, feedReads.userId],
      set: {
        readAt: sql`greatest(${feedReads.readAt}, excluded."readAt")`,
      },
    });
};

const requirePost = async (
  userId: number,
  postId: string,
  getPermission: typeof getCommentPermission,
) => {
  const membership = await getActiveMembership(userId);

  if (!membership) {
    throw refused();
  }

  const [post] = await findReadablePosts({ ...membership, userId }, [postId]);

  if (!post) {
    throw notFound("Post");
  }

  if (!hasSomePermission(membership, getPermission(post.thingType))) {
    throw refused();
  }

  return { post, membership };
};

/** Who wrote a comment of the post. The lock keeps it from being deleted before a reaction to it is saved. */
const lockCommentAuthor = async (
  tx: Tx,
  { id, thingType, thingId }: VisiblePost,
  commentId: string,
) => {
  const [comment] =
    thingType === issuesEvents.thingType && thingId !== null
      ? await tx
          .select({
            authorId: issueComments.authorId,
          })
          .from(issueComments)
          .where(
            and(
              eq(issueComments.id, commentId),
              eq(issueComments.issueId, thingId),
              isNull(issueComments.deletedAt),
            ),
          )
          .for("share")
      : await tx
          .select({
            authorId: feedComments.authorId,
          })
          .from(feedComments)
          .where(and(eq(feedComments.id, commentId), eq(feedComments.postId, id)))
          .for("share");

  if (!comment) {
    throw notFound("Comment");
  }

  return comment.authorId;
};

const notFound = (what: "Post" | "Comment") =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: `${what} not found`,
  });

const refused = () =>
  new AppError(AppErrorCode.UNAUTHORIZED, {
    message: "Not authorized to perform this action.",
  });
