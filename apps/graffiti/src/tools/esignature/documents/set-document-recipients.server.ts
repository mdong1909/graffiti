import { resolveReplacedRecipientSigningOrders } from "@graffiti/server/recipient/assign-omitted-recipient-signing-orders.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { nanoid } from "@graffiti/shared/id.ts";
import {
  EnvelopeType,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import type { Recipient } from "@graffiti/shared/records/rows.ts";
import { assertCompatibleRecipientGrouping } from "@graffiti/shared/signature-level/assert-compatible-recipient-grouping.ts";
import { assertCompatibleRecipientRole } from "@graffiti/shared/signature-level/assert-compatible-recipient-role.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type { TRecipientAccessAuthTypes } from "@graffiti/shared/types/document-auth.ts";
import { ZRecipientAuthOptionsSchema } from "@graffiti/shared/types/document-auth.ts";
import type { TRecipientActionAuthTypes } from "@graffiti/shared/types/document-auth.ts";
import { extractDerivedDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import {
  createDocumentAuditLogData,
  diffRecipientChanges,
} from "@graffiti/shared/utils/document-audit-logs.ts";
import { createRecipientAuthOptions } from "@graffiti/shared/utils/document-auth.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { assertRecipientIdsUnique } from "@graffiti/shared/utils/fields.ts";
import {
  canRecipientBeModified,
  isRecipientEmailValidForSending,
} from "@graffiti/shared/utils/recipients.ts";
import { and, eq, inArray } from "drizzle-orm";
import { isDeepEqual } from "remeda";

import { db } from "../../../../db/client";
import {
  documentAuditLogs,
  envelopes,
  fields as fieldsTable,
  recipients as recipientsTable,
  users,
} from "../../../../db/schema/index";
import { jobs } from "../../../server/jobs/client";
import { assertEnvelopeMutable } from "./assert-envelope-mutable.server";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";
import { lockEnvelope } from "./lock-envelope.server";

export interface SetDocumentRecipientsOptions {
  userId: number;
  teamId: number;
  id: EnvelopeIdOptions;
  recipients: Array<RecipientData>;
  requestMetadata: ApiRequestMetadata;
}

export const setDocumentRecipients = async ({
  userId,
  teamId,
  id,
  recipients,
  requestMetadata,
}: SetDocumentRecipientsOptions) => {
  assertRecipientIdsUnique(recipients);

  const { envelopeWhere } = await getEnvelopeWhere({
    id,
    type: EnvelopeType.DOCUMENT,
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

  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      id: true,
      name: true,
      email: true,
    },
  });

  if (!user) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "User not found",
    });
  }

  if (!envelope) {
    throw new Error("Document not found");
  }

  await assertEnvelopeMutable(envelope);

  if (envelope.completedAt) {
    throw new Error("Document already complete");
  }

  for (const recipient of recipients) {
    assertCompatibleRecipientRole({
      signatureLevel: envelope.signatureLevel,
      role: recipient.role,
    });
  }

  const { existingRecipients, removedRecipients, persistedRecipients } = await db.transaction(
    async (tx) => {
      await lockEnvelope(tx, envelope.id);

      const lockedEnvelope = await tx.query.envelopes.findFirst({
        where: eq(envelopes.id, envelope.id),
        with: {
          recipients: true,
          fields: true,
        },
      });

      if (!lockedEnvelope) {
        throw new AppError(AppErrorCode.NOT_FOUND, {
          message: "Document not found",
        });
      }

      await assertEnvelopeMutable(lockedEnvelope);

      if (lockedEnvelope.completedAt) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message: "Document already complete",
        });
      }

      const existingRecipients = lockedEnvelope.recipients;

      const { recipients: normalizedRecipients, requestedOrderRecipients } =
        resolveReplacedRecipientSigningOrders({
          recipients: recipients.map((recipient) => ({
            ...recipient,
            email: recipient.email.toLowerCase(),
          })),
          existingRecipients,
        });

      assertCompatibleRecipientGrouping({
        signatureLevel: envelope.signatureLevel,
        recipients: requestedOrderRecipients,
        existingRecipients: normalizedRecipients.filter(
          (recipient) => !requestedOrderRecipients.includes(recipient),
        ),
      });

      const removedRecipients = existingRecipients.filter(
        (existingRecipient) =>
          !normalizedRecipients.some((recipient) => recipient.id === existingRecipient.id),
      );

      for (const removedRecipient of removedRecipients) {
        if (!canRecipientBeModified(removedRecipient, lockedEnvelope.fields)) {
          throw new AppError(AppErrorCode.INVALID_REQUEST, {
            message: "Recipient has already interacted with the document.",
          });
        }
      }

      const linkedRecipients = normalizedRecipients.map((recipient) => {
        const existing = existingRecipients.find(
          (existingRecipient) => existingRecipient.id === recipient.id,
        );

        const canPersistedRecipientBeModified =
          existing && canRecipientBeModified(existing, lockedEnvelope.fields);

        if (
          existing &&
          hasRecipientBeenChanged(existing, recipient) &&
          !canRecipientBeModified(existing, lockedEnvelope.fields)
        ) {
          throw new AppError(AppErrorCode.INVALID_REQUEST, {
            message: "Cannot modify a recipient who has already interacted with the document",
          });
        }

        return {
          ...recipient,
          _persisted: existing,
          canPersistedRecipientBeModified,
        };
      });

      const persistedRecipients = await Promise.all(
        linkedRecipients.map(async (recipient) => {
          let authOptions = ZRecipientAuthOptionsSchema.parse(recipient._persisted?.authOptions);

          if (recipient.actionAuth !== undefined || recipient.accessAuth !== undefined) {
            authOptions = createRecipientAuthOptions({
              accessAuth: recipient.accessAuth || authOptions.accessAuth,
              actionAuth: recipient.actionAuth || authOptions.actionAuth,
            });
          }

          if (recipient._persisted && !recipient.canPersistedRecipientBeModified) {
            return {
              ...recipient._persisted,
              clientId: recipient.clientId,
            };
          }

          const recipientValues = {
            name: recipient.name,
            email: recipient.email,
            role: recipient.role,
            signingOrder: recipient.signingOrder,
            envelopeId: envelope.id,
            sendStatus: recipient.role === RecipientRole.CC ? SendStatus.SENT : SendStatus.NOT_SENT,
            signingStatus:
              recipient.role === RecipientRole.CC ? SigningStatus.SIGNED : SigningStatus.NOT_SIGNED,
            authOptions,
          };

          const [upsertedRecipient] = recipient._persisted
            ? await tx
                .update(recipientsTable)
                .set(recipientValues)
                .where(
                  and(
                    eq(recipientsTable.id, recipient._persisted.id),
                    eq(recipientsTable.envelopeId, envelope.id),
                  ),
                )
                .returning()
            : await tx
                .insert(recipientsTable)
                .values({
                  ...recipientValues,
                  token: nanoid(),
                })
                .returning();

          if (!upsertedRecipient) {
            throw new AppError(AppErrorCode.NOT_FOUND, {
              message: `Recipient ${recipient.id} not found`,
            });
          }

          const recipientId = upsertedRecipient.id;

          // Clear all fields if the recipient role is changed to a type that cannot have fields.
          if (
            recipient._persisted &&
            recipient._persisted.role !== recipient.role &&
            (recipient.role === RecipientRole.CC || recipient.role === RecipientRole.VIEWER)
          ) {
            await tx.delete(fieldsTable).where(eq(fieldsTable.recipientId, recipientId));
          }

          const baseAuditLog = {
            recipientEmail: upsertedRecipient.email,
            recipientName: upsertedRecipient.name,
            recipientId,
            recipientRole: upsertedRecipient.role,
          };

          const changes = recipient._persisted
            ? diffRecipientChanges(recipient._persisted, upsertedRecipient)
            : [];

          // Handle recipient updated audit log.
          if (recipient._persisted && changes.length > 0) {
            await tx.insert(documentAuditLogs).values(
              createDocumentAuditLogData({
                type: DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_UPDATED,
                envelopeId: envelope.id,
                metadata: requestMetadata,
                data: {
                  changes,
                  ...baseAuditLog,
                },
              }),
            );
          }

          // Handle recipient created audit log.
          if (!recipient._persisted) {
            await tx.insert(documentAuditLogs).values(
              createDocumentAuditLogData({
                type: DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_CREATED,
                envelopeId: envelope.id,
                metadata: requestMetadata,
                data: {
                  ...baseAuditLog,
                  accessAuth: recipient.accessAuth || [],
                  actionAuth: recipient.actionAuth || [],
                },
              }),
            );
          }

          return {
            ...upsertedRecipient,
            clientId: recipient.clientId,
          };
        }),
      );

      if (removedRecipients.length > 0) {
        await tx.delete(recipientsTable).where(
          inArray(
            recipientsTable.id,
            removedRecipients.map((recipient) => recipient.id),
          ),
        );

        await tx.insert(documentAuditLogs).values(
          removedRecipients.map((recipient) =>
            createDocumentAuditLogData({
              type: DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_DELETED,
              envelopeId: envelope.id,
              metadata: requestMetadata,
              data: {
                recipientEmail: recipient.email,
                recipientName: recipient.name,
                recipientId: recipient.id,
                recipientRole: recipient.role,
              },
            }),
          ),
        );
      }

      return {
        existingRecipients,
        removedRecipients,
        persistedRecipients,
      };
    },
  );

  if (removedRecipients.length > 0) {
    const isRecipientRemovedEmailEnabled = extractDerivedDocumentEmailSettings(
      envelope.documentMeta,
    ).recipientRemoved;

    if (isRecipientRemovedEmailEnabled) {
      await Promise.all(
        removedRecipients.map(async (recipient) => {
          if (
            recipient.sendStatus !== SendStatus.SENT ||
            recipient.role === RecipientRole.CC ||
            !isRecipientEmailValidForSending(recipient)
          ) {
            return;
          }

          await jobs.triggerJob({
            name: "send.recipient.removed.email",
            payload: {
              envelopeId: envelope.id,
              recipientEmail: recipient.email,
              recipientName: recipient.name,
              inviterName: user.name || undefined,
            },
          });
        }),
      );
    }
  }

  // Filter out recipients that have been removed or have been updated.
  const filteredRecipients: Array<RecipientDataWithClientId> = existingRecipients.filter(
    (recipient) => {
      const isRemoved = removedRecipients.find(
        (removedRecipient) => removedRecipient.id === recipient.id,
      );
      const isUpdated = persistedRecipients.find(
        (persistedRecipient) => persistedRecipient.id === recipient.id,
      );

      return !isRemoved && !isUpdated;
    },
  );

  return {
    recipients: [...filteredRecipients, ...persistedRecipients],
  };
};

