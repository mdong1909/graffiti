import { feedbackReportSchema } from "@graffiti/shared/feedback/feedback.ts";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { readRecord, viewerMutation } from "../../server/fate/define";
import { sendFeedback } from "./storage.server";

type SentFeedbackRecord = {
  id: string;
};

/**
 * What sending feedback answers. Never readable by id.
 */
export const sentFeedbackDataView = dataView<SentFeedbackRecord>("SentFeedback")({
  id: true,
});

export type SentFeedback = Entity<typeof sentFeedbackDataView, "SentFeedback">;

export const feedbackMutations = {
  /** Sends feedback. Its files follow, one request each, through `routes/api/feedback/[id]`. */
  "feedback.send": viewerMutation({
    type: "SentFeedback",
    input: feedbackReportSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const id = await sendFeedback(viewer.id, input);
      return await readRecord(
        ctx,
        sentFeedbackDataView,
        {
          id,
        },
        selection,
      );
    },
  }),
};
