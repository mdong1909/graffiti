import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { teamSettingsRequest } from "../../../../src/client/team/views";
import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requirePermission } from "../../../../src/server/require-permission";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "estate.manage");

  const page = await loadFatePage(c, (fate) => fate.request(teamSettingsRequest()));

  return page;
});

export const head = defineHead(() => ({
  title: "Email Preferences",
}));
