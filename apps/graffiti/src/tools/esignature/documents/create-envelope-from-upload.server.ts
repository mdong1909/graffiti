import { insertFormValuesInPdf } from "@graffiti/server/pdf/insert-form-values-in-pdf.ts";
import { normalizePdf } from "@graffiti/server/pdf/normalize-pdf.ts";
import { readPdfUpload } from "@graffiti/server/pdf/read-pdf-upload.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { ZCreateEnvelopePayloadSchema } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { and, eq } from "drizzle-orm";
import type { z } from "zod";

import { db } from "../../../../db/client";
import { teams } from "../../../../db/schema/index";
import { putPdfFileServerSide } from "../../../server/upload/put-file";
import { deleteUnusedObjects, storeUpload } from "../../files/add-file.server";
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
  teamId: number;

  payload: z.infer<typeof ZCreateEnvelopePayloadSchema>;
  file: File;
  apiRequestMetadata: ApiRequestMetadata;
};

/**
 * Creates a document from an uploaded PDF, which is normalized before it is stored.
 */
export const createEnvelopeFromUpload = async ({
  userId,
  teamId,
  payload,
  file,
  apiRequestMetadata,
}: CreateEnvelopeFromUploadOptions) => {
  const { title, type, globalAccessAuth, formValues, recipients, meta, delegatedDocumentOwner } =
    payload;

  if (type !== EnvelopeType.DOCUMENT) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Templates are not supported",
    });
  }

  const team = await db.query.teams.findFirst({
    where: and(eq(teams.id, teamId), canSendInTeam(userId)),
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
    {
      flattenForm: true,
    },
  );

  const { documentData } = await putPdfFileServerSide({
    name: file.name,
    type: "application/pdf",
    arrayBuffer: async () => normalized,
  });

  const upload = await storeUpload({
    name: file.name,
    bytes: uploaded,
  });

  const envelope = await createEnvelope({
    userId,
    teamId,
    data: {
      type,
      title,
      formValues,
      globalAccessAuth,
      recipients,
      pdf: {
        title: file.name,
        documentDataId: documentData.id,
        file: upload,
      },
      delegatedDocumentOwner,
    },
    meta,
    requestMetadata: apiRequestMetadata,
  }).catch(async (error: unknown) => {
    await deleteUnusedObjects([upload.storageKey]);
    await discardWorkingCopies([documentData.id]);

    throw error;
  });

  return {
    id: envelope.id,
  };
};
