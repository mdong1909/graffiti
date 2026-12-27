import { isClefFlashOn } from "@graffiti/server/ai/clef-flash.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { envelopeItems } from "../../../db/schema/index";
import { jobs } from "../../server/jobs/client";
import {
  CATEGORIZE_FILE_JOB_DEFINITION,
  CHECK_UNCATEGORIZED_FILES_JOB_DEFINITION,
} from "./categorize-files-job.server";

/** Has the AI pick a file's categories in the background. Call it once the upload is committed. */
export const startCategorizingFile = async (fileId: string) =>
  await start({
    name: CATEGORIZE_FILE_JOB_DEFINITION.trigger.name,
    payload: {
      fileId,
    },
  });

/** The same for the files a new envelope brought in. */
export const startCategorizingEnvelope = async (envelopeId: string) => {
  const items = await db
    .select({
      fileId: envelopeItems.fileId,
    })
    .from(envelopeItems)
    .where(eq(envelopeItems.envelopeId, envelopeId));

  for (const { fileId } of items) {
    await startCategorizingFile(fileId);
  }
};

/** Has the AI look for files that a new or reworded category fits, among the ones in none. */
export const startCheckingUncategorized = async (estateId: number, categoryId: string) =>
  await start({
    name: CHECK_UNCATEGORIZED_FILES_JOB_DEFINITION.trigger.name,
    payload: {
      estateId,
      categoryId,
    },
  });

/** Never fails: what the person did is saved, and a file without a category is still listed. */
const start = async (job: Parameters<typeof jobs.triggerJob>[0]) => {
  if (!isClefFlashOn()) {
    return;
  }

  try {
    await jobs.triggerJob(job);
  } catch (error) {
    logger.warn({ err: error, job: job.name }, "Failed to start categorizing files");
  }
};
