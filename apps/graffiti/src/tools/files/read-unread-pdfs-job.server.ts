import type { JobDefinition } from "@graffiti/server/jobs/_internal/job.ts";
import { z } from "zod";

const READ_UNREAD_PDFS_JOB_ID = "internal.read-unread-pdfs";

const ZReadUnreadPdfsSchema = z.object({});

/** Tries the week's PDFs that nobody's browser read again, as when Browser Run was down, and has the AI tag them. */
export const READ_UNREAD_PDFS_JOB_DEFINITION = {
  id: READ_UNREAD_PDFS_JOB_ID,
  name: "Read Unread PDFs",
  version: "1.0.0",
  trigger: {
    name: READ_UNREAD_PDFS_JOB_ID,
    schema: ZReadUnreadPdfsSchema,
  },
  handler: async ({ io }) => {
    const { hasBrowser, openPage } = await import("@graffiti/server/browser/browser-run.ts");
    const { logger } = await import("@graffiti/shared/utils/logger.ts");
    const { findUnreadPdfIds, readUnreadPdf } = await import("./read-unread-pdf.server");
    const { startCategorizingFile } = await import("./start-categorizing.server");

    if (!hasBrowser()) {
      return;
    }

    const fileIds = await io.runTask("find", async () => await findUnreadPdfIds(new Date()));

    // One after another, because Browser Run opens only so many pages at once.
    for (const fileId of fileIds) {
      await io.runTask(`read-${fileId}`, async () => {
        try {
          if (await readUnreadPdf({ fileId, openPage })) {
            await startCategorizingFile(fileId);
          }
        } catch (error) {
          // The rest still get their turn, and this one another tomorrow.
          logger.warn({ err: error, fileId }, "Failed to read a PDF again");
        }
      });
    }
  },
} as const satisfies JobDefinition<
  typeof READ_UNREAD_PDFS_JOB_ID,
  z.infer<typeof ZReadUnreadPdfsSchema>
>;
