import { assertRecipientCanComplete } from "@graffiti/server/document/assert-recipient-can-complete.ts";
import { DEFAULT_DOCUMENT_DATE_FORMAT } from "@graffiti/shared/constants/date-formats.ts";
import { DEFAULT_DOCUMENT_TIME_ZONE } from "@graffiti/shared/constants/time-zones.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { RequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import {
  DocumentSigningOrder,
  EnvelopeType,
  FieldType,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import {
  DOCUMENT_AUDIT_LOG_TYPE,
  RECIPIENT_DIFF_TYPE,
} from "@graffiti/shared/types/document-audit-logs.ts";
import type { TRecipientAccessAuth } from "@graffiti/shared/types/document-auth.ts";
import { isTspEnvelope } from "@graffiti/shared/types/signature-level.ts";
import { WEBHOOK_EVENT_TYPE } from "@graffiti/shared/types/webhook-event.ts";
import {
  mapEnvelopeToWebhookDocumentPayload,
  ZWebhookDocumentSchema,
} from "@graffiti/shared/types/webhook-payload.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { extractDocumentAuthMethods } from "@graffiti/shared/utils/document-auth.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import {
  getRecipientsInActiveSigningStep,
  isRecipientTurnBySigningOrder,
} from "@graffiti/shared/utils/recipient-groups.ts";
import { isRecipientBefore } from "@graffiti/shared/utils/recipients.ts";
import { assertRecipientFieldsComplete } from "@graffiti/shared/utils/signing-items.ts";
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { DateTime } from "luxon";

import { db } from "../../../db/client";
import {
  documentAuditLogs,
  envelopes,
  fields as fieldsTable,
  recipients,
} from "../../../db/schema/index";
import { unsafeBuildEnvelopeIdCondition } from "../envelope/get-envelope-by-id";
import { lockEnvelope } from "../envelope/lock-envelope";
import { jobs } from "../jobs/client";
import { getIsRecipientsTurnToSign } from "../recipient/get-is-recipient-turn";
import { assertSenderNotDisabled } from "../user/assert-user-not-disabled";
import { triggerWebhook } from "../webhooks/trigger/trigger-webhook";
import { assertRecipientAccess2FA } from "./assert-recipient-access-2fa";

export type CompleteDocumentWithTokenOptions = {
  token: string;
  id: EnvelopeIdOptions;
  userId?: number;
  accessAuthOptions?: TRecipientAccessAuth;
  requestMetadata?: RequestMetadata;
  nextSigner?: {
    email: string;
    name: string;
  };
  /**
   * Override the recipient information. This will only work if the recipient
   * does not have a name or email set.
   */
  recipientOverride?: {
    email?: string;
    name?: string;
  };
};

