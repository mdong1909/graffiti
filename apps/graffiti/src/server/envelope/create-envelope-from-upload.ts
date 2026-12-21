import { db } from '@graffiti/db';
import { EnvelopeType } from '@graffiti/db/enums';
import { teams } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { createEnvelope } from '@graffiti/lib/server-only/envelope/create-envelope';
import { isTeamMemberCondition } from '@graffiti/lib/server-only/envelope/team-membership';
import { extractPdfPlaceholders } from '@graffiti/lib/server-only/pdf/auto-place-fields';
import { insertFormValuesInPdf } from '@graffiti/lib/server-only/pdf/insert-form-values-in-pdf';
import { normalizePdf } from '@graffiti/lib/server-only/pdf/normalize-pdf';
import { readPdfUpload } from '@graffiti/lib/server-only/pdf/read-pdf-upload';
import type { ZCreateEnvelopePayloadSchema } from '@graffiti/lib/types/envelope/create-envelope';
import type { ApiRequestMetadata } from '@graffiti/lib/universal/extract-request-metadata';
import { putPdfFileServerSide } from '@graffiti/lib/universal/upload/put-file.server';
import { and, eq } from 'drizzle-orm';
import { match, P } from 'ts-pattern';
import type { z } from 'zod';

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
 * Creates a document from uploaded PDFs, as tRPC's `envelope.create` did: within the organisation's
 * envelope item limit, each PDF normalized and its placeholders extracted before it is stored.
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
    visibility,
    globalAccessAuth,
    globalActionAuth,
    formValues,
    recipients,
    folderId,
    meta,
    attachments,
    delegatedDocumentOwner,
  } = payload;

  if (type !== EnvelopeType.DOCUMENT) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: 'Templates are not supported',
    });
  }

  const team = await db.query.teams.findFirst({
    where: and(eq(teams.id, teamId), isTeamMemberCondition(userId)),
    columns: {},
    with: {
      organisation: {
        columns: {},
        with: {
          organisationClaim: true,
        },
      },
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Team not found',
    });
  }

  const { envelopeItemCount } = team.organisation.organisationClaim;

  if (files.length > envelopeItemCount) {
    throw new AppError('ENVELOPE_ITEM_LIMIT_EXCEEDED', {
      message: `You cannot upload more than ${envelopeItemCount} envelope items per envelope`,
      statusCode: 400,
    });
  }

  // For each file: validate it is a PDF, normalize, extract & clean placeholders, then upload.
  const envelopeItems = await Promise.all(
    files.map(async (file) => {
      let pdf = await readPdfUpload(file);

      if (formValues) {
        pdf = await insertFormValuesInPdf({
          pdf,
          formValues,
        });
      }

      const { pdf: normalized } = await normalizePdf(pdf, {
        flattenForm: true,
      });

      const { cleanedPdf, placeholders } = await extractPdfPlaceholders(normalized);

      const { documentData, filePageCount } = await putPdfFileServerSide({
        name: file.name,
        type: 'application/pdf',
        arrayBuffer: async () => cleanedPdf,
      });

      return {
        title: file.name,
        documentDataId: documentData.id,
        placeholders,
        pageCount: filePageCount,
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
        message: 'Document data not found',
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
    actionAuth: recipient.actionAuth,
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
      visibility,
      globalAccessAuth,
      globalActionAuth,
      recipients: recipientsToCreate,
      folderId,
      envelopeItems,
      delegatedDocumentOwner,
    },
    attachments,
    meta,
    requestMetadata: apiRequestMetadata,
  });

  return {
    id: envelope.id,
  };
};
