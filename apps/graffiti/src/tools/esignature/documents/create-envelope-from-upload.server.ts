import { hashBytes } from "@graffiti/server/crypto/hash-bytes.ts";
import { insertFormValuesInPdf } from "@graffiti/server/pdf/insert-form-values-in-pdf.ts";
import { normalizePdf } from "@graffiti/server/pdf/normalize-pdf.ts";
import { readPdfUpload } from "@graffiti/server/pdf/read-pdf-upload.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import type { ZCreateEnvelopePayloadSchema } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { and, eq } from "drizzle-orm";
import type { z } from "zod";

import { db } from "../../../../db/client";
import { estates } from "../../../../db/schema/index";
import { putPdfFileServerSide } from "../../../server/upload/put-file";
import { deleteUnusedObjects, getStoredKeys, storeUpload } from "../../files/add-file.server";
import type { UploadParts } from "../../files/add-file.server";
import { startCategorizingEnvelope } from "../../files/start-categorizing.server";
import { createEnvelope } from "./create-envelope.server";
import { canSendInTeam } from "./team-membership.server";
import { discardWorkingCopies } from "./working-copies.server";

type CreateEnvelopeFromUploadOptions = {
  /**
   * Verified user ID.
   */
  userId: number;

  /**
   * Unverified team ID.
   */
  estateId: number;

  payload: z.infer<typeof ZCreateEnvelopePayloadSchema>;
  file: File;
  /** What the browser sent with it. */
  parts: UploadParts;
  apiRequestMetadata: ApiRequestMetadata;
};

/**
 * Creates a document from an uploaded PDF, which is normalized before it is stored.
 */
export const createEnvelopeFromUpload = async ({
  userId,
  estateId,
  payload,
  file,
  parts,
  apiRequestMetadata,
}: CreateEnvelopeFromUploadOptions) => {
  const { title, globalAccessAuth, formValues, recipients, meta, delegatedDocumentOwner } = payload;

  const team = await db.query.estates.findFirst({
    where: and(eq(estates.id, estateId), canSendInTeam(userId)),
    columns: {
      id: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Team not found",
    });
  }

  const uploaded = await readPdfUpload(file);

  const { pdf: normalized } = await normalizePdf(
    formValues
      ? await insertFormValuesInPdf({
          pdf: uploaded,
          formValues,
        })
      : uploaded,
  );

  const { documentData } = await putPdfFileServerSide({
    name: file.name,
    type: "application/pdf",
    arrayBuffer: async () => normalized,
  });

  const upload = await storeUpload({
    name: file.name,
    bytes: uploaded,
    ...parts,
  });

  const envelope = await createEnvelope({
    userId,
    estateId,
    data: {
      title,
      formValues,
      globalAccessAuth,
      recipients,
      pdf: {
        title: file.name,
        documentDataId: documentData.id,
        file: upload,
        sha256: hashBytes(uploaded),
      },
      delegatedDocumentOwner,
    },
    meta,
    requestMetadata: apiRequestMetadata,
  }).catch(async (error: unknown) => {
    await deleteUnusedObjects(getStoredKeys(upload));
    await discardWorkingCopies([documentData.id]);

    throw error;
  });

  await startCategorizingEnvelope(envelope.id);

  return {
    id: envelope.id,
  };
};
