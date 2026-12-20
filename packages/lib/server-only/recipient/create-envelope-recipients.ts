import { db } from '@graffiti/db';
import { EnvelopeType, RecipientRole, SendStatus, SigningStatus } from '@graffiti/db/enums';
import { documentAuditLogs, recipients as recipientsTable } from '@graffiti/db/schema';
import { DOCUMENT_AUDIT_LOG_TYPE } from '@graffiti/lib/types/document-audit-logs';
import type { TRecipientAccessAuthTypes, TRecipientActionAuthTypes } from '@graffiti/lib/types/document-auth';
import type { ApiRequestMetadata } from '@graffiti/lib/universal/extract-request-metadata';
import { nanoid } from '@graffiti/lib/universal/id';
import { createDocumentAuditLogData } from '@graffiti/lib/utils/document-audit-logs';
import { createRecipientAuthOptions } from '@graffiti/lib/utils/document-auth';
import { eq } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import type { EnvelopeIdOptions } from '../../utils/envelope';
import { mapRecipientToLegacyRecipient } from '../../utils/recipients';
import { assertEnvelopeMutable } from '../envelope/assert-envelope-mutable';
import { getEnvelopeWhere } from '../envelope/get-envelope-by-id';
import { lockEnvelope } from '../envelope/lock-envelope';
import { assertCompatibleRecipientGrouping } from '../signature-level/assert-compatible-recipient-grouping';
import { assertCompatibleRecipientRole } from '../signature-level/assert-compatible-recipient-role';
import { assignOmittedRecipientSigningOrders } from './assign-omitted-recipient-signing-orders';

export interface CreateEnvelopeRecipientsOptions {
  userId: number;
  teamId: number;
  id: EnvelopeIdOptions;
  recipients: Array<{
    email: string;
    name: string;
    role: RecipientRole;
    signingOrder?: number | null;
    accessAuth?: Array<TRecipientAccessAuthTypes>;
    actionAuth?: Array<TRecipientActionAuthTypes>;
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
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    with: {
      team: {
        columns: {},
        with: {
          organisation: {
            columns: {},
            with: {
              organisationClaim: true,
            },
          },
        },
      },
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Envelope not found',
    });
  }

  await assertEnvelopeMutable(envelope);

  if (envelope.completedAt) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: 'Envelope already complete',
    });
  }

  const recipientsHaveActionAuth = recipientsToCreate.some(
    (recipient) => recipient.actionAuth && recipient.actionAuth.length > 0,
  );

  // Check if user has permission to set the global action auth.
  if (recipientsHaveActionAuth && !envelope.team.organisation.organisationClaim.flags.cfr21) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'You do not have permission to set the action auth',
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

    return await Promise.all(
      normalizedRecipients.map(async (recipient) => {
        const authOptions = createRecipientAuthOptions({
          accessAuth: recipient.accessAuth ?? [],
          actionAuth: recipient.actionAuth ?? [],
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
            signingStatus: recipient.role === RecipientRole.CC ? SigningStatus.SIGNED : SigningStatus.NOT_SIGNED,
            authOptions,
          })
          .returning();

        if (!createdRecipient) {
          throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
            message: 'Failed to create recipient',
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
                actionAuth: recipient.actionAuth ?? [],
              },
            }),
          );
        }

        return createdRecipient;
      }),
    );
  });

  return {
    recipients: createdRecipients.map((recipient) => mapRecipientToLegacyRecipient(recipient, envelope)),
  };
};
