import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  readUploadType,
  UNSUPPORTED_UPLOAD,
  UPLOAD_TYPE_BYTES,
} from "@graffiti/shared/files/file-types.ts";
import type { FileUploadContext, SendFileUpload } from "@graffiti/shared/upload/fileUploads.ts";
import { sendFile } from "@graffiti/shared/upload/sendFile.ts";
import type { useFateClient } from "react-fate";
import { z } from "zod";

import { compressPdf } from "./compress-pdf";
import { readUpload } from "./read-upload";
import { FileCopyView, fileCopyRequest } from "./views";

type FateClient = ReturnType<typeof useFateClient>;

/** Adds a PDF or photo to the estate's files, and gives the file's id. */
export const sendEstateFile = async (picked: File, context: FileUploadContext) => {
  const answer = await postFile(picked, context, { sha256: await hashFile(picked) });

  return ZAddedSchema.parse(answer).id;
};

/** Adds one the estate doesn't have yet, or any once copies are allowed. */
export const sendNewEstateFile = async (
  fate: FateClient,
  picked: File,
  context: FileUploadContext,
): ReturnType<SendFileUpload> => {
  const answer = await addNewFile(fate, picked, context);

  return "copyOf" in answer ? answer : null;
};

/** Gives the id of the very file when the estate has it already, and otherwise adds it. */
export const findOrSendEstateFile = async (
  fate: FateClient,
  picked: File,
  context: FileUploadContext,
) => {
  const answer = await addNewFile(fate, picked, context);

  return "copyOf" in answer ? answer.copyOf.id : answer.id;
};

const addNewFile = async (fate: FateClient, picked: File, context: FileUploadContext) => {
  // Before it's read whole and sent: it can be a large video dropped among PDFs.
  const start = new Uint8Array(await picked.slice(0, UPLOAD_TYPE_BYTES).arrayBuffer());

  if (!readUploadType(start)) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: UNSUPPORTED_UPLOAD,
    });
  }

  const sha256 = await hashFile(picked);

  if (context.isCopyAllowed) {
    return await postFile(picked, context, { sha256 });
  }

  // Before a large file is made smaller and sent. The server looks again, so one that can't be asked about still goes.
  const copyOf = await findCopy(fate, sha256).catch(() => null);

  return copyOf ? { copyOf } : await postFile(picked, context, { sha256, refuseCopy: "1" });
};

const findCopy = async (fate: FateClient, sha256: string) => {
  const { fileCopy } = await fate.request(fileCopyRequest(sha256), { mode: "network-only" });

  if (!fileCopy) {
    return null;
  }

  const { data } = await fate.readView(FileCopyView, fileCopy);

  return { id: data.fileId, name: data.name };
};

const postFile = async (
  picked: File,
  { signal, progress, batchId }: FileUploadContext,
  fields: Record<string, string>,
) => {
  // Before it is sent, so a large PDF can fit under the limit.
  const file = await compressPdf(picked, { signal });

  return await sendFile("/api/files/upload", {
    file,
    fields: {
      ...fields,
      batchId,
      // For the file's log.
      ...(file.size < picked.size && { originalSize: String(picked.size) }),
    },
    attachments: await readUpload(file),
    signal,
    progress,
    answer: ZUploadAnswerSchema,
  });
};

/** Its SHA-256, in hex. */
const hashFile = async (file: File) => {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());

  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
};

const ZAddedSchema = z.object({
  id: z.string(),
});

const ZUploadAnswerSchema = z.union([
  ZAddedSchema,
  z.object({
    copyOf: z.object({
      id: z.string(),
      name: z.string(),
    }),
  }),
]);
