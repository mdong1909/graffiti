import { isClefFlashOn } from "@graffiti/server/ai/clef-flash.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { envelopeItems } from "../../../db/schema/index";
import { jobs } from "../../server/jobs/client";
import {
  CATEGORIZE_FILE_JOB_DEFINITION,
  CHECK_FILES_FOR_CATEGORY_JOB_DEFINITION,
} from "./categorize-files-job.server";

/** Has the AI pick a file's categories in the background. Call it once the upload is committed. */
export const startCategorizingFile = async (fileId: string, required = false) =>
  await start(
    {
      name: CATEGORIZE_FILE_JOB_DEFINITION.trigger.name,
      payload: {
        fileId,
      },
    },
    required,
  );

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

/** Has the AI look for files that a new or reworded category fits, among the ones with no answer about it. */
export const startCheckingFiles = async (estateId: number, categoryId: string) =>
  await start({
    name: CHECK_FILES_FOR_CATEGORY_JOB_DEFINITION.trigger.name,
    payload: {
      estateId,
      categoryId,
    },
  });

/** Uploads can still succeed if the queue is down. An explicit recheck must report the failure. */
const start = async (job: Parameters<typeof jobs.triggerJob>[0], required = false) => {
  if (!isClefFlashOn()) {
    if (required) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "Classification unavailable",
        userMessage: "File classification is turned off.",
      });
    }
    return;
  }

  try {
    await jobs.triggerJob(job);
  } catch (error) {
    if (required) {
      throw error;
    }
    logger.warn({ err: error, job: job.name }, "Failed to start categorizing files");
  }
};
