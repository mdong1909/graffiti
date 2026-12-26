import "../src/server/setup";
import { defineScheduled } from "void";

import { CRON_JOB_NAMES } from "../src/server/jobs/cron-jobs";
import { startScheduledJob } from "../src/server/jobs/void-job-provider";

// Every 5 minutes, so an issue closes soon after its tender does.
export const cron = "*/5 * * * *";

export default defineScheduled(async (controller) => {
  await startScheduledJob({
    name: CRON_JOB_NAMES.followContractsAndTenders,
    scheduledTime: controller.scheduledTime,
  });
});
