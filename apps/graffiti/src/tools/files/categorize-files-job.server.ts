import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const CATEGORIZE_FILE_JOB_ID = "internal.categorize-file";

const ZCategorizeFileSchema = z.object({
  fileId: z.string(),
});

/** Has the AI pick a new upload's categories, after reading a PDF that no browser has. When it fails, the file stays uncategorized. */
export const CATEGORIZE_FILE_JOB_DEFINITION = {
  id: CATEGORIZE_FILE_JOB_ID,
  name: "Categorize File",
  version: "1.0.0",
  trigger: {
    name: CATEGORIZE_FILE_JOB_ID,
    schema: ZCategorizeFileSchema,
  },
  handler: async ({ payload: { fileId }, io }) => {
    const { askClefFlash } = await import("@graffiti/server/ai/clef-flash.ts");
    const { extractEvidence } = await import("./filing-evidence.server");
    const { categorizeFile, recordCategorizingFailed } = await import("./categorize-files.server");
    const { hasBrowser, openPage } = await import("@graffiti/server/browser/browser-run.ts");
    const { readUnreadPdf } = await import("./read-unread-pdf.server");

    try {
      if (hasBrowser()) {
        await io.runTask("read", async () => await readUnreadPdf({ fileId, openPage }));
      }

      await io.runTask(
        "categorize",
        async () => await categorizeFile({ fileId, ask: askClefFlash, extract: extractEvidence }),
      );
    } catch (error) {
      // After its last retry, so the log says it once.
      await io.runTask("record-failure", async () => await recordCategorizingFailed(fileId));

      throw error;
    }
  },
} as const satisfies JobDefinition<
  typeof CATEGORIZE_FILE_JOB_ID,
  z.infer<typeof ZCategorizeFileSchema>
>;

// The id is older than files having several tags. Runs already queued are found by it.
const CHECK_FILES_FOR_CATEGORY_JOB_ID = "internal.check-uncategorized-files";

const ZCheckFilesForCategorySchema = z.object({
  estateId: z.number(),
  categoryId: z.string(),
});

const BATCH_SIZE = 10;

/** Asks about one category, new or reworded, for every file of the estate with no answer about it yet. */
export const CHECK_FILES_FOR_CATEGORY_JOB_DEFINITION = {
  id: CHECK_FILES_FOR_CATEGORY_JOB_ID,
  name: "Check Files For Category",
  version: "1.0.0",
  trigger: {
    name: CHECK_FILES_FOR_CATEGORY_JOB_ID,
    schema: ZCheckFilesForCategorySchema,
  },
  handler: async ({ payload: { estateId, categoryId }, io }) => {
    const { askClefFlash } = await import("@graffiti/server/ai/clef-flash.ts");
    const { categorizeFile, findFileIdsWithoutAnswer } = await import("./categorize-files.server");

    let afterId = "";
    let batch = 0;
    let fileIds: Array<string>;

    do {
      batch += 1;

      const from = afterId;

      fileIds = await io.runTask(
        `find-batch-${batch}`,
        async () =>
          await findFileIdsWithoutAnswer({
            estateId,
            categoryId,
            afterId: from,
            limit: BATCH_SIZE,
          }),
      );

      // A task each, so one that fails is tried again without the others, whose logs would say it twice.
      await Promise.all(
        fileIds.map(
          async (fileId) =>
            await io.runTask(
              `check-${fileId}`,
              async () =>
                await categorizeFile({ fileId, categoryIds: [categoryId], ask: askClefFlash }),
            ),
        ),
      );

      afterId = fileIds.at(-1) ?? afterId;
    } while (fileIds.length >= BATCH_SIZE);
  },
} as const satisfies JobDefinition<
  typeof CHECK_FILES_FOR_CATEGORY_JOB_ID,
  z.infer<typeof ZCheckFilesForCategorySchema>
>;
