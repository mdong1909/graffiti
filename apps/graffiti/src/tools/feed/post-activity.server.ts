import { and, desc, eq, gte, inArray, notInArray, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import {
  events,
  feedComments,
  feedPostEvents,
  feedPosts,
  feedReactions,
  issueFiles,
} from "../../../db/schema/index";

/** Holds a post, so that nothing makes it active while its last activity is worked out. */
export const lockPost = async (tx: Tx, postId: string) =>
  await tx.select().from(feedPosts).where(eq(feedPosts.id, postId)).for("update");

/** Back to the last thing that's left, so a deleted comment doesn't keep a post at the top. */
export const resetActive = async (tx: Tx, postId: string) => {
  // The lock keeps an event that's coming in from being passed over.
  await lockPost(tx, postId);

  const [comment] = await tx
    .select({
      at: feedComments.createdAt,
      byId: feedComments.authorId,
    })
    .from(feedComments)
    .where(eq(feedComments.postId, postId))
    .orderBy(desc(feedComments.createdAt))
    .limit(1);
  const [event] = await tx
    .select({
      at: events.createdAt,
      byId: events.actorId,
    })
    .from(feedPostEvents)
    .innerJoin(events, eq(events.id, feedPostEvents.eventId))
    .where(eq(feedPostEvents.postId, postId))
    .orderBy(desc(events.createdAt), desc(events.id))
    .limit(1);

  // The deleted comment was all it was about.
  if (!event) {
    await tx.delete(feedPosts).where(eq(feedPosts.id, postId));

    return;
  }

  const last = comment && comment.at > event.at ? comment : event;

  await tx
    .update(feedPosts)
    .set({
      activeAt: last.at,
      activeById: last.byId,
    })
    .where(eq(feedPosts.id, postId));
};

/**
 * Takes what someone uploaded just now out of its own post once it's on an issue, sent for signing or attached, because
 * the issue's post says so. A post that only it was in stays if anyone responded to it.
 */
export const dropUploads = async (
  tx: Tx,
  { issueId, actorId, at }: { issueId: string; actorId: number; at: Date },
) => {
  const uploads = await tx
    .select({
      eventId: feedPostEvents.eventId,
      postId: feedPostEvents.postId,
    })
    .from(feedPostEvents)
    .innerJoin(events, eq(events.id, feedPostEvents.eventId))
    .innerJoin(issueFiles, eq(issueFiles.fileId, events.thingId))
    .where(
      and(
        eq(issueFiles.issueId, issueId),
        eq(events.kind, "files.uploaded"),
        eq(events.actorId, actorId),
        gte(events.createdAt, new Date(at.getTime() - UPLOADED_WITHIN_MS)),
      ),
    );

  for (const postId of new Set(uploads.map((upload) => upload.postId))) {
    const eventIds = uploads.flatMap((upload) => (upload.postId === postId ? upload.eventId : []));

    const [post] = await lockPost(tx, postId);

    // Someone else's change can have just removed it.
    if (!post) {
      continue;
    }

    const [{ others, responses }] = await tx
      .select({
        others: tx.$count(
          feedPostEvents,
          and(eq(feedPostEvents.postId, postId), notInArray(feedPostEvents.eventId, eventIds)),
        ),
        responses:
          sql<number>`${tx.$count(feedReactions, eq(feedReactions.postId, postId))} + ${tx.$count(feedComments, eq(feedComments.postId, postId))}`.mapWith(
            Number,
          ),
      })
      .from(feedPosts)
      .where(eq(feedPosts.id, postId));

    if (others > 0 || responses === 0) {
      await tx.delete(feedPostEvents).where(inArray(feedPostEvents.eventId, eventIds));
      await resetActive(tx, postId);
    }
  }
};

/** Long enough to place the fields of a contract before it's sent. */
const UPLOADED_WITHIN_MS = 60 * 60 * 1000;

/** Takes a deleted comment on an issue out of the issue's post. Its event stays, since none is ever deleted. */
export const dropIssueComment = async (
  tx: Tx,
  { issueId, commentId }: { issueId: string; commentId: string },
) => {
  const [event] = await tx
    .select({
      id: events.id,
    })
    .from(events)
    .where(
      and(
        eq(events.thingId, issueId),
        eq(events.kind, "issues.commented"),
        sql`${events.data} ->> 'commentId' = ${commentId}`,
      ),
    );

  if (!event) {
    return;
  }

  const [dropped] = await tx
    .delete(feedPostEvents)
    .where(eq(feedPostEvents.eventId, event.id))
    .returning();

  if (dropped) {
    await resetActive(tx, dropped.postId);
  }
};
