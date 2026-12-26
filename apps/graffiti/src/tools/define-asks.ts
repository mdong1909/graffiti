import type { FeedReader } from "./feed/find-posts.server";
import type { NotificationKind } from "./notifications";

/** Something that waits for one person: a contract to sign, a poll to vote in. */
export type Ask = {
  /** The id of what it's about, of the thing type its tool's notifications have. */
  thingId: string;
  title: string;
  /** Why it waits for them: "Your turn to sign". */
  reason: string;
  /** What its button says: "Sign". */
  action: string;
  /** Where they do it. */
  href: string;
  /** Since when, in ms since the epoch. */
  at: number;
};

type ToolAsks = {
  /** The notification that tells someone it has come. The bell shows what it asks in place of it. */
  kind: NotificationKind;
  /**
   * What waits for this person right now. Read from the records themselves, never from what they were told, so it's
   * there until it's done and gone once it is.
   */
  find: (reader: FeedReader) => Promise<ReadonlyArray<Ask>>;
};

/** Type-checks what a tool asks of people in `src/tools/<tool>/asks.server.ts`. */
export const defineAsks = (asks: ToolAsks) => asks;
