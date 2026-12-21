import '../src/server/setup';

import { defineScheduled } from 'void';

import { CRON_JOB_NAMES } from '../src/server/jobs/cron-jobs';
import { startScheduledJob } from '../src/server/jobs/void-job-provider';

// Daily at 03:00.
export const cron = '0 3 * * *';

export default defineScheduled(async (controller) => {
  await startScheduledJob({
    name: CRON_JOB_NAMES.cleanupAdminRuleMatches,
    scheduledTime: controller.scheduledTime,
  });
});
