import { isFieldGroupValueShared } from "@graffiti/shared/constants/field-groups.ts";
import { isBase64Image } from "@graffiti/shared/constants/signatures.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { RequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import {
  DocumentStatus,
  FieldType,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import type { Field, Recipient } from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type {
  TSignEnvelopeFieldRequest,
  TSignEnvelopeFieldValue,
} from "@graffiti/shared/types/signing/sign-envelope-field.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import {
  extractFieldInsertionValues,
  extractGroupedCheckboxInsertionValues,
  extractGroupedRadioInsertionValues,
} from "@graffiti/shared/utils/envelope-signing.ts";
import type {
  ExtractFieldInsertionValuesOptions,
  FieldInsertionValues,
} from "@graffiti/shared/utils/envelope-signing.ts";
import { assertRecipientNotExpired } from "@graffiti/shared/utils/recipients.ts";
import { and, asc, eq, inArray } from "drizzle-orm";
import { match } from "ts-pattern";

import { db } from "../../../../db/client";
import { documentAuditLogs, fields, recipients, signatures } from "../../../../db/schema/index";
import { assertSenderNotDisabled } from "../../../server/user/assert-user-not-disabled";
import { getRecipientFieldsCondition } from "../documents/recipient-conditions.server";
import { lockFieldForSigning } from "./lock-field-for-signing.server";
import { validateFieldAuth } from "./validate-field-auth.server";

export type SignEnvelopeFieldOptions = TSignEnvelopeFieldRequest & {
  /**
   * The recipient's signing token: the credential, since signing needs no account.
   */
  token: string;

  /**
   * The signed-in user, if any, for field auth that asks for the recipient's account.
   */
  userId?: number;
  requestMetadata: RequestMetadata;
};

/**
 * Inserts or clears a field's value as the recipient holding `token`. An assistant may fill another recipient's
 * fields, but not their signatures. Answers every field the request changed, the field's group included.
 */
