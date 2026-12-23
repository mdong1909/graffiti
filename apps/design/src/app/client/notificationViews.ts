// @ts-nocheck -- it reads records, and there is no server to type them yet

import { useListView, useView, useViews, view } from "react-fate";
import type { ViewRef } from "react-fate";

import type {
  Notification,
  NotificationFeed,
  OutsideInbox,
  OutsideNotification,
  Viewer,
} from "../records.ts";
import { inboxRowStates } from "../shared/inbox.ts";
import type { ThingRow } from "../shared/inbox.ts";
import type {
  Notification as NotificationData,
  NotificationsSeen,
  WaitingFeed,
} from "../shared/notifications.ts";
import type { PersonLike, PersonRef } from "./identity/person.ts";
import { PersonAvatarView, PersonNameView } from "./identity/views.ts";

/** What the bell, a tool's page, and the Inbox draw of one notification. */
export const NotificationView = view<Notification>()({
  id: true,
  source: true,
  // Their photo leads the row, and their name opens their card.
  actor: { ...PersonAvatarView, ...PersonNameView },
  actorName: true,
  sentence: true,
  target: true,
  excerpt: true,
  at: true,
  url: true,
  thing: true,
  read: true,
});

/** A feed's items as a list field; read it with `useListView`. */
const NotificationListView = { items: { node: NotificationView } };

/** An outside app's item, drawn as a tool's is, from a type the browser never saves. */
export const OutsideNotificationView = view<OutsideNotification>()({
  id: true,
  source: true,
  actor: { ...PersonAvatarView, ...PersonNameView },
  actorName: true,
  sentence: true,
  target: true,
  excerpt: true,
  at: true,
  url: true,
  thing: true,
  read: true,
});

const OutsideNotificationListView = { items: { node: OutsideNotificationView } };

/**
 * What the outside apps the viewer connected have for them (`Viewer.outsideInbox`): items the
 * bell and the Inbox list beside the tools', what waits on them, and the apps that couldn't be
 * read. Never saved in the browser (`UNSAVED_FATE_TYPES`).
 */
export const OutsideInboxView = view<OutsideInbox>()({
  id: true,
  items: OutsideNotificationListView,
  waiting: true,
  unavailable: true,
});

/** Only what waits on the viewer in the outside apps they connected, for Waiting on you. */
export const OutsideWaitingView = view<OutsideInbox>()({
  id: true,
  waiting: true,
  unavailable: true,
});

/** A feed's items, newest first, and the sources that couldn't be read. */
export const NotificationFeedView = view<NotificationFeed>()({
  id: true,
  items: NotificationListView,
  unavailable: true,
});

/**
 * A notification as the bell, the tools' pages, and the Inbox draw it: who did it as their
 * `Person` ref, or by their name alone when they have no profile, and their name as the source
 * gives it, for a line in plain text.
 */
export type NotificationItem = Omit<NotificationData, "actor"> & {
  actor: PersonRef | PersonLike | null;
  actorName: string | null;
};

/** What a feed lists and couldn't read, as the bell, a tool's page, and the Inbox draw it. */
export interface NotificationFeedItems {
  items: Array<NotificationItem>;
  unavailable: ReadonlyArray<string>;
}

/** A notification's actor as the bell draws it: their `Person`, or their name alone. */
function withActor<Item extends { actor: PersonRef | null; actorName: string | null }>(
  item: Item,
): Item & { actor: PersonRef | PersonLike | null } {
  return {
    ...item,
    actor:
      item.actor ??
      (item.actorName === null ? null : { name: item.actorName, email: null, hasPhoto: false }),
  };
}

/**
 * `feed` (`Viewer.notifications`) read out with `outside` (`Viewer.outsideInbox`, when the page
 * read it): every item, newest first, and the sources and apps that couldn't be read.
 */
export function useNotificationFeed(
  feed: ViewRef<"NotificationFeed"> | null | undefined,
  outside?: ViewRef<"OutsideInbox"> | null,
): NotificationFeedItems {
  const data = useView(NotificationFeedView, feed);
  const [entries = []] = useListView(NotificationListView, data?.items);
  const items = useViews(
    NotificationView,
    entries.map(({ node }) => node),
  );
  const outsideData = useView(OutsideInboxView, outside);
  const [outsideEntries = []] = useListView(OutsideNotificationListView, outsideData?.items);
  const outsideItems = useViews(
    OutsideNotificationView,
    outsideEntries.map(({ node }) => node),
  );
  const all: Array<NotificationItem> = [...items, ...outsideItems].map(withActor);
  if (outsideItems.length > 0) {
    all.sort((a, b) => b.at - a.at);
  }
  return {
    items: all,
    unavailable: [...(data?.unavailable ?? []), ...(outsideData?.unavailable ?? [])],
  };
}

/**
 * What waits on the viewer in every tool (`Viewer.inboxWaiting`) with what waits in the outside
 * apps they connected, most recent first, and every source and app that couldn't be read.
 */
export function withOutsideWaiting(
  waiting: WaitingFeed | undefined,
  outside:
    | (Pick<WaitingFeed, "unavailable"> & { waiting: WaitingFeed["items"] })
    | null
    | undefined,
): WaitingFeed {
  const items = [...(waiting?.items ?? []), ...(outside?.waiting ?? [])];
  if (outside && outside.waiting.length > 0) {
    items.sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  }
  return {
    items,
    unavailable: [...(waiting?.unavailable ?? []), ...(outside?.unavailable ?? [])],
  };
}

/**
 * The viewer's notifications from every source, and what they've seen: when they last opened
 * the bell and each tool's page, and what they marked in the Inbox. The bell, the tools' pages,
 * and the Inbox read the same request.
 */
export const NotificationsView = view<Viewer>()({
  id: true,
  notifications: NotificationFeedView,
  outsideInbox: OutsideInboxView,
  notificationsSeenAt: true,
  notificationsSourceSeen: true,
  inboxMarks: true,
});

/** What marking them seen changes, from the bell, a tool's page, or the Inbox. */
export const SeenView = view<Viewer>()({
  id: true,
  notificationsSeenAt: true,
  notificationsSourceSeen: true,
  inboxMarks: true,
});

export const NOTIFICATIONS_REQUEST = { viewer: { view: NotificationsView } } as const;

/**
 * One tool's notifications and what the viewer has seen, for New for you at the top of its page
 * (`ToolNotifications`). Reading only its own source keeps it quick enough to load with the page.
 */
export const ToolNotificationsView = view<Viewer>()(({ source }: { source: string }) => ({
  id: true,
  notifications: { args: { source }, ...NotificationFeedView },
  notificationsSeenAt: true,
  notificationsSourceSeen: true,
  inboxMarks: true,
}));

/** What a tool's page asks for with its own data, so New for you is drawn on the server. */
export function toolNotificationsRequest(source: string) {
  return { viewer: { view: ToolNotificationsView({ source }) } } as const;
}

/** What the viewer has seen, as the unread rule (`isUnread`) reads it. */
export function seenOf(
  viewer: {
    notificationsSeenAt: number | null;
    notificationsSourceSeen: Readonly<Record<string, number>>;
    inboxMarks?: ReadonlyArray<ThingRow>;
  } | null,
): NotificationsSeen {
  return {
    all: viewer?.notificationsSeenAt ?? null,
    bySource: viewer?.notificationsSourceSeen ?? {},
    things: inboxRowStates(viewer?.inboxMarks ?? []),
  };
}
