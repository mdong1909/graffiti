import { view } from "react-fate";

import type { Notifications } from "../../server/fate/server";

export const NotificationsView = view<Notifications>()({
  id: true,
  asks: true,
  rows: true,
});

/** The bell by id alone, for the answer to marking something as read, which the page keeps track of itself. */
export const NotificationsIdView = view<Notifications>()({
  id: true,
});
