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
import type { TDocumentAccessAuthTypes } from "@graffiti/shared/types/document-auth.ts";
import { ZRecipientAuthOptionsSchema } from "@graffiti/shared/types/document-auth.ts";
import {
  createDocumentAuditLogData,
  diffRecipientChanges,
} from "@graffiti/shared/utils/document-audit-logs.ts";
import { createRecipientAuthOptions } from "@graffiti/shared/utils/document-auth.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { assertRecipientIdsUnique } from "@graffiti/shared/utils/fields.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import {
  documentAuditLogs,
  envelopes,
  fields as fieldsTable,
  recipients as recipientsTable,
} from "../../../../db/schema/index";
import {
  getLinkAfterEmailChange,
  linkRecipientsToAccounts,
} from "../signing/link-recipients.server";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";
import { assertEnvelopeIsDraft, lockDraftEnvelope } from "./lock-draft-envelope.server";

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
  });

  if (!envelope) {
    throw new Error("Document not found");
  }

  assertEnvelopeIsDraft(envelope);

  for (const recipient of recipients) {
    assertCompatibleRecipientRole({
      signatureLevel: envelope.signatureLevel,
      role: recipient.role,
    });
  }

  const { existingRecipients, removedRecipients, persistedRecipients } = await db.transaction(
    async (tx) => {
      await lockDraftEnvelope(tx, envelope.id);

      const lockedEnvelope = await tx.query.envelopes.findFirst({
        where: eq(envelopes.id, envelope.id),
        with: {
          recipients: true,
        },
      });

      if (!lockedEnvelope) {
        throw new AppError(AppErrorCode.NOT_FOUND, {
          message: "Document not found",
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

      const linkedRecipients = normalizedRecipients.map((recipient) => ({
        ...recipient,
        _persisted: existingRecipients.find(
          (existingRecipient) => existingRecipient.id === recipient.id,
        ),
      }));

      const persistedRecipients = await Promise.all(
        linkedRecipients.map(async (recipient) => {
          let authOptions = ZRecipientAuthOptionsSchema.parse(recipient._persisted?.authOptions);

          if (recipient.accessAuth !== undefined) {
            authOptions = createRecipientAuthOptions({
              accessAuth: recipient.accessAuth,
            });
          }

          const recipientValues = {
            name: recipient.name,
            email: recipient.email,
            userId: recipient._persisted
              ? getLinkAfterEmailChange(recipient._persisted, recipient.email)
              : null,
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

      await linkRecipientsToAccounts(tx, eq(recipientsTable.envelopeId, envelope.id));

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

type RecipientData = {
  id?: number | null;
  clientId?: string | null;
  email: string;
  name: string;
  role: RecipientRole;
  signingOrder?: number | null;
  accessAuth?: Array<TDocumentAccessAuthTypes>;
};

type RecipientDataWithClientId = Recipient & {
  clientId?: string | null;
};
