import { TEAM_DOCUMENT_VISIBILITY_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import type { DocumentVisibility, TemplateType } from "@graffiti/shared/records/enums.ts";
import { DocumentStatus, EnvelopeType, FolderType } from "@graffiti/shared/records/enums.ts";
import type { DocumentMeta } from "@graffiti/shared/records/rows.ts";
import { assertCompatibleDictateNextSigner } from "@graffiti/shared/signature-level/assert-compatible-dictate-next-signer.ts";
import { assertCompatibleSigningOrder } from "@graffiti/shared/signature-level/assert-compatible-signing-order.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type {
  TDocumentAccessAuthTypes,
  TDocumentActionAuthTypes,
} from "@graffiti/shared/types/document-auth.ts";
import { WEBHOOK_EVENT_TYPE } from "@graffiti/shared/types/webhook-event.ts";
import {
  mapEnvelopeToWebhookDocumentPayload,
  ZWebhookDocumentSchema,
} from "@graffiti/shared/types/webhook-payload.ts";
import type { CreateDocumentAuditLogDataResponse } from "@graffiti/shared/utils/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import {
  createDocumentAuthOptions,
  extractDocumentAuthMethods,
} from "@graffiti/shared/utils/document-auth.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { canAccessTeamDocument } from "@graffiti/shared/utils/teams.ts";
import { and, eq, inArray } from "drizzle-orm";
import { isDeepEqual } from "remeda";

import { db } from "../../../db/client";
import { documentAuditLogs, documentMetas, envelopes, folders } from "../../../db/schema/index";
import { recomputeNextReminderForEnvelope } from "../recipient/update-recipient-next-reminder";
import { triggerWebhook } from "../webhooks/trigger/trigger-webhook";
import { assertEnvelopeMutable } from "./assert-envelope-mutable";
import { getEnvelopeWhere } from "./get-envelope-by-id";

export type UpdateEnvelopeOptions = {
  userId: number;
  teamId: number;
  id: EnvelopeIdOptions;
  data?: {
    title?: string;
    folderId?: string | null;
    externalId?: string | null;
    visibility?: DocumentVisibility;
    globalAccessAuth?: Array<TDocumentAccessAuthTypes>;
    globalActionAuth?: Array<TDocumentActionAuthTypes>;
    publicTitle?: string;
    publicDescription?: string;
    templateType?: TemplateType;
  };
  meta?: Partial<Omit<DocumentMeta, "id">>;
  requestMetadata: ApiRequestMetadata;
};

