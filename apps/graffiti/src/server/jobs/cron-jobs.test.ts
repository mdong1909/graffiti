import { jobs } from '@graffiti/lib/jobs/client';
import { describe, expect, it } from 'vite-plus/test';

import { CRON_JOB_NAMES } from './cron-jobs';

describe('CRON_JOB_NAMES', () => {
  it('names only jobs the registry knows', () => {
    for (const name of Object.values(CRON_JOB_NAMES)) {
      expect(jobs.getDefinition(name)?.trigger.name).toBe(name);
    }
  });
});
