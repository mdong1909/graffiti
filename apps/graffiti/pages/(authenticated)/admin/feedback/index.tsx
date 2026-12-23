import { AppFatePage } from "~/client/fate/app-fate-page";
import { AdminFeedbackList } from "~/tools/feedback/admin-feedback-list";

import type { Props } from "./index.server";

export default function AdminFeedbackListPage(page: Props) {
  return (
    <AppFatePage {...page} record="admin-feedback">
      {() => <AdminFeedbackList />}
    </AppFatePage>
  );
}
