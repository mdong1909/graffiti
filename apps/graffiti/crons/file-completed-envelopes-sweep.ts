import "../src/server/setup";
import { defineScheduled } from "void";

import { CRON_JOB_NAMES } from "../src/server/jobs/cron-jobs";
import { startScheduledJob } from "../src/server/jobs/void-job-provider";

// Every hour, off the quarter hours the other sweeps run on.
export const cron = "7 * * * *";

export default defineScheduled(async (controller) => {
  await startScheduledJob({
    name: CRON_JOB_NAMES.fileCompletedEnvelopesSweep,
    scheduledTime: controller.scheduledTime,
  });
});
