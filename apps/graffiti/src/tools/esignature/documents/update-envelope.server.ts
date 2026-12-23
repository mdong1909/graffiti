import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import type { TemplateType } from "@graffiti/shared/records/enums.ts";
import { DocumentStatus, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { DocumentMeta } from "@graffiti/shared/records/rows.ts";
import { assertCompatibleDictateNextSigner } from "@graffiti/shared/signature-level/assert-compatible-dictate-next-signer.ts";
import { assertCompatibleSigningOrder } from "@graffiti/shared/signature-level/assert-compatible-signing-order.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type { TDocumentAccessAuthTypes } from "@graffiti/shared/types/document-auth.ts";
import type { CreateDocumentAuditLogDataResponse } from "@graffiti/shared/utils/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import {
  createDocumentAuthOptions,
  extractDocumentAuthMethods,
} from "@graffiti/shared/utils/document-auth.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { eq } from "drizzle-orm";
import { isDeepEqual } from "remeda";

import { db } from "../../../../db/client";
import { documentAuditLogs, documentMetas, envelopes } from "../../../../db/schema/index";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";
import { assertEnvelopeIsDraft } from "./lock-draft-envelope.server";
import { lockEnvelope } from "./lock-envelope.server";
import { recomputeNextReminderForEnvelope } from "./update-recipient-next-reminder.server";

export type UpdateEnvelopeOptions = {
  userId: number;
  teamId: number;
  id: EnvelopeIdOptions;
  data?: {
    title?: string;
    externalId?: string | null;
    globalAccessAuth?: Array<TDocumentAccessAuthTypes>;
    publicTitle?: string;
    publicDescription?: string;
    templateType?: TemplateType;
  };
  meta?: Partial<Omit<DocumentMeta, "id">>;
  requestMetadata: ApiRequestMetadata;
};

/**
 * Everything here is fixed once the document is sent, apart from its reminder schedule while it is out for
 * signing.
 */
export const updateEnvelope = async ({
  userId,
  teamId,
  id,
  data = {},
  meta = {},
  requestMetadata,
}: UpdateEnvelopeOptions) => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id,
    type: null, // Allow updating both documents and templates.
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
      message: "Envelope not found",
    });
  }

  assertChangeAllowed({ status: envelope.status, data, meta });

  if (meta.signingOrder !== undefined) {
    assertCompatibleSigningOrder({
      signatureLevel: envelope.signatureLevel,
      signingOrder: meta.signingOrder,
    });
  }

  if (meta.allowDictateNextSigner !== undefined) {
    assertCompatibleDictateNextSigner({
      signatureLevel: envelope.signatureLevel,
      allowDictateNextSigner: meta.allowDictateNextSigner,
    });
  }

  if (
    envelope.type !== EnvelopeType.TEMPLATE &&
    (data.publicTitle || data.publicDescription || data.templateType)
  ) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: "You cannot update the template fields for document type envelopes",
    });
  }

  // If no data just return the document since this function is normally chained after a meta update.
  if (Object.values(data).length === 0 && Object.keys(meta).length === 0) {
    return envelope;
  }

  const { documentAuthOption } = extractDocumentAuthMethods({
    documentAuth: envelope.authOptions,
  });

  const documentGlobalAccessAuth = documentAuthOption?.globalAccessAuth ?? null;

  // If the new global auth values aren't passed in, fallback to the current document values.
  const newGlobalAccessAuth =
    data?.globalAccessAuth === undefined ? documentGlobalAccessAuth : data.globalAccessAuth;

  const authOptions =
    data.globalAccessAuth === undefined
      ? undefined
      : createDocumentAuthOptions({
          globalAccessAuth: data.globalAccessAuth,
        });

  const isTitleSame = data.title === undefined || data.title === envelope.title;
  const isExternalIdSame = data.externalId === undefined || data.externalId === envelope.externalId;
  const isGlobalAccessSame =
    documentGlobalAccessAuth === undefined ||
    isDeepEqual(documentGlobalAccessAuth, newGlobalAccessAuth);

  const auditLogs: Array<CreateDocumentAuditLogDataResponse> = [];

  if (!isTitleSame) {
    auditLogs.push(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_TITLE_UPDATED,
        envelopeId: envelope.id,
        metadata: requestMetadata,
        data: {
          from: envelope.title,
          to: data.title || "",
        },
      }),
    );
  }

  if (!isExternalIdSame) {
    auditLogs.push(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_EXTERNAL_ID_UPDATED,
        envelopeId: envelope.id,
        metadata: requestMetadata,
        data: {
          from: envelope.externalId,
          to: data.externalId || "",
        },
      }),
    );
  }

  if (!isGlobalAccessSame) {
    auditLogs.push(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_GLOBAL_AUTH_ACCESS_UPDATED,
        envelopeId: envelope.id,
        metadata: requestMetadata,
        data: {
          from: documentGlobalAccessAuth,
          to: newGlobalAccessAuth,
        },
      }),
    );
  }

  const updatedEnvelope = await db.transaction(async (tx) => {
    const { status } = await lockEnvelope(tx, envelope.id);

    assertChangeAllowed({ status, data, meta });

    await tx
      .update(envelopes)
      .set({
        title: data.title,
        externalId: data.externalId,
        templateType: data.templateType,
        publicDescription: data.publicDescription,
        publicTitle: data.publicTitle,
        authOptions,
        // Drizzle throws "No values to set" when the rest is undefined, as when only the meta changes.
        updatedAt: new Date(),
      })
      .where(eq(envelopes.id, envelope.id));

    const metaValues = {
      ...meta,
      emailSettings: meta?.emailSettings || undefined,
    };

    const hasMetaValues = Object.values(metaValues).some((value) => value !== undefined);

    if (hasMetaValues) {
      await tx
        .update(documentMetas)
        .set(metaValues)
        .where(eq(documentMetas.id, envelope.documentMetaId));
    }

    if (envelope.type === EnvelopeType.DOCUMENT && auditLogs.length > 0) {
      await tx.insert(documentAuditLogs).values(auditLogs);
    }

    const result = await tx.query.envelopes.findFirst({
      where: eq(envelopes.id, envelope.id),
    });

    if (!result) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Envelope not found",
      });
    }

    return result;
  });

  // Recompute reminders for active recipients when reminder settings change.
  if (meta && "reminderSettings" in meta) {
    await recomputeNextReminderForEnvelope(envelope.id);
  }

  return updatedEnvelope;
};

const assertChangeAllowed = ({
  status,
  data,
  meta,
}: {
  status: DocumentStatus;
  data: NonNullable<UpdateEnvelopeOptions["data"]>;
  meta: NonNullable<UpdateEnvelopeOptions["meta"]>;
}) => {
  const { reminderSettings, ...draftOnlyMeta } = meta;

  const hasDraftOnlyChange = Object.values({ ...data, ...draftOnlyMeta }).some(
    (value) => value !== undefined,
  );

  const changesReminders = reminderSettings !== undefined;

  if (hasDraftOnlyChange || (changesReminders && status !== DocumentStatus.PENDING)) {
    assertEnvelopeIsDraft({ status });
  }
};
