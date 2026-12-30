import { z } from "zod";

import { findEventKind } from "../events";
import { getDay } from "../files/file-status";
import { issuesEvents } from "../issues/events";

type KeyedEvent = {
  kind: string;
  thingType: string;
  thingId: string;
  actorId: number | null;
  actorEmail: string | null;
  data: unknown;
  createdAt: Date;
};

type PostKey = {
  /** Events with the same one share a post. */
  key: string;
  /** What the post is about, or null when it can be several things. */
  thingId: string | null;
};

/**
 * The post an event belongs to. An issue has one for good, since its comments are its own. Anything else has one for
 * each day, and so has what one person did to many things. What they uploaded has one for each time they did.
 */
export const getPostKey = (event: KeyedEvent, timeZone: string): PostKey => {
  const { kind, thingType, thingId, actorId, actorEmail, data, createdAt } = event;

  if (thingType === issuesEvents.thingType) {
    return {
      key: `${thingType}:${thingId}`,
      thingId,
    };
  }

  const day = getDay(createdAt, timeZone);

  const definition = findEventKind(kind)?.definition;

  if (definition?.album) {
    // A browser names its batches, so who did it stays in the key to keep people out of each other's posts.
    const together = definition.isBatched
      ? (ZBatchedSchema.safeParse(data).data?.batchId ?? thingId)
      : day;

    return {
      key: `${kind}:${actorId ?? actorEmail ?? ""}:${together}`,
      thingId: null,
    };
  }

  return {
    key: `${thingType}:${thingId}:${day}`,
    thingId,
  };
};

const ZBatchedSchema = z.object({
  batchId: z.string(),
});
