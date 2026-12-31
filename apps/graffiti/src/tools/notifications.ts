import type { z } from "zod";

import { peopleNotifications } from "../server/team/notifications";
import { esignatureNotifications } from "./esignature/notifications";
import { feedNotifications } from "./feed/notifications";
import { issuesNotifications } from "./issues/notifications";
import { tendersNotifications } from "./tenders/notifications";
import { vendorsNotifications } from "./vendors/notifications";

/** What the bell can say, by where it comes from. Listed by hand for the same reason as `TOOL_EVENTS`. */
const NOTIFICATION_SOURCES = {
  esignature: esignatureNotifications,
  feed: feedNotifications,
  issues: issuesNotifications,
  people: peopleNotifications,
  tenders: tendersNotifications,
  vendors: vendorsNotifications,
};

export type NotificationSource = keyof typeof NOTIFICATION_SOURCES;

const NOTIFICATION_KINDS = {
  ...esignatureNotifications.kinds,
  ...feedNotifications.kinds,
  ...issuesNotifications.kinds,
  ...peopleNotifications.kinds,
  ...tendersNotifications.kinds,
  ...vendorsNotifications.kinds,
};

export type NotificationKind = keyof typeof NOTIFICATION_KINDS;

export type NotificationDataOf<Kind extends NotificationKind> = z.infer<
  (typeof NOTIFICATION_KINDS)[Kind]["data"]
>;

const SOURCES: ReadonlyArray<NotificationSource> = [
  "esignature",
  "feed",
  "issues",
  "people",
  "tenders",
  "vendors",
];

/** Where a kind comes from and how it reads, or null for one the bell doesn't have any more. */
export const findNotificationKind = (kind: string) => {
  for (const source of SOURCES) {
    const { permission, thingType, kinds } = NOTIFICATION_SOURCES[source];
    const definition = Object.entries(kinds).find(([name]) => name === kind)?.[1];

    if (definition) {
      return { source, permission, thingType, definition };
    }
  }

  return null;
};
