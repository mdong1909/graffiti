import type { FileUploadContext } from "@graffiti/shared/upload/fileUploads.ts";
import { sendFile } from "@graffiti/shared/upload/sendFile.ts";
import { z } from "zod";

import { readUpload } from "./read-upload";

/** Adds a PDF or photo to the estate's files, and gives the file's id. */
export const sendEstateFile = async (file: File, { signal, progress }: FileUploadContext) => {
  const { id } = await sendFile("/api/files/upload", {
    file,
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
