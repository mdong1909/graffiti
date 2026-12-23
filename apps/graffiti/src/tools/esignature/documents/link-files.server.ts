import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, inArray } from "drizzle-orm";

import type { Tx } from "../../../../db/client";
import { envelopeItems, envelopes } from "../../../../db/schema/index";
import { insertUploadedFile, lockFiles } from "../../files/add-file.server";
import type { StoredUpload } from "../../files/add-file.server";

/** The file an envelope item is about: one the estate has, or an upload to make one of. */
export type ItemFile = { fileId: string } | StoredUpload;

/**
 * The ids of the files a new envelope is about, in the order given. Refuses a file that is signed or already in a live
 * request, under a lock on it, so two requests at once can't both take it. The envelope must be locked or new.
 */
export const linkFiles = async (
  tx: Tx,
  {
    teamId,
    uploadedById,
    itemFiles,
  }: { teamId: number; uploadedById: number; itemFiles: ReadonlyArray<ItemFile> },
) => {
  const existingIds = itemFiles.flatMap((file) => ("fileId" in file ? file.fileId : []));

  await assertFilesCanBeSigned(tx, teamId, existingIds);

  const fileIds: Array<string> = [];

  for (const file of itemFiles) {
    fileIds.push(
      "fileId" in file
        ? file.fileId
        : await insertUploadedFile(tx, {
            ...file,
            teamId,
            uploadedById,
          }),
    );
  }

  return fileIds;
};

const assertFilesCanBeSigned = async (tx: Tx, teamId: number, fileIds: ReadonlyArray<string>) => {
  if (fileIds.length === 0) {
    return;
  }

  const locked = await lockFiles(tx, teamId, fileIds);

  if (locked.length !== fileIds.length) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "File not found",
    });
  }

  const live = await tx
    .select({
      id: envelopeItems.id,
    })
    .from(envelopeItems)
    .innerJoin(envelopes, eq(envelopes.id, envelopeItems.envelopeId))
    .where(
      and(
        inArray(envelopeItems.fileId, [...fileIds]),
        inArray(envelopes.status, LIVE_REQUEST_STATUSES),
      ),
    )
    .limit(1);

  if (live.length > 0 || locked.some(({ signedAt }) => signedAt !== null)) {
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
