import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const DELETE_OLD_SEARCH_LOGS_JOB_DEFINITION_ID = "internal.delete-old-search-logs";

const DELETE_OLD_SEARCH_LOGS_JOB_DEFINITION_SCHEMA = z.object({});

type TDeleteOldSearchLogsJobDefinition = z.infer<
  typeof DELETE_OLD_SEARCH_LOGS_JOB_DEFINITION_SCHEMA
>;

const BATCH_SIZE = 1000;

/** Deletes logged searches past their 90 days. */
export const DELETE_OLD_SEARCH_LOGS_JOB_DEFINITION = {
  id: DELETE_OLD_SEARCH_LOGS_JOB_DEFINITION_ID,
  name: "Delete Old Search Logs",
  version: "1.0.0",
  trigger: {
    name: DELETE_OLD_SEARCH_LOGS_JOB_DEFINITION_ID,
    schema: DELETE_OLD_SEARCH_LOGS_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ io }) => {
    const { deleteOldSearchLogs } = await import("../../../search/search-logs");

    let deleted: number;
    let batch = 0;

    do {
      batch += 1;

      deleted = await io.runTask(
        `delete-batch-${batch}`,
        async () => await deleteOldSearchLogs(new Date(), BATCH_SIZE),
      );
    } while (deleted >= BATCH_SIZE);
  },
} as const satisfies JobDefinition<
  typeof DELETE_OLD_SEARCH_LOGS_JOB_DEFINITION_ID,
  TDeleteOldSearchLogsJobDefinition
>;
