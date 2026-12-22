import type { SupportedLanguageCodes } from "@graffiti/shared/constants/locales.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type {
  DocumentDistributionMethod,
  DocumentSigningOrder,
} from "@graffiti/shared/records/enums.ts";
import { assertCompatibleDictateNextSigner } from "@graffiti/shared/signature-level/assert-compatible-dictate-next-signer.ts";
import { assertCompatibleSigningOrder } from "@graffiti/shared/signature-level/assert-compatible-signing-order.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type { TDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import {
  createDocumentAuditLogData,
  diffDocumentMetaChanges,
} from "@graffiti/shared/utils/document-audit-logs.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentAuditLogs, documentMetas } from "../../../../db/schema/index";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";
import { assertEnvelopeIsDraft, lockDraftEnvelope } from "./lock-draft-envelope.server";

export type CreateDocumentMetaOptions = {
  userId: number;
  teamId: number;
  id: EnvelopeIdOptions;
  subject?: string;
  message?: string;
  timezone?: string;
  dateFormat?: string;
  redirectUrl?: string;
  emailReplyTo?: string | null;
  emailSettings?: TDocumentEmailSettings;
  signingOrder?: DocumentSigningOrder;
  allowDictateNextSigner?: boolean;
  distributionMethod?: DocumentDistributionMethod;
  typedSignatureEnabled?: boolean;
  uploadSignatureEnabled?: boolean;
  drawSignatureEnabled?: boolean;
  language?: SupportedLanguageCodes;
  requestMetadata: ApiRequestMetadata;
};

export const updateDocumentMeta = async ({
  id,
  userId,
  teamId,
  subject,
  message,
  timezone,
  dateFormat,
  redirectUrl,
  signingOrder,
  allowDictateNextSigner,
  emailReplyTo,
  emailSettings,
  distributionMethod,
  typedSignatureEnabled,
  uploadSignatureEnabled,
  drawSignatureEnabled,
  language,
  requestMetadata,
}: CreateDocumentMetaOptions) => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id,
    type: null, // Allow updating both documents and templates meta.
    userId,
    teamId,
    permission: "esignature.send",
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    with: {
      documentMeta: true,
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Document not found",
    });
  }

  assertEnvelopeIsDraft(envelope);

  if (signingOrder !== undefined) {
    assertCompatibleSigningOrder({
      signatureLevel: envelope.signatureLevel,
      signingOrder,
    });
  }

  if (allowDictateNextSigner !== undefined) {
    assertCompatibleDictateNextSigner({
      signatureLevel: envelope.signatureLevel,
      allowDictateNextSigner,
    });
  }

  const { documentMeta: originalDocumentMeta } = envelope;

  return await db.transaction(async (tx) => {
    await lockDraftEnvelope(tx, envelope.id);

    const metaValues = {
      subject,
      message,
      dateFormat,
      timezone,
      redirectUrl,
      signingOrder,
      allowDictateNextSigner,
      emailReplyTo,
      emailSettings,
      distributionMethod,
      typedSignatureEnabled,
      uploadSignatureEnabled,
      drawSignatureEnabled,
      language,
    };

    const hasMetaValues = Object.values(metaValues).some((value) => value !== undefined);

    // Drizzle throws "No values to set" when every value is undefined, so nothing to write means nothing to update.
    const [upsertedDocumentMeta] = hasMetaValues
      ? await tx
          .update(documentMetas)
          .set(metaValues)
          .where(eq(documentMetas.id, envelope.documentMetaId))
          .returning()
      : [originalDocumentMeta];

    if (!upsertedDocumentMeta) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Document meta not found",
      });
    }

    const changes = diffDocumentMetaChanges(originalDocumentMeta ?? {}, upsertedDocumentMeta);

    // Create audit logs only for document type envelopes.
    if (changes.length > 0 && envelope.type === EnvelopeType.DOCUMENT) {
      await tx.insert(documentAuditLogs).values(
        createDocumentAuditLogData({
          type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_META_UPDATED,
          envelopeId: envelope.id,
          metadata: requestMetadata,
          data: {
            changes: diffDocumentMetaChanges(originalDocumentMeta ?? {}, upsertedDocumentMeta),
          },
        }),
      );
    }

    return upsertedDocumentMeta;
  });
};
