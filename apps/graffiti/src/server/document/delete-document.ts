import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import {
  DocumentStatus,
  EnvelopeType,
  RecipientRole,
  SendStatus,
} from "@graffiti/shared/records/enums.ts";
import type { DocumentMeta, Envelope, Recipient, User } from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { extractDerivedDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import { WEBHOOK_EVENT_TYPE } from "@graffiti/shared/types/webhook-event.ts";
import {
  mapEnvelopeToWebhookDocumentPayload,
  ZWebhookDocumentSchema,
} from "@graffiti/shared/types/webhook-payload.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { isRecipientEmailValidForSending } from "@graffiti/shared/utils/recipients.ts";
import { and, eq, ne } from "drizzle-orm";

import { db } from "../../../db/client";
import { documentAuditLogs, envelopes, recipients, users } from "../../../db/schema/index";
import { getEmailContext } from "../email/get-email-context";
import { getEnvelopeWhere, unsafeBuildEnvelopeIdCondition } from "../envelope/get-envelope-by-id";
import { jobs } from "../jobs/client";
import { triggerWebhook } from "../webhooks/trigger/trigger-webhook";

export type DeleteDocumentOptions = {
  id: EnvelopeIdOptions;
  userId: number;
  teamId: number;
  requestMetadata: ApiRequestMetadata;
};

export const deleteDocument = async ({
  id,
  userId,
  teamId,
  requestMetadata,
}: DeleteDocumentOptions) => {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User not found",
    });
  }

  // Note: This is an unsafe request. It is used purely to resolve the recipient
  // self-hide path below. The authoritative delete authorization is performed
  // via the visibility-aware `getEnvelopeWhere` helper.
  const envelope = await db.query.envelopes.findFirst({
    where: unsafeBuildEnvelopeIdCondition(id, EnvelopeType.DOCUMENT),
    with: {
      recipients: true,
      documentMeta: true,
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Document not found",
    });
  }

  // Determine whether the user has authorized delete access using the
  // visibility-aware helper. This enforces ownership OR (team membership AND
  // the document's visibility is permitted for the member's role) OR team-email
  // access. A bare team member without sufficient visibility will resolve to
  // null here and therefore must not be able to delete the document.
  const hasDeleteAccess = await getEnvelopeWhere({
    id,
    userId,
    teamId,
    type: EnvelopeType.DOCUMENT,
  })
    .then(({ envelopeWhere }) =>
      db.query.envelopes.findFirst({
        where: envelopeWhere,
        columns: { id: true },
      }),
    )
    .then(Boolean)
    .catch(() => false);

  const userRecipient = envelope.recipients.find((recipient) => recipient.email === user.email);

  if (!hasDeleteAccess && !userRecipient) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not allowed",
    });
  }

  // Handle hard or soft deleting the actual document if user has permission.
  if (hasDeleteAccess) {
    const updatedEnvelope = await handleDocumentOwnerDelete({
      envelope,
      user,
      requestMetadata,
    });

    const envelopeForWebhook = { ...envelope, ...(updatedEnvelope ?? {}) };

    await triggerWebhook({
      event: WEBHOOK_EVENT_TYPE.DOCUMENT_CANCELLED,
      data: ZWebhookDocumentSchema.parse(mapEnvelopeToWebhookDocumentPayload(envelopeForWebhook)),
      userId,
      teamId,
    });
  }

  // Continue to hide the document from the user if they are a recipient.
  // Dirty way of doing this but it's faster than refetching the document.
  if (userRecipient?.documentDeletedAt === null) {
    await db
      .update(recipients)
      .set({
        documentDeletedAt: new Date(),
      })
      .where(eq(recipients.id, userRecipient.id))
      .catch(() => {
        // Do nothing.
      });
  }

  return envelope;
};

type HandleDocumentOwnerDeleteOptions = {
  envelope: Envelope & {
    recipients: Array<Recipient>;
    documentMeta: DocumentMeta | null;
  };
  user: User;
  requestMetadata: ApiRequestMetadata;
};

const handleDocumentOwnerDelete = async ({
  envelope,
  user,
  requestMetadata,
}: HandleDocumentOwnerDeleteOptions) => {
  if (envelope.deletedAt) {
    return;
  }

  const { emailsDisabled } = await getEmailContext({
    emailType: "RECIPIENT",
    source: {
      type: "team",
      teamId: envelope.teamId,
    },
    meta: envelope.documentMeta,
  });

  // Soft delete completed documents.
  if (isDocumentCompleted(envelope.status)) {
    return await db.transaction(async (tx) => {
      await tx.insert(documentAuditLogs).values(
        createDocumentAuditLogData({
          envelopeId: envelope.id,
          type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_DELETED,
          metadata: requestMetadata,
          data: {
            type: "SOFT",
          },
        }),
      );

      const [softDeletedEnvelope] = await tx
        .update(envelopes)
        .set({
          deletedAt: new Date(),
        })
        .where(eq(envelopes.id, envelope.id))
        .returning();

      return softDeletedEnvelope;
    });
  }

  // Hard delete draft and pending documents.
  const deletedEnvelope = await db.transaction(async (tx) => {
    // Currently redundant since deleting a document will delete the audit logs.
    // However may be useful if we disassociate audit logs and documents if required.
    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        envelopeId: envelope.id,
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_DELETED,
        metadata: requestMetadata,
        data: {
          type: "HARD",
        },
      }),
    );

    const [hardDeletedEnvelope] = await tx
      .delete(envelopes)
      .where(and(eq(envelopes.id, envelope.id), ne(envelopes.status, DocumentStatus.COMPLETED)))
      .returning();

    if (!hardDeletedEnvelope) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Document not found",
      });
    }

    return hardDeletedEnvelope;
  });

  const isEnvelopeDeleteEmailEnabled = extractDerivedDocumentEmailSettings(
    envelope.documentMeta,
  ).documentDeleted;

  // Skip sending if the email is disabled for this document or the team
  // has email sending disabled entirely.
  if (!isEnvelopeDeleteEmailEnabled || emailsDisabled) {
    return deletedEnvelope;
  }

  // Enqueue cancellation emails as a background job. The envelope (and its
  // documentMeta) is hard-deleted above, so the job can't look it up later —
  // pass a self-contained payload with the recipients to notify.
  const recipientsToNotify = envelope.recipients
    .filter(
      (recipient) =>
        recipient.sendStatus === SendStatus.SENT &&
        recipient.role !== RecipientRole.CC &&
        isRecipientEmailValidForSending(recipient),
    )
    .map((recipient) => ({
      email: recipient.email,
      name: recipient.name,
    }));

  if (recipientsToNotify.length > 0) {
    await jobs.triggerJob({
      name: "send.document.deleted.emails",
      payload: {
        teamId: envelope.teamId,
        documentName: envelope.title,
        inviterName: user.name || undefined,
        inviterEmail: user.email,
        meta: envelope.documentMeta
          ? {
              emailReplyTo: envelope.documentMeta.emailReplyTo,
            }
          : null,
        recipients: recipientsToNotify,
      },
    });
  }

  return deletedEnvelope;
};
