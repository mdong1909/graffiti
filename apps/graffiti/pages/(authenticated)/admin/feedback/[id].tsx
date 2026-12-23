import { AppFatePage } from "~/client/fate/app-fate-page";
import { AdminFeedbackDetails } from "~/tools/feedback/admin-feedback-details";

import type { Props } from "./[id].server";

export default function AdminFeedbackPage({ feedbackId, ...page }: Props) {
  return (
    <AppFatePage {...page} record={feedbackId}>
      {(mode) => <AdminFeedbackDetails feedbackId={feedbackId} mode={mode} />}
    </AppFatePage>
  );
}
