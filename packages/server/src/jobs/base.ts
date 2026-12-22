import type { SimpleTriggerJobOptions } from "./_internal/job.ts";

/**
 * Starts a job somewhere that can run it. The app registers one, because `packages/*` never import
 * `void/workflows`.
 */
export type JobProvider = {
  triggerJob: (options: SimpleTriggerJobOptions) => Promise<void>;
};