export const signEnvelopeField = async ({
  token,
  fieldId,
  fieldValue,
  authOptions,
  userId,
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
      inArray(
        fields.recipientId,
        db
          .select({ id: recipients.id })
          .from(recipients)
          .where(
            getRecipientFieldsCondition({
              recipient,
              allowAssistantAccessToOtherRecipients: true,
            }),
          ),
      ),
    ),
    with: {
      envelope: {
        with: {
          recipients: true,
          documentMeta: true,
        },
      },
      recipient: true,
    },
  });

  if (!field) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `Field ${fieldId} not found`,
    });
  }

  const { envelope } = field;
  const { documentMeta } = envelope;

  await assertSenderNotDisabled({ userId: envelope.userId });

  assertFieldAcceptsValue({ recipient, field, fieldValue });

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

  // Both are checked because an assistant may insert values into a field belonging to
  // another recipient, and neither signing window may have closed. For every other
  // role these reference the same recipient.
  assertRecipientNotExpired(recipient);
  assertRecipientNotExpired(field.recipient);

  if (
    recipient.signingStatus === SigningStatus.SIGNED ||
    field.recipient.signingStatus === SigningStatus.SIGNED
  ) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Recipient ${recipient.id} has already signed`,
    });
  }

  // Action auth is slow, so it runs before the envelope is locked. It only applies to
  // signature fields, which cannot be grouped, so whether this request inserts or clears
  // the field is known from the request alone.
  const isClearingSignature = fieldValue.type === FieldType.SIGNATURE && !fieldValue.value;

  const derivedRecipientActionAuth = isClearingSignature
    ? undefined
    : await validateFieldAuth({
        documentAuthOptions: envelope.authOptions,
        recipient,
        field,
        userId,
        authOptions,
      });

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
    });

    assertFieldAcceptsValue({ recipient: lockedRecipient, field: lockedField, fieldValue });

    const assistant =
      lockedRecipient.role === RecipientRole.ASSISTANT ? lockedRecipient : undefined;

    let groupFields: Array<Field> = [lockedField];

    // Load all the fields in the group if available. This includes the field itself, since
    // it matches every condition.
    if (lockedField.groupId) {
      groupFields = await tx.query.fields.findMany({
        where: and(
          eq(fields.envelopeId, envelope.id),
          eq(fields.recipientId, lockedField.recipientId),
          eq(fields.groupId, lockedField.groupId),
          eq(fields.type, lockedField.type),
        ),
        orderBy: asc(fields.id),
      });
    }

    const fieldInsertionValues = extractSignedFieldInsertionValues({
      field: lockedField,
      groupFields,
      fieldValue,
      documentMeta,
    });

    // Signing a field of a group writes every field in the group. Only the field which was
    // signed, and the fields whose value changes with it, are recorded in the audit log.
    const fieldIdsToLog = new Set(
      fieldInsertionValues
        .filter((insertionValues) => {
          const previousField = groupFields.find(
            (groupField) => groupField.id === insertionValues.fieldId,
          );

          return (
            insertionValues.fieldId === lockedField.id ||
            insertionValues.customText !== previousField?.customText
          );
        })
        .map((insertionValues) => insertionValues.fieldId),
    );

    const isUninserting = fieldInsertionValues.every(
      (insertionValues) => !insertionValues.inserted,
    );

    if (isUninserting) {
      const updatedFields = await Promise.all(
        fieldInsertionValues.map(async (insertionValues) => {
          const [updatedField] = await tx
            .update(fields)
            .set({
              customText: "",
              inserted: false,
            })
            .where(eq(fields.id, insertionValues.fieldId))
            .returning();

          if (!updatedField) {
            throw new AppError(AppErrorCode.NOT_FOUND);
          }

          return updatedField;
        }),
      );

      await tx.delete(signatures).where(eq(signatures.fieldId, lockedField.id));

      const uninsertedFields = updatedFields.filter((updatedField) =>
        fieldIdsToLog.has(updatedField.id),
      );

      if (!assistant && uninsertedFields.length > 0) {
        await tx.insert(documentAuditLogs).values(
          uninsertedFields.map((uninsertedField) =>
            createDocumentAuditLogData({
              type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_UNINSERTED,
              envelopeId: envelope.id,
              user: {
                name: lockedRecipient.name,
                email: lockedRecipient.email,
              },
              requestMetadata,
              data: {
                field: uninsertedField.type,
                fieldId: uninsertedField.id,
              },
            }),
          ),
        );
      }

      return {
        // Clients merge the response into their local fields, so the deleted signature
        // must be returned as null rather than omitted.
        signedFields: updatedFields.map((updatedField) => ({ ...updatedField, signature: null })),
      };
    }

    const updatedFields = await Promise.all(
      fieldInsertionValues.map(async (insertionValues) => {
        const [updatedField] = await tx
          .update(fields)
          .set({
            customText: insertionValues.customText,
            inserted: insertionValues.inserted,
          })
          .where(eq(fields.id, insertionValues.fieldId))
          .returning();

        if (!updatedField) {
          throw new AppError(AppErrorCode.NOT_FOUND);
        }

        const signature = await tx.query.signatures.findFirst({
          where: eq(signatures.fieldId, updatedField.id),
        });

        return { ...updatedField, signature: signature ?? null };
      }),
    );

    const updatedField = updatedFields.find((currentField) => currentField.id === lockedField.id);

    if (!updatedField) {
      throw new Error("Not possible");
    }

    // Update the signature and mutate the response to contain
    // the new signature for the updated field.
    if (lockedField.type === FieldType.SIGNATURE) {
      const [signature] = await tx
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
        .returning();

      // Dirty but I don't want to deal with type information
      Object.assign(updatedField, {
        signature,
      });
    }

    const isOptionGroup =
      Boolean(lockedField.groupId) &&
      (lockedField.type === FieldType.RADIO || lockedField.type === FieldType.CHECKBOX);

    // A field of a radio or checkbox group can lose its value while its group stays answered,
    // such as a radio whose selection moved to another field of the group. It is logged as
    // unsigned. Any other field signed with an empty value is still inserted, so it is logged
    // as an insertion.
    const clearedFields = isOptionGroup
      ? updatedFields.filter((updatedField) => {
          const previousField = groupFields.find((groupField) => groupField.id === updatedField.id);

          return Boolean(previousField?.customText) && !updatedField.customText;
        })
      : [];

    const insertedFields = updatedFields.filter(
      (updatedField) => fieldIdsToLog.has(updatedField.id) && !clearedFields.includes(updatedField),
    );

    if (insertedFields.length > 0) {
      await tx.insert(documentAuditLogs).values(
        insertedFields.map((insertedField) =>
          createDocumentAuditLogData({
            type:
              assistant && lockedField.recipientId !== assistant.id
                ? DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_PREFILLED
                : DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED,
            envelopeId: envelope.id,
            user: {
              email: assistant?.email ?? lockedRecipient.email,
              name: assistant?.name ?? lockedRecipient.name,
            },
            requestMetadata,
            data: {
              recipientEmail: lockedRecipient.email,
              recipientId: lockedRecipient.id,
              recipientName: lockedRecipient.name,
              recipientRole: lockedRecipient.role,
              fieldId: insertedField.id,
              field: match(insertedField.type)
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
                  (type) => ({
                    type,
                    data: insertedField.customText,
                  }),
                )
                .with(
                  FieldType.NUMBER,
                  FieldType.RADIO,
                  FieldType.CHECKBOX,
                  FieldType.DROPDOWN,
                  (type) => ({
                    type,
                    data: insertedField.customText,
                  }),
                )
                .exhaustive(),
              fieldSecurity: derivedRecipientActionAuth
                ? {
                    type: derivedRecipientActionAuth,
                  }
                : undefined,
            },
          }),
        ),
      );
    }

    // Clearing a field is not logged for assistants. Not sure why, just basing this off
    // how it was previously done.
    if (!assistant && clearedFields.length > 0) {
      await tx.insert(documentAuditLogs).values(
        clearedFields.map((clearedField) =>
          createDocumentAuditLogData({
            type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_UNINSERTED,
            envelopeId: envelope.id,
            user: {
              name: lockedRecipient.name,
              email: lockedRecipient.email,
            },
            requestMetadata,
            data: {
              field: clearedField.type,
              fieldId: clearedField.id,
            },
          }),
        ),
      );
    }

    return {
      signedFields: updatedFields,
    };
  });
};

type AssertFieldAcceptsValueOptions = {
  recipient: Pick<Recipient, "id" | "role">;
  field: Pick<Field, "id" | "type" | "recipientId" | "fieldMeta">;
  fieldValue: TSignEnvelopeFieldValue;
};

const assertFieldAcceptsValue = ({
  recipient,
  field,
  fieldValue,
}: AssertFieldAcceptsValueOptions) => {
  if (
    field.type === FieldType.SIGNATURE &&
    recipient.id !== field.recipientId &&
    recipient.role === RecipientRole.ASSISTANT
  ) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Assistant recipients cannot sign signature fields`,
    });
  }

  if (fieldValue.type !== field.type) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Selected values do not match the field values",
    });
  }

  if (field.fieldMeta?.readOnly) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Field ${field.id} is read only`,
    });
  }
};

type ExtractSignedFieldInsertionValuesOptions = {
  field: Field;
  /** Every field in the field's group, or only the field itself if it is not grouped. */
  groupFields: Array<Field>;
  fieldValue: TSignEnvelopeFieldValue;
  documentMeta: ExtractFieldInsertionValuesOptions["documentMeta"];
};

const extractSignedFieldInsertionValues = ({
  field,
  groupFields,
  fieldValue,
  documentMeta,
}: ExtractSignedFieldInsertionValuesOptions): Array<FieldInsertionValues> =>
  match({ type: field.type, isGrouped: Boolean(field.groupId) })
    .with({ type: FieldType.RADIO, isGrouped: true }, () => {
      if (fieldValue.type !== FieldType.RADIO) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message: "Selected values do not match the field values",
        });
      }

      return extractGroupedRadioInsertionValues({
        fields: groupFields,
        selectedFieldId: field.id,
        selectedIndex: fieldValue.value,
      });
    })
    .with({ type: FieldType.CHECKBOX, isGrouped: true }, () => {
      if (fieldValue.type !== FieldType.CHECKBOX) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message: "Selected values do not match the field values",
        });
      }

      return extractGroupedCheckboxInsertionValues({
        fields: groupFields,
        selectedFieldId: field.id,
        selectedIndices: fieldValue.value,
      });
    })
    .otherwise(() => {
      const insertionValues = extractFieldInsertionValues({ fieldValue, field, documentMeta });

      // Shared value groups apply the same value to every field.
      const fieldsToUpdate =
        field.groupId && isFieldGroupValueShared(field.type) ? groupFields : [field];

      return fieldsToUpdate.map((fieldToUpdate) => ({
        fieldId: fieldToUpdate.id,
        ...insertionValues,
      }));
    });
