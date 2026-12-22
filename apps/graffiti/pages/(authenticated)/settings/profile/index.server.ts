import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { viewerTeamEmailRequest } from "../../../../src/client/team/views";
import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requireSession } from "../../../../src/server/require-session";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Profile" }));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);

  const page = await loadFatePage(c, (fate) => fate.request(viewerTeamEmailRequest()));

  return {
    ...page,
    userId: user.id,
  };
});
