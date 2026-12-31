import "../src/server/setup";
import { defineScheduled } from "void";

import { CRON_JOB_NAMES } from "../src/server/jobs/cron-jobs";
import { startScheduledJob } from "../src/server/jobs/void-job-provider";

// Often, so the files from before it are all read within days.
export const cron = "*/15 * * * *";

export default defineScheduled(async (controller) => {
  await startScheduledJob({
    name: CRON_JOB_NAMES.readFileTexts,
    scheduledTime: controller.scheduledTime,
  });
});
