import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { asc, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { feedComments, users } from "../../../db/schema/index";
import type { feedPosts } from "../../../db/schema/index";
import { issuesEvents } from "../issues/events";
import { findIssueComments } from "../issues/find-issue-comments.server";
import type { FeedReader, PostComment } from "./find-posts.server";

type PostRow = typeof feedPosts.$inferSelect;

/** Each post's comments by its id, the earliest first. A post about an issue shows the issue's own. */
export const findPostComments = async (reader: FeedReader, posts: ReadonlyArray<PostRow>) => {
  const issuePosts = posts.filter(({ thingType }) => thingType === issuesEvents.thingType);
  const [written, issueComments] = await Promise.all([
    db
      .select({
        comment: feedComments,
        authorName: users.name,
        authorEmail: users.email,
        authorImageId: users.avatarImageId,
      })
      .from(feedComments)
      .innerJoin(users, eq(users.id, feedComments.authorId))
      .where(
        inArray(
          feedComments.postId,
          posts.map(({ id }) => id),
        ),
      )
      .orderBy(asc(feedComments.createdAt), asc(feedComments.id)),
    findIssueComments(
      reader.teamId,
      issuePosts.flatMap(({ thingId }) => thingId ?? []),
    ),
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
            }))
        : written
            .filter(({ comment }) => comment.postId === id)
            .map(({ comment, authorName, authorEmail, authorImageId }) => ({
              id: comment.id,
              authorName: authorName || authorEmail,
              authorImageId,
              text: comment.text,
              fileNames: [],
              at: comment.createdAt.getTime(),
              canDelete: comment.authorId === reader.userId || canModerate,
            })),
    ]),
  );
};
