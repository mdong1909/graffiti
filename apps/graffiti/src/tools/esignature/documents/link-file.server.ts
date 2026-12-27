import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { PDF_TYPE } from "@graffiti/shared/files/file-types.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, inArray } from "drizzle-orm";

import type { Tx } from "../../../../db/client";
import { envelopeItems, envelopes } from "../../../../db/schema/index";
import { insertUploadedFile, lockFiles } from "../../files/add-file.server";
import type { StoredUpload } from "../../files/add-file.server";

/** The file an envelope item is about: one the estate has, or an upload to make one of. */
export type ItemFile = { fileId: string } | StoredUpload;

/**
 * The id of the file a new envelope is about. Refuses one that is signed or already in a live request, under a lock on
 * it, so two requests at once can't both take it. The envelope must be locked or new.
 */
export const linkFile = async (
  tx: Tx,
  { estateId, uploadedById, file }: { estateId: number; uploadedById: number; file: ItemFile },
) => {
  if (!("fileId" in file)) {
    assertPdf(file.contentType);

    return await insertUploadedFile(tx, {
      ...file,
      estateId,
      uploadedById,
    });
  }

  await assertFileCanBeSigned(tx, estateId, file.fileId);

  return file.fileId;
};

const assertPdf = (contentType: string = PDF_TYPE) => {
  if (contentType !== PDF_TYPE) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Only a PDF can be signed",
      userMessage: "Only PDFs can be signed.",
      statusCode: 400,
    });
  }
};

const assertFileCanBeSigned = async (tx: Tx, estateId: number, fileId: string) => {
  const [locked] = await lockFiles(tx, estateId, [fileId]);

  if (!locked) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "File not found",
    });
  }

  assertPdf(locked.contentType);

  // It is encrypted, and what a request copies of a file isn't opened first.
  if (locked.bidId !== null) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "A bid can't be signed",
      userMessage:
        "A bid can’t be sent for signatures. Download it and upload it as a file of its own.",
      statusCode: 400,
    });
  }

  const live = await tx
    .select({
      id: envelopeItems.id,
    })
    .from(envelopeItems)
    .innerJoin(envelopes, eq(envelopes.id, envelopeItems.envelopeId))
    .where(and(eq(envelopeItems.fileId, fileId), inArray(envelopes.status, LIVE_REQUEST_STATUSES)))
    .limit(1);

  if (live.length > 0 || locked.signedAt !== null) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "The file is signed or already in a request for signatures",
      userMessage: "This file is already signed or out for signatures.",
      statusCode: 409,
    });
  }
};

/** A file in one of these can't join another request. After a refusal or a cancellation it can. */
const LIVE_REQUEST_STATUSES: Array<DocumentStatus> = [
  DocumentStatus.DRAFT,
  DocumentStatus.PENDING,
  DocumentStatus.COMPLETED,
];