export const completeDocumentWithToken = async ({
  token,
  id,
  userId,
  accessAuthOptions,
  requestMetadata,
  nextSigner: dictatedNextSigner,
  recipientOverride,
}: CompleteDocumentWithTokenOptions) => {
  const envelope = await db.query.envelopes.findFirst({
    where: and(
      unsafeBuildEnvelopeIdCondition(id, EnvelopeType.DOCUMENT),
      inArray(
        envelopes.id,
        db
          .select({ envelopeId: recipients.envelopeId })
          .from(recipients)
          .where(eq(recipients.token, token)),
      ),
    ),
    with: {
      documentMeta: true,
      recipients: {
        where: eq(recipients.token, token),
      },
    },
  });

  // The most common cause is a stale signing page: the document was deleted,
  // or the recipient was removed, after the link was opened. Surface a
  // NOT_FOUND instead of leaking a database error as a 500.
  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Document not found for the provided signing token",
      statusCode: 404,
    });
  }

  await assertSenderNotDisabled({ userId: envelope.userId });

  if (envelope.recipients.length === 0) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `Document ${envelope.id} has no recipient with the provided token`,
      statusCode: 404,
    });
  }

  const [recipient] = envelope.recipients;

  assertRecipientCanComplete(envelope, recipient);

  if (envelope.documentMeta?.signingOrder === DocumentSigningOrder.SEQUENTIAL) {
    const isRecipientsTurn = await getIsRecipientsTurnToSign({
      token: recipient.token,
    });

    if (!isRecipientsTurn) {
      throw new AppError(AppErrorCode.RECIPIENT_OUT_OF_TURN, {
        message: `Recipient ${recipient.id} attempted to complete the document before it was their turn`,
        statusCode: 400,
      });
    }
  }

  await assertRecipientAccess2FA({
    envelope,
    recipient,
    accessAuthOptions,
    userId,
    requestMetadata,
  });

  // Signing a field takes the same lock, so no field can change between the checks below and
  // the recipient being marked as signed.
  const { recipientName, recipientEmail } = await db.transaction(async (tx) => {
    const lockedEnvelope = await lockEnvelope(tx, envelope.id);

    const lockedRecipient = await tx.query.recipients.findFirst({
      where: and(eq(recipients.id, recipient.id), eq(recipients.envelopeId, envelope.id)),
    });

    if (!lockedRecipient) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: `Document ${envelope.id} has no recipient with the provided token`,
        statusCode: 404,
      });
    }

    assertRecipientCanComplete(lockedEnvelope, lockedRecipient);

    let fields = await tx.query.fields.findMany({
      where: and(
        eq(fieldsTable.envelopeId, envelope.id),
        eq(fieldsTable.recipientId, lockedRecipient.id),
      ),
    });

    // This should be scoped to the current recipient.
    const uninsertedDateFields = fields.filter(
      (field) => field.type === FieldType.DATE && !field.inserted,
    );

    let recipientName = lockedRecipient.name;
    let recipientEmail = lockedRecipient.email;

    // Only trim the name if it's been derived.
    if (!recipientName) {
      recipientName = (
        recipientOverride?.name ||
        fields.find((field) => field.type === FieldType.NAME)?.customText ||
        ""
      ).trim();
    }

    // Only trim the email if it's been derived.
    if (!lockedRecipient.email) {
      recipientEmail = (
        recipientOverride?.email ||
        fields.find((field) => field.type === FieldType.EMAIL)?.customText ||
        ""
      )
        .trim()
        .toLowerCase();
    }

    if (!recipientEmail) {
      throw new AppError(AppErrorCode.INVALID_BODY, {
        message: "Recipient email is required",
      });
    }

    // Auto-insert all un-inserted date fields at completion time.
    if (uninsertedDateFields.length > 0) {
      const formattedDate = DateTime.now()
        .setZone(envelope.documentMeta?.timezone ?? DEFAULT_DOCUMENT_TIME_ZONE)
        .toFormat(envelope.documentMeta?.dateFormat ?? DEFAULT_DOCUMENT_DATE_FORMAT);

      const newDateFieldValues = {
        customText: formattedDate,
        inserted: true,
      };

      await tx
        .update(fieldsTable)
        .set({
          ...newDateFieldValues,
        })
        .where(
          inArray(
            fieldsTable.id,
            uninsertedDateFields.map((field) => field.id),
          ),
        );

      // Create audit log entries for each auto-inserted date field.
      await tx.insert(documentAuditLogs).values(
        uninsertedDateFields.map((field) =>
          createDocumentAuditLogData({
            type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED,
            envelopeId: envelope.id,
            user: {
              email: recipientEmail,
              name: recipientName,
            },
            requestMetadata,
            data: {
              recipientEmail,
              recipientId: lockedRecipient.id,
              recipientName,
              recipientRole: lockedRecipient.role,
              fieldId: field.id,
              field: {
                type: FieldType.DATE,
                data: formattedDate,
              },
            },
          }),
        ),
      );

      // Update the local fields array so the subsequent validation check passes.
      fields = fields.map((field) => {
        if (field.type === FieldType.DATE && !field.inserted) {
          return {
            ...field,
            ...newDateFieldValues,
          };
        }

        return field;
      });
    }

    assertRecipientFieldsComplete({
      recipientId: lockedRecipient.id,
      fields,
    });

    await tx
      .update(recipients)
      .set({
        signingStatus: SigningStatus.SIGNED,
        signedAt: new Date(),
        name: recipientName,
        email: recipientEmail,
      })
      .where(eq(recipients.id, lockedRecipient.id));

    if (recipientEmail !== lockedRecipient.email || recipientName !== lockedRecipient.name) {
      await tx.insert(documentAuditLogs).values(
        createDocumentAuditLogData({
          type: DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_UPDATED,
          envelopeId: envelope.id,
          user: {
            name: recipientName,
            email: recipientEmail,
          },
          requestMetadata,
          data: {
            recipientEmail: lockedRecipient.email,
            recipientName: lockedRecipient.name,
            recipientId: lockedRecipient.id,
            recipientRole: lockedRecipient.role,
            changes: [
              {
                type: RECIPIENT_DIFF_TYPE.NAME,
                from: lockedRecipient.name,
                to: recipientName,
              },
              {
                type: RECIPIENT_DIFF_TYPE.EMAIL,
                from: lockedRecipient.email,
                to: recipientEmail,
              },
            ],
          },
        }),
      );
    }

    const authOptions = extractDocumentAuthMethods({
      documentAuth: envelope.authOptions,
      recipientAuth: lockedRecipient.authOptions,
    });

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED,
        envelopeId: envelope.id,
        user: {
          name: recipientName,
          email: recipientEmail,
        },
        requestMetadata,
        data: {
          recipientEmail,
          recipientName,
          recipientId: lockedRecipient.id,
          recipientRole: lockedRecipient.role,
          actionAuth: authOptions.derivedRecipientActionAuth,
        },
      }),
    );

    return {
      recipientName,
      recipientEmail,
    };
  });

  const envelopeWithRelations = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelope.id),
    with: { documentMeta: true, recipients: true },
  });

  if (!envelopeWithRelations) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `Document ${envelope.id} not found`,
    });
  }

  await triggerWebhook({
    event: WEBHOOK_EVENT_TYPE.DOCUMENT_RECIPIENT_COMPLETED,
    data: ZWebhookDocumentSchema.parse(mapEnvelopeToWebhookDocumentPayload(envelopeWithRelations)),
    userId: envelope.userId,
    teamId: envelope.teamId,
  });

  await jobs.triggerJob({
    name: "send.recipient.signed.email",
    payload: {
      envelopeId: envelope.id,
      recipientId: recipient.id,
    },
  });

  const pendingRecipients = await db.query.recipients.findMany({
    columns: {
      id: true,
      signingOrder: true,
      signingStatus: true,
      name: true,
      email: true,
      role: true,
    },
    where: and(
      eq(recipients.envelopeId, envelope.id),
      ne(recipients.signingStatus, SigningStatus.SIGNED),
      ne(recipients.role, RecipientRole.CC),
    ),
    // Composite sort so our next recipient is always the one with the lowest signing order or id
    // if there is a tie.
    orderBy: [sql`${recipients.signingOrder} asc nulls last`, asc(recipients.id)],
  });

  if (pendingRecipients.length > 0) {
    await jobs.triggerJob({
      name: "send.document.pending.email",
      payload: {
        envelopeId: envelope.id,
        recipientId: recipient.id,
      },
    });

    if (envelope.documentMeta?.signingOrder === DocumentSigningOrder.SEQUENTIAL) {
      const sequencing = { strictlySequential: isTspEnvelope(envelope) };

      const nextRecipients = getRecipientsInActiveSigningStep(pendingRecipients, sequencing);

      // Peers still pending in the current step are not the "next" step:
      // nobody advances until the whole group has completed.
      const hasCompletedCurrentStep = nextRecipients.every((pendingRecipient) =>
        isRecipientBefore(recipient, pendingRecipient, sequencing),
      );

      if (
        nextRecipients.length > 0 &&
        hasCompletedCurrentStep &&
        // Ensure that the next recipient can actually act on the document.
        isRecipientTurnBySigningOrder(pendingRecipients, nextRecipients[0], sequencing)
      ) {
        // Dictation is only allowed when advancing to a single-recipient step.
        const canDictateNextSigner =
          Boolean(dictatedNextSigner) &&
          Boolean(envelope.documentMeta?.allowDictateNextSigner) &&
          nextRecipients.length === 1;

        if (canDictateNextSigner && dictatedNextSigner) {
          await db.transaction(async (tx) => {
            const [nextRecipient] = nextRecipients;

            await tx
              .update(recipients)
              .set({
                name: dictatedNextSigner.name,
                email: dictatedNextSigner.email.toLowerCase(),
              })
              .where(eq(recipients.id, nextRecipient.id));

            await tx.insert(documentAuditLogs).values(
              createDocumentAuditLogData({
                type: DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_UPDATED,
                envelopeId: envelope.id,
                user: {
                  name: recipientName,
                  email: recipientEmail,
                },
                requestMetadata,
                data: {
                  recipientEmail: nextRecipient.email,
                  recipientName: nextRecipient.name,
                  recipientId: nextRecipient.id,
                  recipientRole: nextRecipient.role,
                  changes: [
                    {
                      type: RECIPIENT_DIFF_TYPE.NAME,
                      from: nextRecipient.name,
                      to: dictatedNextSigner.name,
                    },
                    {
                      type: RECIPIENT_DIFF_TYPE.EMAIL,
                      from: nextRecipient.email,
                      to: dictatedNextSigner.email.toLowerCase(),
                    },
                  ],
                },
              }),
            );
          });
        }

        await Promise.allSettled(
          nextRecipients.map((nextRecipient) =>
            jobs.triggerJob({
              name: "send.signing.requested.email",
              payload: {
                userId: envelope.userId,
                envelopeId: envelope.id,
                recipientId: nextRecipient.id,
                requestMetadata,
              },
            }),
          ),
        );
      }
    }
  }

  const unsignedRecipientCount = await db.$count(
    recipients,
    and(
      eq(recipients.envelopeId, envelope.id),
      ne(recipients.signingStatus, SigningStatus.SIGNED),
      ne(recipients.role, RecipientRole.CC),
    ),
  );

  if (unsignedRecipientCount === 0) {
    await jobs.triggerJob({
      name: "internal.seal-document",
      payload: {
        envelopeId: envelope.id,
        requestMetadata,
      },
    });
  }

  const updatedDocument = await db.query.envelopes.findFirst({
    where: and(eq(envelopes.id, envelope.id), eq(envelopes.type, EnvelopeType.DOCUMENT)),
    with: {
      documentMeta: true,
      recipients: true,
    },
  });

  if (!updatedDocument) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `Document ${envelope.id} not found`,
    });
  }

  await triggerWebhook({
    event: WEBHOOK_EVENT_TYPE.DOCUMENT_SIGNED,
    data: ZWebhookDocumentSchema.parse(mapEnvelopeToWebhookDocumentPayload(updatedDocument)),
    userId: updatedDocument.userId,
    teamId: updatedDocument.teamId ?? undefined,
  });
};
