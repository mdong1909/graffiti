import type { ShownNotification } from "@graffiti/shell/notifications/NotificationRow.tsx";
import { UsersThreeIcon } from "@phosphor-icons/react";

import { getTools } from "~/tools/registry";

import type { NotificationSource } from "../../tools/notifications";

/** The home of the tool each source is in. The team has none, so nothing in the navigation gets a dot for it. */
const TOOL_HREFS: Record<NotificationSource, string | null> = {
  esignature: "/files",
  feed: "/",
  issues: "/issues",
  people: null,
  tenders: "/tenders",
};

const PEOPLE: ShownNotification["tool"] = {
  name: "Team",
  icon: UsersThreeIcon,
  color: "grape",
};

export const getNotificationTool = (source: NotificationSource): ShownNotification["tool"] =>
  getTools().find(({ href }) => href === TOOL_HREFS[source]) ?? PEOPLE;

/** Whether something from the tool at `href` is unread. */
export const hasUnread = (
  href: string,
  rows: ReadonlyArray<{ source: NotificationSource; unreadIds: ReadonlyArray<number> }> | null,
) =>
  rows?.some(({ source, unreadIds }) => unreadIds.length > 0 && TOOL_HREFS[source] === href) ??
  false;
