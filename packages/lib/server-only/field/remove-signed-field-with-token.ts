import { db } from '@graffiti/db';
import { DocumentStatus, RecipientRole, SigningStatus } from '@graffiti/db/enums';
import { documentAuditLogs, fields, recipients, signatures } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { assertSenderNotDisabled } from '@graffiti/lib/server-only/user/assert-user-not-disabled';
import { DOCUMENT_AUDIT_LOG_TYPE } from '@graffiti/lib/types/document-audit-logs';
import type { RequestMetadata } from '@graffiti/lib/universal/extract-request-metadata';
import { createDocumentAuditLogData } from '@graffiti/lib/utils/document-audit-logs';
import { getRecipientFieldsCondition } from '@graffiti/lib/utils/recipient-conditions';
import { assertRecipientNotExpired } from '@graffiti/lib/utils/recipients';
import { and, eq, exists } from 'drizzle-orm';

import { lockFieldForSigning } from './lock-field-for-signing';

export type RemovedSignedFieldWithTokenOptions = {
  token: string;
  fieldId: number;
  requestMetadata?: RequestMetadata;
};

export const removeSignedFieldWithToken = async ({
  token,
  fieldId,
  requestMetadata,
}: RemovedSignedFieldWithTokenOptions) => {
  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.token, token),
  });

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Recipient not found',
    });
  }

  const field = await db.query.fields.findFirst({
    where: (field) =>
      and(
        eq(field.id, fieldId),
        exists(
          db
            .select({ id: recipients.id })
            .from(recipients)
            .where(
              and(
                eq(recipients.id, field.recipientId),
                getRecipientFieldsCondition({
                  recipient,
                  allowAssistantAccessToOtherRecipients: true,
                }),
              ),
            ),
        ),
      ),
    with: {
      envelope: true,
      recipient: true,
    },
  });

  if (!field) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Field not found',
    });
  }

  const { envelope } = field;

  if (!envelope) {
    throw new Error(`Document not found for field ${field.id}`);
  }

  await assertSenderNotDisabled({ userId: envelope.userId });

  if (envelope.internalVersion !== 1) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Envelope ${envelope.id} is not a version 1 envelope`,
    });
  }

  if (envelope.status !== DocumentStatus.PENDING) {
    throw new Error(`Document ${envelope.id} must be pending`);
  }

  assertRecipientNotExpired(recipient);

  if (recipient?.signingStatus === SigningStatus.SIGNED || field.recipient.signingStatus === SigningStatus.SIGNED) {
    throw new Error(`Recipient ${recipient.id} has already signed`);
  }

  // Unreachable code based on the above query but we need to satisfy TypeScript
  if (field.recipientId === null) {
    throw new Error(`Field ${fieldId} has no recipientId`);
  }

  await db.transaction(async (tx) => {
    await lockFieldForSigning(tx, {
      envelopeId: envelope.id,
      fieldId: field.id,
      recipientId: recipient.id,
    });

    await tx
      .update(fields)
      .set({
        customText: '',
        inserted: false,
      })
      .where(eq(fields.id, field.id));

    await tx.delete(signatures).where(eq(signatures.fieldId, field.id));

    if (recipient.role !== RecipientRole.ASSISTANT) {
      await tx.insert(documentAuditLogs).values(
        createDocumentAuditLogData({
          type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_UNINSERTED,
          envelopeId: envelope.id,
          user: {
            name: recipient.name,
            email: recipient.email,
          },
          requestMetadata,
          data: {
            field: field.type,
            fieldId: field.secondaryId,
          },
        }),
      );
    }
  });
};
