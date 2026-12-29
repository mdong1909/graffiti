import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { events, feedPostEvents, feedPosts } from "../../../db/schema/index";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import { findEventKind, TOOL_EVENTS } from "../events";
import { issuesEvents } from "../issues/events";
import { dropUploads } from "./post-activity.server";
import { getPostKey } from "./post-key";

type EventRow = typeof events.$inferSelect;

/**
 * Puts an event that was just recorded in its post on home, and moves the post to the top. One about a contract or a
 * tender goes in the post of the issue it's followed as.
 */
export const addToPost = async (tx: Tx, event: EventRow, issueId: string | null = null) => {
  const { id: eventId, estateId, actorId, createdAt } = event;
  const about =
    issueId === null ? event : { ...event, thingType: issuesEvents.thingType, thingId: issueId };
  const { thingType } = about;
  const { key, thingId } = getPostKey(about, await getEstateTimeZone(estateId, tx));

  const [post] = await tx
    .insert(feedPosts)
    .values({
      estateId,
      key,
      thingType,
      thingId,
      activeAt: createdAt,
      activeById: actorId,
    })
    .onConflictDoUpdate({
      target: [feedPosts.estateId, feedPosts.key],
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
    data: await takeInEarlier(tx, event, post.id),
  });

  if (thingType === issuesEvents.thingType && thingId !== null && actorId !== null) {
    await dropUploads(tx, { issueId: thingId, actorId, at: createdAt });
  }
};

/**
 * Takes what the same person did just before out of the post, for a kind that joins those. Gives what the event then
 * says, or null when it speaks for itself. The post is locked, having just been updated.
 */
const takeInEarlier = async (
  tx: Tx,
  { kind, thingId, actorId, data, createdAt }: EventRow,
  postId: string,
) => {
  const found = findEventKind(kind);
  const joining = found?.definition.joining;

  if (!joining || actorId === null) {
    return null;
  }

  const [earlier] = await tx
    .select({
      eventId: feedPostEvents.eventId,
      data: sql`coalesce(${feedPostEvents.data}, ${events.data})`,
    })
    .from(feedPostEvents)
    .innerJoin(events, eq(events.id, feedPostEvents.eventId))
    .where(
      and(
        eq(feedPostEvents.postId, postId),
        inArray(events.kind, getSeries(found.tool, kind)),
        eq(events.thingId, thingId),
        eq(events.actorId, actorId),
        gte(events.createdAt, new Date(createdAt.getTime() - JOINED_WITHIN_MS)),
        joining.alike === null
          ? undefined
          : sql`${events.data} -> ${joining.alike}::text is not distinct from ${JSON.stringify(data)}::jsonb -> ${joining.alike}::text`,
      ),
    )
    .orderBy(desc(events.createdAt), desc(events.id))
    .limit(1);

  if (!earlier) {
    return null;
  }

  await tx.delete(feedPostEvents).where(eq(feedPostEvents.eventId, earlier.eventId));

  return joining.join(earlier.data, data);
};

/** Each has to come this soon after the one before. */
const JOINED_WITHIN_MS = 10 * 60 * 1000;

/** The kinds that count as the same as `kind`, itself included. */
const getSeries = (tool: keyof typeof TOOL_EVENTS, kind: string) => {
  const series = findEventKind(kind)?.definition.joining?.series ?? null;

  return series === null
    ? [kind]
    : Object.entries(TOOL_EVENTS[tool].kinds).flatMap(([name, { joining }]) =>
        joining?.series === series ? name : [],
      );
};
