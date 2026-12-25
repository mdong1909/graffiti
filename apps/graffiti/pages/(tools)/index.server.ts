import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { loadFatePage } from "../../src/server/fate/page-reads";
import { requireSession } from "../../src/server/require-session";
import { getActiveMembership } from "../../src/server/team/get-active-team";
import { filesRequest } from "../../src/tools/files/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Files" }));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);

  // Every role may see the files. Without a membership there are none, and the settings show invitations waiting.
  if (!(await getActiveMembership(user.id))) {
    return c.redirect("/settings");
  }

  return await loadFatePage(c, (fate) => fate.request(filesRequest()));
});
