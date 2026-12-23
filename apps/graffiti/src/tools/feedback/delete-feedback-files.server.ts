import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const DELETE_FEEDBACK_FILES_JOB_DEFINITION_ID = "internal.delete-feedback-files";

const DELETE_FEEDBACK_FILES_JOB_DEFINITION_SCHEMA = z.object({});

type TDeleteFeedbackFilesJobDefinition = z.infer<
  typeof DELETE_FEEDBACK_FILES_JOB_DEFINITION_SCHEMA
>;

const BATCH_SIZE = 50;

/** Deletes feedback files past their 90 days. What was written stays. */
export const DELETE_FEEDBACK_FILES_JOB_DEFINITION = {
  id: DELETE_FEEDBACK_FILES_JOB_DEFINITION_ID,
  name: "Delete Feedback Files",
  version: "1.0.0",
  trigger: {
    name: DELETE_FEEDBACK_FILES_JOB_DEFINITION_ID,
    schema: DELETE_FEEDBACK_FILES_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ io }) => {
    const { deleteOldFeedbackFiles } = await import("./storage.server");

    let deleted: number;
    let batch = 0;

    do {
      batch += 1;

      deleted = await io.runTask(
        `delete-batch-${batch}`,
        async () => await deleteOldFeedbackFiles(new Date(), BATCH_SIZE),
      );
    } while (deleted >= BATCH_SIZE);
  },
} as const satisfies JobDefinition<
  typeof DELETE_FEEDBACK_FILES_JOB_DEFINITION_ID,
  TDeleteFeedbackFilesJobDefinition
>;
