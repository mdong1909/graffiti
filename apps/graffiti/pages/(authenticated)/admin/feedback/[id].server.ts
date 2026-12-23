import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requirePermission } from "../../../../src/server/require-permission";
import { adminFeedbackRequest } from "../../../../src/tools/feedback/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Feedback" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "site.manage");

  const feedbackId = c.req.param("id") ?? "";

  const page = await loadFatePage(c, (fate) => fate.request(adminFeedbackRequest(feedbackId)));

  return {
    ...page,
    feedbackId,
  };
});
