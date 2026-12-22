import { db } from "@graffiti/db";
import { EnvelopeType, RecipientRole, SendStatus, SigningStatus } from "@graffiti/db/enums";
import {
  documentAuditLogs,
  envelopes,
  fields as fieldsTable,
  recipients as recipientsTable,
  users,
} from "@graffiti/db/schema";
import type { Recipient } from "@graffiti/db/types";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/lib/types/document-audit-logs";
import type { TRecipientAccessAuthTypes } from "@graffiti/lib/types/document-auth";
import { ZRecipientAuthOptionsSchema } from "@graffiti/lib/types/document-auth";
import type { TRecipientActionAuthTypes } from "@graffiti/lib/types/document-auth";
import type { ApiRequestMetadata } from "@graffiti/lib/universal/extract-request-metadata";
import { nanoid } from "@graffiti/lib/universal/id";
import {
  createDocumentAuditLogData,
  diffRecipientChanges,
} from "@graffiti/lib/utils/document-audit-logs";
import { createRecipientAuthOptions } from "@graffiti/lib/utils/document-auth";
import { and, eq, inArray } from "drizzle-orm";
import { isDeepEqual } from "remeda";

import { AppError, AppErrorCode } from "../../errors/app-error";
import { jobs } from "../../jobs/client";
import { extractDerivedDocumentEmailSettings } from "../../types/document-email";
import type { EnvelopeIdOptions } from "../../utils/envelope";
import { assertRecipientIdsUnique } from "../../utils/fields";
import { canRecipientBeModified, isRecipientEmailValidForSending } from "../../utils/recipients";
import { assertEnvelopeMutable } from "../envelope/assert-envelope-mutable";
import { getEnvelopeWhere } from "../envelope/get-envelope-by-id";
import { lockEnvelope } from "../envelope/lock-envelope";
import { assertCompatibleRecipientGrouping } from "../signature-level/assert-compatible-recipient-grouping";
import { assertCompatibleRecipientRole } from "../signature-level/assert-compatible-recipient-role";
import { resolveReplacedRecipientSigningOrders } from "./assign-omitted-recipient-signing-orders";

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
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    with: {
      team: {
        columns: {},
        with: {
          teamClaim: true,
        },
      },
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

  const recipientsHaveActionAuth = recipients.some(
    (recipient) => recipient.actionAuth && recipient.actionAuth.length > 0,
  );

  // Check if user has permission to set the global action auth.
  if (recipientsHaveActionAuth && !envelope.team.teamClaim.flags.cfr21) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "You do not have permission to set the action auth",
    });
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
