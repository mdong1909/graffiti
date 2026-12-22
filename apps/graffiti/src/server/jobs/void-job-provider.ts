import type { SimpleTriggerJobOptions } from "@graffiti/server/jobs/_internal/job.ts";
import type { JobProvider } from "@graffiti/server/jobs/base.ts";
import {
  buildCronJobInstanceId,
  buildJobInstanceId,
  isDuplicateInstanceError,
} from "@graffiti/server/jobs/ids.ts";

import RunJob from "../../../workflows/run-job";

/**
 * Starts one `run-job` instance. The id is what makes a start safe to repeat: an id that already
 * exists means the same run was started before, which is success.
 */
export const startJobInstance = async ({
  id,
  name,
  payload,
}: SimpleTriggerJobOptions & { id: string }) => {
  try {
    await RunJob.create({
      id,
      params: {
        name,
        payload,
      },
    });
  } catch (error) {
    if (!isDuplicateInstanceError(error)) {
      throw error;
    }
  }
};

export const startScheduledJob = async ({
  name,
  scheduledTime,
}: {
  name: string;
  scheduledTime: number;
}) => {
  await startJobInstance({
    id: buildCronJobInstanceId(name, scheduledTime),
    name,
    payload: {},
  });
};

export const voidJobProvider: JobProvider = {
  triggerJob: async ({ id, name, payload }) => {
    await startJobInstance({
      id: id ? buildJobInstanceId(id) : buildJobInstanceId(name, crypto.randomUUID()),
      name,
      payload,
    });
  },
};
