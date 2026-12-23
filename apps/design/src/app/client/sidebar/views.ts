import { view } from "react-fate";

import type { Viewer } from "../../records.ts";

/** The sidebar saved to the signed-in user's account. */
export const SidebarView = view<Viewer>()({
  id: true,
  sidebar: true,
});

/** The tools the signed-in user opened most recently, from the server's visit history. */
export const RecentToolsView = view<Viewer>()({
  id: true,
  recentTools: true,
});
