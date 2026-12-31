import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const READ_FILE_TEXTS_JOB_ID = "internal.read-file-texts";

const ZReadFileTextsSchema = z.object({});

/** Reads the words of uploads that the server hasn't yet, a few at a time, so search finds what is on every page. */
export const READ_FILE_TEXTS_JOB_DEFINITION = {
  id: READ_FILE_TEXTS_JOB_ID,
  name: "Read File Texts",
  version: "1.0.0",
  trigger: {
    name: READ_FILE_TEXTS_JOB_ID,
    schema: ZReadFileTextsSchema,
  },
  handler: async ({ io }) => {
    const { logger } = await import("@graffiti/shared/utils/logger.ts");
    const { findUnreadTextIds, readFileText } = await import("./read-file-texts.server");

    const versionIds = await io.runTask("find", async () => await findUnreadTextIds());

    for (const versionId of versionIds) {
      await io.runTask(`read-${versionId}`, async () => {
        try {
          await readFileText(versionId, new Date());
        } catch (error) {
          // The rest still get their turn, and this one another next time.
          logger.warn({ err: error, versionId }, "Failed to read a file's words");
        }
      });
    }
  },
} as const satisfies JobDefinition<
  typeof READ_FILE_TEXTS_JOB_ID,
  z.infer<typeof ZReadFileTextsSchema>
>;
