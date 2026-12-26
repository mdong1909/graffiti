import { findEventKind } from "../events";
import { getDay } from "../files/file-status";
import { issuesEvents } from "../issues/events";

type KeyedEvent = {
  kind: string;
  thingType: string;
  thingId: string;
  actorId: number | null;
  actorEmail: string | null;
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
 * each day, and so has what one person did to many things. The migration that added posts builds the same keys in SQL.
 */
export const getPostKey = (event: KeyedEvent, timeZone: string): PostKey => {
  const { kind, thingType, thingId, actorId, actorEmail, createdAt } = event;

  if (thingType === issuesEvents.thingType) {
    return {
      key: `${thingType}:${thingId}`,
      thingId,
    };
  }

  const day = getDay(createdAt, timeZone);

  if (findEventKind(kind)?.definition.album) {
    return {
      key: `${kind}:${actorId ?? actorEmail ?? ""}:${day}`,
      thingId: null,
    };
  }

  return {
    key: `${thingType}:${thingId}:${day}`,
    thingId,
  };
};
