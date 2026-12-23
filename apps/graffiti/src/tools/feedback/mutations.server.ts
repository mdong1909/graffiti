import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { feedbackReportSchema } from "@graffiti/shared/feedback/feedback.ts";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { readRecord, viewerMutation } from "../../server/fate/define";
import { sendFeedback } from "./storage.server";

type SentFeedbackRecord = {
  id: string;
  /**
   * Its page, for a sender who may open the admin pages. Null for everyone else.
   */
  url: string | null;
};

/**
 * What sending feedback answers. Never readable by id.
 */
export const sentFeedbackDataView = dataView<SentFeedbackRecord>("SentFeedback")({
  id: true,
  url: true,
});

export type SentFeedback = Entity<typeof sentFeedbackDataView, "SentFeedback">;

export const feedbackMutations = {
  /** Sends feedback. Its files follow, one request each, through `routes/api/feedback/[id]`. */
  "feedback.send": viewerMutation({
    type: "SentFeedback",
    input: feedbackReportSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const id = await sendFeedback(viewer.id, input);
      const membership = await ctx.getMembership();
      const canOpen = membership !== null && hasPermission(membership.role, "site.manage");

      return await readRecord(
        ctx,
        sentFeedbackDataView,
        {
          id,
          url: canOpen ? `/admin/feedback/${id}` : null,
        },
        selection,
      );
    },
  }),
};
