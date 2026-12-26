import type { FileUploadContext } from "@graffiti/shared/upload/fileUploads.ts";
import { sendFile } from "@graffiti/shared/upload/sendFile.ts";
import { z } from "zod";

import { compressPdf } from "./compress-pdf";
import { readUpload } from "./read-upload";

/** Adds a PDF or photo to the estate's files, and gives the file's id. */
export const sendEstateFile = async (picked: File, { signal, progress }: FileUploadContext) => {
  // Before it is sent, so a large PDF can fit under the limit.
  const file = await compressPdf(picked, { signal });

  const { id } = await sendFile("/api/files/upload", {
    file,
    // For the file's log.
    ...(file.size < picked.size && { fields: { originalSize: String(picked.size) } }),
    attachments: await readUpload(file),
    signal,
    progress,
    answer: ZUploadAnswerSchema,
  });

  return id;
};

const ZUploadAnswerSchema = z.object({
  id: z.string(),
});
