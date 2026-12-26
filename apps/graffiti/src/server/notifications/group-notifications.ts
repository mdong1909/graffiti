import type { Ask } from "../../tools/define-asks";
import type { NotificationSource } from "../../tools/notifications";

/** Something one person was told, as it reads now. */
export type ReadNotification = {
  id: number;
  source: NotificationSource;
  /** What it's about, unique across sources: "issue:issue_1". */
  thingKey: string;
  kind: string;
  /** Null when the app itself did it. */
  actorName: string | null;
  actorImageId: string | null;
  title: string;
  sentence: string;
  /** What was said, or a reason. */
  detail: string | null;
  /** Where it opens, or null when it's gone. */
  href: string | null;
  /** In ms since the epoch. */
  at: number;
  isRead: boolean;
};

/** One row of the bell: the last thing that happened to something. */
export type NotificationRow = Omit<ReadNotification, "id" | "thingKey" | "isRead"> & {
  /** The thing's key. */
  id: string;
  /** Everything about it that hasn't been read, the last first. */
  unreadIds: Array<number>;
};

/** Something that waits for the person, as the bell lists it under Needs you. */
export type AskRow = Omit<Ask, "thingId"> & {
  /** Unique among the rows and the asks. */
  id: string;
  source: NotificationSource;
  /** What it's about: "contract:envelope_1". */
  thingKey: string;
  /** What told the person about it and hasn't been read. */
  unreadIds: Array<number>;
};

/**
 * A row for each thing, the last to change first, and at most `most` of them. Takes the notifications with the last
 * one first.
 */
export const groupNotifications = (
  notifications: ReadonlyArray<ReadNotification>,
  most: number,
): Array<NotificationRow> => {
  const rows = new Map<string, NotificationRow>();

  for (const { id, thingKey, isRead, ...latest } of notifications) {
    const row = rows.get(thingKey) ?? {
      ...latest,
      id: thingKey,
      unreadIds: [],
    };

    if (!isRead) {
      row.unreadIds.push(id);
    }

    rows.set(thingKey, row);
  }

  return [...rows.values()].slice(0, most);
};
