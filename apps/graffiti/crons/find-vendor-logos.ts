import "../src/server/setup";
import { defineScheduled } from "void";

import { CRON_JOB_NAMES } from "../src/server/jobs/cron-jobs";
import { startScheduledJob } from "../src/server/jobs/void-job-provider";

// At 05:19 every day in Singapore.
export const cron = "19 21 * * *";

export default defineScheduled(async (controller) => {
  await startScheduledJob({
    name: CRON_JOB_NAMES.findVendorLogos,
    scheduledTime: controller.scheduledTime,
  });
});
