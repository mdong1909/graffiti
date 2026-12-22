import { withEmailIdempotencyScope } from "@graffiti/email/idempotency-scope";

import { createJobLogger } from "./_internal/job-logger.ts";
import type { JobRunIO, SimpleTriggerJobOptions } from "./_internal/job.ts";
import { buildJobInstanceId } from "./ids.ts";

/**
 * The slice of a Cloudflare `WorkflowStep` the jobs use, so this file needs no `void/*` types.
 */
export type JobStep = {
  do: <T>(name: string, callback: () => Promise<T>) => Promise<T>;
  sleep: (name: string, durationMs: number) => Promise<void>;
};

export type CreateWorkflowJobIoOptions = {
  /**
   * The Workflow instance id, which names this run in the logs and in child job ids.
   */
  instanceId: string;
  step: JobStep;
  /**
   * Starts a job instance. It must treat a repeated `id` as success.
   */
  startJob: (options: SimpleTriggerJobOptions & { id: string }) => Promise<void>;
};

type StepResult = {
  value: unknown;
};

export const createWorkflowJobIo = ({
  instanceId,
  step,
  startJob,
}: CreateWorkflowJobIoOptions): JobRunIO => ({
  // Results are wrapped so a task that returns nothing still persists as an object.
  runTask: async (cacheKey, callback) => {
    const result = await step.do<StepResult>(cacheKey, async () => {
      const value = await withEmailIdempotencyScope(
        buildJobInstanceId(instanceId, cacheKey),
        callback,
      );

      return { value: value ?? null };
    });

    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- The wrapped value is what this task's own callback returned.
    return (result.value ?? undefined) as Awaited<ReturnType<typeof callback>>;
  },
  triggerJob: async (cacheKey, options) => {
    await step.do(cacheKey, async () => {
      await startJob({
        ...options,
        id: options.id ?? buildJobInstanceId(instanceId, cacheKey),
      });

      return { value: null };
    });
  },
  wait: async (cacheKey, ms) => {
    await step.sleep(cacheKey, ms);
  },
  logger: createJobLogger(instanceId),
});
