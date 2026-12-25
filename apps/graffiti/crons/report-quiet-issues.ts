import "../src/server/setup";
import { defineScheduled } from "void";

import { CRON_JOB_NAMES } from "../src/server/jobs/cron-jobs";
import { startScheduledJob } from "../src/server/jobs/void-job-provider";

// At 08:07 every day in Singapore.
export const cron = "7 0 * * *";

export default defineScheduled(async (controller) => {
  await startScheduledJob({
    name: CRON_JOB_NAMES.reportQuietIssues,
    scheduledTime: controller.scheduledTime,
  });
});
