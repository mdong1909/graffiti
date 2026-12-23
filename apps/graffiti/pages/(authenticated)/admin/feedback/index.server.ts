import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { parseUrlFilters } from "../../../../src/client/url/use-url-filters";
import { loadFatePage } from "../../../../src/server/fate/page-reads";
import { requirePermission } from "../../../../src/server/require-permission";
import {
  adminFeedbackPageRequest,
  FEEDBACK_URL_FILTERS,
  toFeedbackFilters,
} from "../../../../src/tools/feedback/views";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Feedback" }));

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "site.manage");

  const filters = toFeedbackFilters(
    parseUrlFilters(FEEDBACK_URL_FILTERS, new URL(c.req.url).searchParams),
  );

  return await loadFatePage(c, (fate) => fate.request(adminFeedbackPageRequest(filters)));
});
