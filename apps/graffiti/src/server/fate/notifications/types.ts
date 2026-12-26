import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { getFeedReader } from "../../../tools/feed/fate.server";
import { findNotifications } from "../../notifications/find-notifications";
import type { AskRow, NotificationRow } from "../../notifications/group-notifications";
import { fateType } from "../define";

export type NotificationsRecord = {
  /** The viewer's. */
  id: string;
  /** What waits for them. */
  asks: Array<AskRow>;
  rows: Array<NotificationRow>;
};

export const notificationsDataView = dataView<NotificationsRecord>("Notifications")({
  id: true,
  asks: true,
  rows: true,
});

export type Notifications = Entity<typeof notificationsDataView, "Notifications">;

/** What the viewer's bell shows. Anyone else's id loads nothing. */
export const notificationsType = fateType<NotificationsRecord>({
  view: notificationsDataView,
  byIds: async ({ ctx, ids }) => {
    const reader = await getFeedReader(ctx);
    const id = String(reader?.userId);

    return reader && ids.includes(id)
      ? [
          {
            id,
            ...(await findNotifications(reader)),
          },
        ]
      : [];
  },
  root: {
    name: "notifications",
    id: async (ctx) => {
      const reader = await getFeedReader(ctx);

      return reader ? String(reader.userId) : null;
    },
  },
});

export default [notificationsType];
