import { and, eq, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { feedPostEvents, feedPosts } from "../../../db/schema/index";
import type { events } from "../../../db/schema/index";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import { issuesEvents } from "../issues/events";
import { getPostKey } from "./post-key";

/** Puts an event that was just recorded in its post on home, and moves the post to the top. */
export const addToPost = async (tx: Tx, event: typeof events.$inferSelect) => {
  const { id: eventId, teamId, thingType, actorId, createdAt } = event;
  const { key, thingId } = getPostKey(event, await getEstateTimeZone(teamId, tx));

  const [post] = await tx
    .insert(feedPosts)
    .values({
      teamId,
      key,
      thingType,
      thingId,
      activeAt: createdAt,
      activeById: actorId,
    })
    .onConflictDoUpdate({
      target: [feedPosts.teamId, feedPosts.key],
      set: {
        activeAt: sql`greatest(${feedPosts.activeAt}, excluded."activeAt")`,
        // An event can be recorded after one that happened later, which stays the last.
        activeById: sql`case
          when excluded."activeAt" >= ${feedPosts.activeAt} then excluded."activeById"
          else ${feedPosts.activeById}
        end`,
      },
    })
    .returning({
      id: feedPosts.id,
    });

  await tx.insert(feedPostEvents).values({
    eventId,
    postId: post.id,
  });
};

/** False for an issue that a sent contract opened, until something happens to it besides its contract. */
export const hasIssuePost = async (tx: Tx, teamId: number, issueId: string) =>
  (await tx.$count(
    feedPosts,
    and(
      eq(feedPosts.teamId, teamId),
      eq(feedPosts.thingType, issuesEvents.thingType),
      eq(feedPosts.thingId, issueId),
    ),
  )) > 0;