/**
 * If you change this you MUST update the `hasRecipientBeenChanged` function.
 */
type RecipientData = {
  id?: number | null;
  clientId?: string | null;
  email: string;
  name: string;
  role: RecipientRole;
  signingOrder?: number | null;
  accessAuth?: Array<TRecipientAccessAuthTypes>;
  actionAuth?: Array<TRecipientActionAuthTypes>;
};

type RecipientDataWithClientId = Recipient & {
  clientId?: string | null;
};

const hasRecipientBeenChanged = (recipient: Recipient, newRecipientData: RecipientData) => {
  const authOptions = ZRecipientAuthOptionsSchema.parse(recipient.authOptions);

  // Omitted auth keeps the stored value when written, so it is not a change. The editors never
  // send `accessAuth`, which would otherwise lock every save once a recipient with it has signed.
  const hasAccessAuthChanged =
    newRecipientData.accessAuth !== undefined &&
    !isDeepEqual(authOptions.accessAuth, newRecipientData.accessAuth);
  const hasActionAuthChanged =
    newRecipientData.actionAuth !== undefined &&
    !isDeepEqual(authOptions.actionAuth, newRecipientData.actionAuth);

  return (
    recipient.email !== newRecipientData.email ||
    recipient.name !== newRecipientData.name ||
    recipient.role !== newRecipientData.role ||
    // Null and undefined both mean "no order": the request schema cannot
    // carry null, so a persisted null arrives as undefined
    (recipient.signingOrder ?? null) !== (newRecipientData.signingOrder ?? null) ||
    hasAccessAuthChanged ||
    hasActionAuthChanged
  );
};
