import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const EMPTY_FILES_TRASH_JOB_DEFINITION_ID = "internal.empty-files-trash";

const EMPTY_FILES_TRASH_JOB_DEFINITION_SCHEMA = z.object({});

type TEmptyFilesTrashJobDefinition = z.infer<typeof EMPTY_FILES_TRASH_JOB_DEFINITION_SCHEMA>;

const BATCH_SIZE = 50;

/** Removes files that have been in the trash for 30 days, and their PDFs. */
export const EMPTY_FILES_TRASH_JOB_DEFINITION = {
  id: EMPTY_FILES_TRASH_JOB_DEFINITION_ID,
  name: "Empty Files Trash",
  version: "1.0.0",
  trigger: {
    name: EMPTY_FILES_TRASH_JOB_DEFINITION_ID,
    schema: EMPTY_FILES_TRASH_JOB_DEFINITION_SCHEMA,
  },
  handler: async ({ io }) => {
    const { emptyTrash } = await import("./trash.server");

    let deleted: number;
    let batch = 0;

    do {
      batch += 1;

      deleted = await io.runTask(
        `empty-batch-${batch}`,
        async () => await emptyTrash(new Date(), BATCH_SIZE),
      );
    } while (deleted >= BATCH_SIZE);
  },
} as const satisfies JobDefinition<
  typeof EMPTY_FILES_TRASH_JOB_DEFINITION_ID,
  TEmptyFilesTrashJobDefinition
>;
