import { view } from "react-fate";

import type { Notifications } from "../../server/fate/server";

export const NotificationsView = view<Notifications>()({
  id: true,
  rows: true,
});
