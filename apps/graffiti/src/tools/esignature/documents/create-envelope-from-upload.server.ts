import { insertFormValuesInPdf } from "@graffiti/server/pdf/insert-form-values-in-pdf.ts";
import { normalizePdf } from "@graffiti/server/pdf/normalize-pdf.ts";
import { readPdfUpload } from "@graffiti/server/pdf/read-pdf-upload.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { ZCreateEnvelopePayloadSchema } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { and, eq } from "drizzle-orm";
import { match, P } from "ts-pattern";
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
  files: Array<File>;
  apiRequestMetadata: ApiRequestMetadata;
};

/**
 * Creates a document from uploaded PDFs, as tRPC's `envelope.create` did: within the team's
 * envelope item limit, each PDF normalized before it is stored.
 */
export const createEnvelopeFromUpload = async ({
  userId,
  teamId,
  payload,
  files,
  apiRequestMetadata,
}: CreateEnvelopeFromUploadOptions) => {
  const {
    title,
    type,
    externalId,
    globalAccessAuth,
    formValues,
    recipients,
    meta,
    attachments,
    delegatedDocumentOwner,
  } = payload;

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

  // For each file: validate it is a PDF, normalize, then upload.
  const envelopeItems = await Promise.all(
    files.map(async (file) => {
      const uploaded = await readPdfUpload(file);
      let pdf = uploaded;

      if (formValues) {
        pdf = await insertFormValuesInPdf({
          pdf,
          formValues,
        });
      }

      const { pdf: normalized } = await normalizePdf(pdf, {
        flattenForm: true,
      });

      const { documentData } = await putPdfFileServerSide({
        name: file.name,
        type: "application/pdf",
        arrayBuffer: async () => normalized,
      });

      return {
        title: file.name,
        documentDataId: documentData.id,
        file: await storeUpload({
          name: file.name,
          bytes: uploaded,
        }),
      };
    }),
  );

  const getDocumentDataId = (identifier: string | number | undefined) => {
    const documentDataId = match(identifier)
      .with(P.string, (title) => envelopeItems.find((item) => item.title === title)?.documentDataId)
      .with(P.number, (index) => envelopeItems.at(index)?.documentDataId)
      .with(undefined, () => envelopeItems.at(0)?.documentDataId)
      .exhaustive();

    if (!documentDataId) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Document data not found",
      });
    }

    return documentDataId;
  };

  const recipientsToCreate = recipients?.map((recipient) => ({
    email: recipient.email,
    name: recipient.name,
    role: recipient.role,
    signingOrder: recipient.signingOrder,
    accessAuth: recipient.accessAuth,
    fields: recipient.fields?.map((field) => ({
      ...field,
      documentDataId: getDocumentDataId(field.identifier),
    })),
  }));

  const envelope = await createEnvelope({
    userId,
    teamId,
    data: {
      type,
      title,
      externalId,
      formValues,
      globalAccessAuth,
      recipients: recipientsToCreate,
      envelopeItems,
      delegatedDocumentOwner,
    },
    attachments,
    meta,
    requestMetadata: apiRequestMetadata,
  }).catch(async (error: unknown) => {
    await deleteUnusedObjects(envelopeItems.map(({ file }) => file.storageKey));
    await discardWorkingCopies(envelopeItems.map(({ documentDataId }) => documentDataId));

    throw error;
  });

  return {
    id: envelope.id,
  };
};
