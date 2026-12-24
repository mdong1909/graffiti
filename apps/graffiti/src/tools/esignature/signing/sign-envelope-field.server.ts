import { isBase64Image } from "@graffiti/shared/constants/signatures.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { RequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { DocumentStatus, FieldType, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { Field } from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type {
  TSignEnvelopeFieldRequest,
  TSignEnvelopeFieldValue,
} from "@graffiti/shared/types/signing/sign-envelope-field.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { extractFieldInsertionValues } from "@graffiti/shared/utils/envelope-signing.ts";
import { assertRecipientNotExpired } from "@graffiti/shared/utils/recipients.ts";
import { and, eq } from "drizzle-orm";
import { match } from "ts-pattern";

import { db } from "../../../../db/client";
import { documentAuditLogs, fields, recipients, signatures } from "../../../../db/schema/index";
import { assertSenderNotDisabled } from "../../../server/user/assert-user-not-disabled";
import { lockFieldForSigning } from "./lock-field-for-signing.server";

export type SignEnvelopeFieldOptions = TSignEnvelopeFieldRequest & {
  /**
   * The recipient's signing token. Whether its holder may act as the recipient is checked by the route.
   */
  token: string;
  requestMetadata: RequestMetadata;
};

/**
 * Inserts or clears a field's value as the recipient holding `token`, who can only change their own fields.
 */
export const signEnvelopeField = async ({
  token,
  fieldId,
  fieldValue,
  requestMetadata,
}: SignEnvelopeFieldOptions) => {
  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.token, token),
  });

  if (!recipient) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  const field = await db.query.fields.findFirst({
    where: and(
      eq(fields.id, fieldId),
      eq(fields.envelopeId, recipient.envelopeId),
      eq(fields.recipientId, recipient.id),
    ),
    with: {
      envelope: {
        with: {
          documentMeta: true,
        },
      },
    },
  });

  if (!field) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `Field ${fieldId} not found`,
    });
  }

  const { envelope } = field;
  const { documentMeta } = envelope;

  await assertSenderNotDisabled({ envelopeId: envelope.id });

  assertFieldAcceptsValue({ field, fieldValue });

  if (envelope.deletedAt) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Document ${envelope.id} has been deleted`,
    });
  }

  if (envelope.status !== DocumentStatus.PENDING) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Document ${envelope.id} must be pending for signing`,
    });
  }

  assertRecipientNotExpired(recipient);

  if (recipient.signingStatus === SigningStatus.SIGNED) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Recipient ${recipient.id} has already signed`,
    });
  }

  let signatureImageAsBase64 = null;
  let typedSignature = null;

  if (fieldValue.type === FieldType.SIGNATURE && fieldValue.value) {
    const isBase64 = isBase64Image(fieldValue.value);

    signatureImageAsBase64 = isBase64 ? fieldValue.value : null;
    typedSignature = !isBase64 ? fieldValue.value : null;
  }

  return await db.transaction(async (tx) => {
    const { recipient: lockedRecipient, field: lockedField } = await lockFieldForSigning(tx, {
      envelopeId: envelope.id,
      fieldId: field.id,
      recipientId: recipient.id,
      token,
    });

    assertFieldAcceptsValue({ field: lockedField, fieldValue });

    const { customText, inserted } = extractFieldInsertionValues({
      fieldValue,
      field: lockedField,
      documentMeta,
    });

    const [updatedField] = await tx
      .update(fields)
      .set({
        customText,
        inserted,
      })
      .where(eq(fields.id, lockedField.id))
      .returning();

    if (!updatedField) {
      throw new AppError(AppErrorCode.NOT_FOUND);
    }

    if (!inserted) {
      await tx.delete(signatures).where(eq(signatures.fieldId, lockedField.id));

      await tx.insert(documentAuditLogs).values(
        createDocumentAuditLogData({
          type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_UNINSERTED,
          envelopeId: envelope.id,
          user: {
            name: lockedRecipient.name,
            email: lockedRecipient.email,
          },
          requestMetadata,
          data: {
            field: updatedField.type,
            fieldId: updatedField.id,
          },
        }),
      );

      return {
        // The signing page merges the answer into its own fields, so the deleted signature
        // must be returned as null rather than omitted.
        signedField: { ...updatedField, signature: null },
      };
    }

    const [signature] =
      lockedField.type === FieldType.SIGNATURE
        ? await tx
            .insert(signatures)
            .values({
              fieldId: lockedField.id,
              recipientId: lockedField.recipientId,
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
            .returning()
        : [];

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED,
        envelopeId: envelope.id,
        user: {
          email: lockedRecipient.email,
          name: lockedRecipient.name,
        },
        requestMetadata,
        data: {
          recipientEmail: lockedRecipient.email,
          recipientId: lockedRecipient.id,
          recipientName: lockedRecipient.name,
          recipientRole: lockedRecipient.role,
          fieldId: updatedField.id,
          field: match(updatedField.type)
            .with(FieldType.SIGNATURE, FieldType.FREE_SIGNATURE, (type) => ({
              type,
              data: signatureImageAsBase64 || typedSignature || "",
            }))
            .with(
              FieldType.DATE,
              FieldType.EMAIL,
              FieldType.NAME,
              FieldType.TEXT,
              FieldType.INITIALS,
              FieldType.CHECKBOX,
              (type) => ({
                type,
                data: updatedField.customText,
              }),
            )
            .exhaustive(),
        },
      }),
    );

    return {
      signedField: { ...updatedField, signature: signature ?? null },
    };
  });
};

type AssertFieldAcceptsValueOptions = {
  field: Pick<Field, "type">;
  fieldValue: TSignEnvelopeFieldValue;
};

const assertFieldAcceptsValue = ({ field, fieldValue }: AssertFieldAcceptsValueOptions) => {
  if (fieldValue.type !== field.type) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Selected values do not match the field values",
    });
  }
};
