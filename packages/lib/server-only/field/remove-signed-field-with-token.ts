import { DocumentStatus, RecipientRole, SigningStatus } from '@graffiti/db/enums';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { assertSenderNotDisabled } from '@graffiti/lib/server-only/user/assert-user-not-disabled';
import { DOCUMENT_AUDIT_LOG_TYPE } from '@graffiti/lib/types/document-audit-logs';
import type { RequestMetadata } from '@graffiti/lib/universal/extract-request-metadata';
import { createDocumentAuditLogData } from '@graffiti/lib/utils/document-audit-logs';
import { getRecipientFieldsWhereInput } from '@graffiti/lib/utils/recipient-queries';
import { assertRecipientNotExpired } from '@graffiti/lib/utils/recipients';
import { prisma } from '@graffiti/prisma';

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
  const recipient = await prisma.recipient.findFirstOrThrow({
    where: {
      token,
    },
  });

  const field = await prisma.field.findFirstOrThrow({
    where: {
      id: fieldId,
      recipient: getRecipientFieldsWhereInput({
        recipient,
        allowAssistantAccessToOtherRecipients: true,
      }),
    },
    include: {
      envelope: true,
      recipient: true,
    },
  });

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

  await prisma.$transaction(async (tx) => {
    await lockFieldForSigning(tx, {
      envelopeId: envelope.id,
      fieldId: field.id,
      recipientId: recipient.id,
    });

    await tx.field.update({
      where: {
        id: field.id,
      },
      data: {
        customText: '',
        inserted: false,
      },
    });

    await tx.signature.deleteMany({
      where: {
        fieldId: field.id,
      },
    });

    if (recipient.role !== RecipientRole.ASSISTANT) {
      await tx.documentAuditLog.create({
        data: createDocumentAuditLogData({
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
      });
    }
  });
};
