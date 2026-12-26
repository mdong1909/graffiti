import { and, desc, eq, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { events, feedComments, feedPostEvents, feedPosts } from "../../../db/schema/index";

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