export const updateEnvelope = async ({
  userId,
  teamId,
  id,
  data = {},
  meta = {},
  requestMetadata,
}: UpdateEnvelopeOptions) => {
  const { envelopeWhere, team } = await getEnvelopeWhere({
    id,
    type: null, // Allow updating both documents and templates.
    userId,
    teamId,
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

  await assertEnvelopeMutable(envelope);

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

  const isEnvelopeOwner = envelope.userId === userId;

  // Validate whether the new visibility setting is allowed for the current user.
  if (
    !isEnvelopeOwner &&
    data?.visibility &&
    !canAccessTeamDocument(team.currentTeamRole, data.visibility)
  ) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "You do not have permission to update the envelope visibility",
    });
  }

  const { documentAuthOption } = extractDocumentAuthMethods({
    documentAuth: envelope.authOptions,
  });

  const documentGlobalAccessAuth = documentAuthOption?.globalAccessAuth ?? null;
  const documentGlobalActionAuth = documentAuthOption?.globalActionAuth ?? null;

  // If the new global auth values aren't passed in, fallback to the current document values.
  const newGlobalAccessAuth =
    data?.globalAccessAuth === undefined ? documentGlobalAccessAuth : data.globalAccessAuth;
  const newGlobalActionAuth =
    data?.globalActionAuth === undefined ? documentGlobalActionAuth : data.globalActionAuth;

  const authOptions = createDocumentAuthOptions({
    globalAccessAuth: newGlobalAccessAuth,
    globalActionAuth: newGlobalActionAuth,
  });

  // Validate folder ID.
  if (data.folderId) {
    // The user's membership of the team was already validated when the envelope was fetched.
    const folder = await db.query.folders.findFirst({
      where: and(
        eq(folders.id, data.folderId),
        eq(folders.teamId, team.id),
        eq(
          folders.type,
          envelope.type === EnvelopeType.TEMPLATE ? FolderType.TEMPLATE : FolderType.DOCUMENT,
        ),
        inArray(folders.visibility, TEAM_DOCUMENT_VISIBILITY_MAP[team.currentTeamRole]),
      ),
    });

    if (!folder) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Folder not found",
      });
    }
  }

  const isTitleSame = data.title === undefined || data.title === envelope.title;
  const isExternalIdSame = data.externalId === undefined || data.externalId === envelope.externalId;
  const isGlobalAccessSame =
    documentGlobalAccessAuth === undefined ||
    isDeepEqual(documentGlobalAccessAuth, newGlobalAccessAuth);
  const isGlobalActionSame =
    documentGlobalActionAuth === undefined ||
    isDeepEqual(documentGlobalActionAuth, newGlobalActionAuth);
  const isDocumentVisibilitySame =
    data.visibility === undefined || data.visibility === envelope.visibility;

  const auditLogs: Array<CreateDocumentAuditLogDataResponse> = [];

  if (
    !isTitleSame &&
    envelope.status !== DocumentStatus.DRAFT &&
    envelope.status !== DocumentStatus.PENDING
  ) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: "Envelope title can only be updated while in draft or pending status",
    });
  }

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

  if (!isGlobalActionSame) {
    auditLogs.push(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_GLOBAL_AUTH_ACTION_UPDATED,
        envelopeId: envelope.id,
        metadata: requestMetadata,
        data: {
          from: documentGlobalActionAuth,
          to: newGlobalActionAuth,
        },
      }),
    );
  }

  if (!isDocumentVisibilitySame) {
    auditLogs.push(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_VISIBILITY_UPDATED,
        envelopeId: envelope.id,
        metadata: requestMetadata,
        data: {
          from: envelope.visibility,
          to: data.visibility || "",
        },
      }),
    );
  }

  // Todo: Decide if we want to log moving the document around.
  // if (!isFolderSame) {
  //   auditLogs.push(
  //     createDocumentAuditLogData({
  //       type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FOLDER_UPDATED,
  //       envelopeId: envelope.id,
  //       metadata: requestMetadata,
  //       data: {
  //         from: envelope.folderId,
  //         to: data.folderId || '',
  //       },
  //     }),
  //   );
  // }

  // Todo: Determine if changes are made
  // Commented out since we didn't detect the changes to sequence.
  // const isMetaSame = isDeepEqual(envelope.documentMeta, meta);
  // Early return if nothing is required.
  // if (
  //   auditLogs.length === 0 &&
  //   isFolderSame &&
  //   isTemplateTypeSame &&
  //   isPublicDescriptionSame &&
  //   isPublicTitleSame
  // ) {
  //   return envelope;
  // }

  const updatedEnvelope = await db.transaction(async (tx) => {
    await assertEnvelopeMutable(envelope, tx);

    await tx
      .update(envelopes)
      .set({
        title: data.title,
        externalId: data.externalId,
        visibility: data.visibility,
        templateType: data.templateType,
        publicDescription: data.publicDescription,
        publicTitle: data.publicTitle,
        authOptions,
        // Null moves the envelope to the root folder, undefined leaves it where it is.
        folderId: data.folderId,
      })
      .where(eq(envelopes.id, envelope.id));

    const metaValues = {
      ...meta,
      emailSettings: meta?.emailSettings || undefined,
    };

    // Drizzle throws "No values to set" when every value is undefined, e.g. a title-only update.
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
      with: {
        documentMeta: true,
        recipients: true,
      },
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

  if (envelope.type === EnvelopeType.TEMPLATE) {
    await triggerWebhook({
      event: WEBHOOK_EVENT_TYPE.TEMPLATE_UPDATED,
      data: ZWebhookDocumentSchema.parse(mapEnvelopeToWebhookDocumentPayload(updatedEnvelope)),
      userId,
      teamId,
    });
  }

  // deconstruct to remove the recipients and documentMeta from the returned object since they aren't needed and can be large.
  const {
    recipients: _recipients,
    documentMeta: _documentMeta,
    ...finalEnvelope
  } = updatedEnvelope;

  return finalEnvelope;
};
