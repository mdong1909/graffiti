import "../src/server/setup";
import { defineScheduled } from "void";

import { CRON_JOB_NAMES } from "../src/server/jobs/cron-jobs";
import { startScheduledJob } from "../src/server/jobs/void-job-provider";

// Once a day.
export const cron = "41 9 * * *";

export default defineScheduled(async (controller) => {
  await startScheduledJob({
    name: CRON_JOB_NAMES.deleteFeedbackFiles,
    scheduledTime: controller.scheduledTime,
  });
});
