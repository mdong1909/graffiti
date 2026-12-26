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
}: CreateWorkflowJobIoOptions): JobRunIO => {
  const logger = createJobLogger(instanceId);

  // Logged inside the step, because Cloudflare retries a failed one for minutes before the job hears of it, and a job
  // whose Worker runs out of time or memory never does.
  const logFailure = async <T>(task: string, callback: () => Promise<T>) => {
    try {
      return await callback();
    } catch (error) {
      logger.error({ err: error, task }, "Job task failed");

      throw error;
    }
  };

  return {
    // Results are wrapped so a task that returns nothing still persists as an object.
    runTask: async (cacheKey, callback) => {
      const result = await step.do<StepResult>(cacheKey, async () => {
        const value = await logFailure(cacheKey, async () =>
          withEmailIdempotencyScope(buildJobInstanceId(instanceId, cacheKey), callback),
        );

        return { value: value ?? null };
      });

      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- The wrapped value is what this task's own callback returned.
      return (result.value ?? undefined) as Awaited<ReturnType<typeof callback>>;
    },
    triggerJob: async (cacheKey, options) => {
      await step.do(cacheKey, async () => {
        await logFailure(cacheKey, async () =>
          startJob({
            ...options,
            id: options.id ?? buildJobInstanceId(instanceId, cacheKey),
          }),
        );

        return { value: null };
      });
    },
    wait: async (cacheKey, ms) => {
      await step.sleep(cacheKey, ms);
    },
    logger,
  };
};
