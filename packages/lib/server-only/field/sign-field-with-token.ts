import { db } from '@graffiti/db';
import { DocumentStatus, FieldType, RecipientRole, SigningStatus } from '@graffiti/db/enums';
import { documentAuditLogs, documentMetas, envelopes, fields, recipients, signatures } from '@graffiti/db/schema';
import { and, eq, exists } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { match } from 'ts-pattern';

import { DEFAULT_DOCUMENT_DATE_FORMAT } from '../../constants/date-formats';
import { DEFAULT_DOCUMENT_TIME_ZONE } from '../../constants/time-zones';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { DOCUMENT_AUDIT_LOG_TYPE } from '../../types/document-audit-logs';
import type { TRecipientActionAuth } from '../../types/document-auth';
import type { RequestMetadata } from '../../universal/extract-request-metadata';
import { createDocumentAuditLogData } from '../../utils/document-audit-logs';
import { assertLegacyFieldValueAllowed } from '../../utils/legacy-field-signing';
import { getRecipientFieldsCondition } from '../../utils/recipient-conditions';
import { assertRecipientNotExpired } from '../../utils/recipients';
import { validateFieldAuth } from '../document/validate-field-auth';
import { assertSenderNotDisabled } from '../user/assert-user-not-disabled';
import { lockFieldForSigning } from './lock-field-for-signing';

export type SignFieldWithTokenOptions = {
  token: string;
  fieldId: number;
  value: string;
  isBase64?: boolean;
  userId?: number;
  authOptions?: TRecipientActionAuth;
  requestMetadata?: RequestMetadata;
};

/**
 * Please read.
 *
 * Content within this function has been duplicated in the
 * createDocumentFromDirectTemplate file.
 *
 * Any update to this should be reflected in the other file if required. Which values a field
 * accepts is shared through `assertLegacyFieldValueAllowed`.
 *
 * Todo: Extract common logic.
 */
export const signFieldWithToken = async ({
  token,
  fieldId,
  value,
  isBase64,
  userId,
  authOptions,
  requestMetadata,
}: SignFieldWithTokenOptions) => {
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
      envelope: {
        with: {
          recipients: true,
        },
      },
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

  if (!recipient) {
    throw new Error(`Recipient not found for field ${field.id}`);
  }

  await assertSenderNotDisabled({ userId: envelope.userId });

  if (envelope.internalVersion !== 1) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Envelope ${envelope.id} is not a version 1 envelope`,
    });
  }

  if (envelope.deletedAt) {
    throw new Error(`Document ${envelope.id} has been deleted`);
  }

  if (envelope.status !== DocumentStatus.PENDING) {
    throw new Error(`Document ${envelope.id} must be pending for signing`);
  }

  assertRecipientNotExpired(recipient);

  if (recipient.signingStatus === SigningStatus.SIGNED || field.recipient.signingStatus === SigningStatus.SIGNED) {
    throw new Error(`Recipient ${recipient.id} has already signed`);
  }

  if (field.inserted) {
    throw new Error(`Field ${fieldId} has already been inserted`);
  }

  // Unreachable code based on the above query but we need to satisfy TypeScript
  if (field.recipientId === null) {
    throw new Error(`Field ${fieldId} has no recipientId`);
  }

  if (
    field.type === FieldType.SIGNATURE &&
    recipient.role === RecipientRole.ASSISTANT &&
    field.recipientId !== recipient.id
  ) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: 'Assistant recipients cannot sign signature fields',
    });
  }

  const [documentMeta] = await db
    .select({
      typedSignatureEnabled: documentMetas.typedSignatureEnabled,
      timezone: documentMetas.timezone,
      dateFormat: documentMetas.dateFormat,
    })
    .from(documentMetas)
    .innerJoin(envelopes, eq(envelopes.documentMetaId, documentMetas.id))
    .where(eq(envelopes.id, envelope.id));

  assertLegacyFieldValueAllowed({
    field,
    value,
    isBase64,
    typedSignatureEnabled: documentMeta?.typedSignatureEnabled,
  });

  const derivedRecipientActionAuth = await validateFieldAuth({
    documentAuthOptions: envelope.authOptions,
    recipient,
    field,
    userId,
    authOptions,
  });

  const isSignatureField = field.type === FieldType.SIGNATURE || field.type === FieldType.FREE_SIGNATURE;

  let customText = !isSignatureField ? value : undefined;

  const signatureImageAsBase64 = isSignatureField && isBase64 ? value : undefined;
  const typedSignature = isSignatureField && !isBase64 ? value : undefined;

  if (field.type === FieldType.DATE) {
    customText = DateTime.now()
      .setZone(documentMeta?.timezone ?? DEFAULT_DOCUMENT_TIME_ZONE)
      .toFormat(documentMeta?.dateFormat ?? DEFAULT_DOCUMENT_DATE_FORMAT);
  }

  const assistant = recipient.role === RecipientRole.ASSISTANT ? recipient : undefined;

  return await db.transaction(async (tx) => {
    const { field: lockedField } = await lockFieldForSigning(tx, {
      envelopeId: envelope.id,
      fieldId: field.id,
      recipientId: recipient.id,
    });

    if (lockedField.inserted) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: `Field ${fieldId} has already been inserted`,
      });
    }

    const [updatedField] = await tx
      .update(fields)
      .set({
        customText,
        inserted: true,
      })
      .where(eq(fields.id, field.id))
      .returning();

    if (!updatedField) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: `Field ${fieldId} not found`,
      });
    }

    if (isSignatureField) {
      const [signature] = await tx
        .insert(signatures)
        .values({
          fieldId: field.id,
          recipientId: field.recipientId,
          signatureImageAsBase64,
          typedSignature,
        })
        .onConflictDoUpdate({
          target: signatures.fieldId,
          set: {
            signatureImageAsBase64,
            typedSignature,
          },
        })
        .returning();

      // Dirty but I don't want to deal with type information
      Object.assign(updatedField, {
        signature,
      });
    }

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        type:
          assistant && field.recipientId !== assistant.id
            ? DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_PREFILLED
            : DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED,
        envelopeId: envelope.id,
        user: {
          email: assistant?.email ?? recipient.email,
          name: assistant?.name ?? recipient.name,
        },
        requestMetadata,
        data: {
          recipientEmail: recipient.email,
          recipientId: recipient.id,
          recipientName: recipient.name,
          recipientRole: recipient.role,
          fieldId: updatedField.secondaryId,
          field: match(updatedField.type)
            .with(FieldType.SIGNATURE, FieldType.FREE_SIGNATURE, (type) => ({
              type,
              data: signatureImageAsBase64 || typedSignature || '',
            }))
            .with(FieldType.DATE, FieldType.EMAIL, FieldType.NAME, FieldType.TEXT, FieldType.INITIALS, (type) => ({
              type,
              data: updatedField.customText,
            }))
            .with(FieldType.NUMBER, FieldType.RADIO, FieldType.CHECKBOX, FieldType.DROPDOWN, (type) => ({
              type,
              data: updatedField.customText,
            }))
            .exhaustive(),
          fieldSecurity: derivedRecipientActionAuth
            ? {
                type: derivedRecipientActionAuth,
              }
            : undefined,
        },
      }),
    );

    return updatedField;
  });
};
