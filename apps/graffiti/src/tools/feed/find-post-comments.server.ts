import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { asc, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { feedCommentReactions, feedComments, users } from "../../../db/schema/index";
import { issuesEvents } from "../issues/events";
import { findIssueComments } from "../issues/find-issue-comments.server";
import { findOpenlyDiscussed } from "./find-posts.server";
import type { FeedReader, PostComment, PostReaction } from "./find-posts.server";
import type { VisiblePost } from "./visible-posts.server";

/** Each post's comments by its id, the earliest first. A post about an issue shows the issue's own. */
export const findPostComments = async (reader: FeedReader, posts: ReadonlyArray<VisiblePost>) => {
  const issuePosts = posts.filter(({ thingType }) => thingType === issuesEvents.thingType);
  const postIds = findOpenlyDiscussed(reader, posts).map(({ id }) => id);
  const [written, issueComments, getReactions] = await Promise.all([
    db
      .select({
        comment: feedComments,
        authorName: users.name,
        authorEmail: users.email,
        authorImageId: users.avatarImageId,
      })
      .from(feedComments)
      .innerJoin(users, eq(users.id, feedComments.authorId))
      .where(inArray(feedComments.postId, postIds))
      .orderBy(asc(feedComments.createdAt), asc(feedComments.id)),
    findIssueComments(
      reader,
      issuePosts.flatMap(({ thingId }) => thingId ?? []),
    ),
    findCommentReactions(postIds),
  ]);

  const canModerate = hasPermission(reader, "feed.moderate");
  const canErase = hasPermission(reader, "issues.erase");

  return new Map(
    posts.map(({ id, thingType, thingId }): [string, Array<PostComment>] => [
      id,
      thingType === issuesEvents.thingType
        ? issueComments
            .filter(({ issueId }) => issueId === thingId)
            .map(({ issueId: _, authorId, ...comment }) => ({
              ...comment,
              canDelete: authorId === reader.userId || canErase,
              reactions: getReactions(comment.id),
            }))
        : written
            .filter(({ comment }) => comment.postId === id)
            .map(({ comment, authorName, authorEmail, authorImageId }) => ({
              id: comment.id,
              authorName: authorName || authorEmail,
              // Only the estate's own people write on a post that isn't about an issue.
              authorVendor: null,
              authorImageId,
              text: comment.text,
              fileNames: [],
              at: comment.createdAt.getTime(),
              canDelete: comment.authorId === reader.userId || canModerate,
              reactions: getReactions(comment.id),
            })),
    ]),
  );
};

/** Reads the reactions to the posts' comments, and gives those of each, the earliest first. */
const findCommentReactions = async (postIds: ReadonlyArray<string>) => {
  const rows = await db
    .select({
      commentId: feedCommentReactions.commentId,
      emoji: feedCommentReactions.emoji,
      userId: feedCommentReactions.userId,
      name: users.name,
      email: users.email,
    })
    .from(feedCommentReactions)
    .innerJoin(users, eq(users.id, feedCommentReactions.userId))
    .where(inArray(feedCommentReactions.postId, [...postIds]))
    .orderBy(asc(feedCommentReactions.createdAt), asc(feedCommentReactions.userId));

  return (commentId: string): Array<PostReaction> =>
    rows
      .filter((each) => each.commentId === commentId)
      .map(({ emoji, userId, name, email }) => ({ emoji, userId, name: name || email }));
};
