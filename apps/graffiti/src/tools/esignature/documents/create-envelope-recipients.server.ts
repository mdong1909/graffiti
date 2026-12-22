import { assignOmittedRecipientSigningOrders } from "@graffiti/server/recipient/assign-omitted-recipient-signing-orders.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { nanoid } from "@graffiti/shared/id.ts";
import {
  EnvelopeType,
  RecipientRole,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { assertCompatibleRecipientGrouping } from "@graffiti/shared/signature-level/assert-compatible-recipient-grouping.ts";
import { assertCompatibleRecipientRole } from "@graffiti/shared/signature-level/assert-compatible-recipient-role.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type { TDocumentAccessAuthTypes } from "@graffiti/shared/types/document-auth.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { createRecipientAuthOptions } from "@graffiti/shared/utils/document-auth.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentAuditLogs, recipients as recipientsTable } from "../../../../db/schema/index";
import { linkRecipientsToAccounts } from "../signing/link-recipients.server";
import { assertEnvelopeMutable } from "./assert-envelope-mutable.server";
import { getEnvelopeWhere } from "./get-envelope-by-id.server";
import { lockEnvelope } from "./lock-envelope.server";

export interface CreateEnvelopeRecipientsOptions {
  userId: number;
  teamId: number;
  id: EnvelopeIdOptions;
  recipients: Array<{
    email: string;
    name: string;
    role: RecipientRole;
    signingOrder?: number | null;
    accessAuth?: Array<TDocumentAccessAuthTypes>;
  }>;
  requestMetadata?: ApiRequestMetadata;
}

export const createEnvelopeRecipients = async ({
  userId,
  teamId,
  id,
  recipients: recipientsToCreate,
  requestMetadata,
}: CreateEnvelopeRecipientsOptions) => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id,
    type: null,
    userId,
    teamId,
    permission: "esignature.send",
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    with: {},
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope not found",
    });
  }

  await assertEnvelopeMutable(envelope);

  if (envelope.completedAt) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "Envelope already complete",
    });
  }

  for (const recipient of recipientsToCreate) {
    assertCompatibleRecipientRole({
      signatureLevel: envelope.signatureLevel,
      role: recipient.role,
    });
  }

  const createdRecipients = await db.transaction(async (tx) => {
    // Lock the envelope so concurrent additions allocate distinct signing orders.
    const lockedEnvelope = await lockEnvelope(tx, envelope.id);

    await assertEnvelopeMutable(lockedEnvelope);

    const existingRecipients = await tx
      .select()
      .from(recipientsTable)
      .where(eq(recipientsTable.envelopeId, envelope.id));

    assertCompatibleRecipientGrouping({
      signatureLevel: envelope.signatureLevel,
      recipients: recipientsToCreate,
      existingRecipients,
    });

    const normalizedRecipients = assignOmittedRecipientSigningOrders({
      recipients: recipientsToCreate.map((recipient) => ({
        ...recipient,
        email: recipient.email.toLowerCase(),
      })),
      existingRecipients,
    });

    const created = await Promise.all(
      normalizedRecipients.map(async (recipient) => {
        const authOptions = createRecipientAuthOptions({
          accessAuth: recipient.accessAuth ?? [],
        });

        const [createdRecipient] = await tx
          .insert(recipientsTable)
          .values({
            envelopeId: envelope.id,
            name: recipient.name,
            email: recipient.email,
            role: recipient.role,
            signingOrder: recipient.signingOrder,
            token: nanoid(),
            sendStatus: recipient.role === RecipientRole.CC ? SendStatus.SENT : SendStatus.NOT_SENT,
            signingStatus:
              recipient.role === RecipientRole.CC ? SigningStatus.SIGNED : SigningStatus.NOT_SIGNED,
            authOptions,
          })
          .returning();

        if (!createdRecipient) {
          throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
            message: "Failed to create recipient",
          });
        }

        // Handle recipient created audit log.
        if (envelope.type === EnvelopeType.DOCUMENT) {
          await tx.insert(documentAuditLogs).values(
            createDocumentAuditLogData({
              type: DOCUMENT_AUDIT_LOG_TYPE.RECIPIENT_CREATED,
              envelopeId: envelope.id,
              metadata: requestMetadata,
              data: {
                recipientEmail: createdRecipient.email,
                recipientName: createdRecipient.name,
                recipientId: createdRecipient.id,
                recipientRole: createdRecipient.role,
                accessAuth: recipient.accessAuth ?? [],
              },
            }),
          );
        }

        return createdRecipient;
      }),
    );

    await linkRecipientsToAccounts(tx, eq(recipientsTable.envelopeId, envelope.id));

    return created;
  });

  return {
    recipients: createdRecipients,
  };
};
