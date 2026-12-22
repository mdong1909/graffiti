import { assertFieldMetaValid } from "@graffiti/server/field/validate-field-meta.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { isGeneratedDatabaseId } from "@graffiti/shared/id.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { FieldType } from "@graffiti/shared/records/enums.ts";
import type { Field } from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { FIELD_META_DEFAULT_VALUES, ZFieldMetaSchema } from "@graffiti/shared/types/field-meta.ts";
import type { TFieldMetaSchema as FieldMeta } from "@graffiti/shared/types/field-meta.ts";
import {
  createDocumentAuditLogData,
  diffFieldChanges,
} from "@graffiti/shared/utils/document-audit-logs.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import {
  assertFieldGroupAllowedForType,
  assertFieldGroupsValid,
} from "@graffiti/shared/utils/field-groups.ts";
import { assertFieldIdsUnique } from "@graffiti/shared/utils/fields.ts";
import { canRecipientFieldsBeModified } from "@graffiti/shared/utils/recipients.ts";
import { and, eq, inArray } from "drizzle-orm";
import { isDeepEqual } from "remeda";

import { db } from "../../../../db/client";
import { documentAuditLogs, fields as fieldsTable } from "../../../../db/schema/index";
import { getEnvelopeWhere } from "../documents/get-envelope-by-id.server";
import { lockEnvelope } from "../documents/lock-envelope.server";

export interface SetFieldsForDocumentOptions {
  userId: number;
  teamId: number;
  id: EnvelopeIdOptions;
  fields: Array<FieldData>;
  requestMetadata: ApiRequestMetadata;
}

export const setFieldsForDocument = async ({
  userId,
  teamId,
  id,
  fields,
  requestMetadata,
}: SetFieldsForDocumentOptions) => {
  assertFieldIdsUnique(fields);

  const { envelopeWhere } = await getEnvelopeWhere({
    id,
    type: EnvelopeType.DOCUMENT,
    userId,
    teamId,
    permission: "esignature.send",
  });

  const unlockedEnvelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    columns: {
      id: true,
    },
  });

  if (!unlockedEnvelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Document not found",
    });
  }

  const { existingFields, removedFields, persistedFields } = await db.transaction(async (tx) => {
    await lockEnvelope(tx, unlockedEnvelope.id);

    const envelope = await tx.query.envelopes.findFirst({
      where: envelopeWhere,
      with: {
        recipients: true,
        envelopeItems: {
          columns: {
            id: true,
          },
        },
        fields: {
          with: {
            recipient: true,
          },
        },
      },
    });

    if (!envelope) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Document not found",
      });
    }

    if (envelope.completedAt) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "Document already complete",
      });
    }

    const existingFields = envelope.fields;

    const removedFields = existingFields.filter(
      (existingField) => !fields.some((field) => field.id === existingField.id),
    );

    for (const removedField of removedFields) {
      if (!canRecipientFieldsBeModified(removedField.recipient, existingFields)) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message: "Recipient has already interacted with the document.",
        });
      }
    }

    const linkedFields = fields.map((field) => {
      const existing = existingFields.find((existingField) => existingField.id === field.id);

      const recipient = envelope.recipients.find((recipient) => recipient.id === field.recipientId);

      // Check whether the field is being attached to an allowed envelope item.
      const foundEnvelopeItem = envelope.envelopeItems.find(
        (envelopeItem) => envelopeItem.id === field.envelopeItemId,
      );

      if (!foundEnvelopeItem) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message: `Envelope item ${field.envelopeItemId} not found`,
        });
      }

      // Each field MUST have a recipient associated with it.
      if (!recipient) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message: `Recipient not found for field ${field.id}`,
        });
      }

      // The update keeps the stored recipient, so a payload naming another recipient must not
      // bypass the stored recipient's check.
      if (
        existing &&
        hasFieldBeenChanged(existing, field) &&
        (!canRecipientFieldsBeModified(existing.recipient, existingFields) ||
          !canRecipientFieldsBeModified(recipient, existingFields))
      ) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message:
            "Cannot modify a field where the recipient has already interacted with the document",
        });
      }

      // Prevent creating new fields when recipient has interacted with the document.
      if (!existing && !canRecipientFieldsBeModified(recipient, existingFields)) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message:
            "Cannot modify a field where the recipient has already interacted with the document",
        });
      }

      // An omitted value keeps the stored one, an explicit null clears it.
      const groupId = field.groupId === undefined ? (existing?.groupId ?? null) : field.groupId;
      const externalId =
        field.externalId === undefined ? (existing?.externalId ?? null) : field.externalId;

      assertFieldGroupAllowedForType(field.type, groupId);

      // The type of a grouped field can never be changed since it would desync the group.
      if (existing && existing.type !== field.type && (existing.groupId || groupId)) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message: `Cannot change the type of field ${existing.id} because it belongs to a group`,
        });
      }

      // An update never moves a field to another recipient or envelope item, so the stored
      // ones stay. Groups are validated with the values from this payload, which would then
      // pass for a group which does not match what is stored.
      const isMovingExistingField =
        existing !== undefined &&
        (existing.recipientId !== field.recipientId ||
          existing.envelopeItemId !== field.envelopeItemId);

      if (isMovingExistingField && (existing.groupId || groupId)) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message: `Cannot change the recipient or envelope item of field ${existing.id} because it belongs to a group`,
        });
      }

      const parsedFieldMeta = field.fieldMeta
        ? ZFieldMetaSchema.parse(field.fieldMeta)
        : FIELD_META_DEFAULT_VALUES[field.type];

      if (field.fieldMeta) {
        assertFieldMetaValid({
          type: field.type,
          fieldMeta: field.fieldMeta,
          groupId,
        });
      }

      return {
        ...field,
        groupId,
        externalId,
        _parsedFieldMeta: parsedFieldMeta,
        _persisted: existing,
        _recipient: recipient,
      };
    });

    await assertNewFieldIdsFree(
      tx,
      linkedFields.flatMap((field) => (!field._persisted && field.id ? [field.id] : [])),
    );

    // Since this is a full replace, the payload represents the final state of every field.
    assertFieldGroupsValid(
      linkedFields.map((field) => ({
        id: field.id,
        type: field.type,
        recipientId: field.recipientId,
        groupId: field.groupId,
        fieldMeta: field._parsedFieldMeta,
      })),
    );

    const persistedFields = await Promise.all(
      linkedFields.map(async (field) => {
        const fieldSignerEmail = field._recipient.email.toLowerCase();

        const parsedFieldMeta = field._parsedFieldMeta;

        const fieldValues = {
          page: field.pageNumber,
          positionX: String(field.pageX),
          positionY: String(field.pageY),
          width: String(field.pageWidth),
          height: String(field.pageHeight),
          fieldMeta: parsedFieldMeta,
          groupId: field.groupId,
          externalId: field.externalId,
        };

        // An existing field is only updated while it stays on the same envelope item, otherwise
        // a new field is created, as the old upsert filter did.
        const persistedField =
          field._persisted?.envelopeItemId === field.envelopeItemId ? field._persisted : undefined;

        const [upsertedField] = persistedField
          ? await tx
              .update(fieldsTable)
              .set(fieldValues)
              .where(
                and(
                  eq(fieldsTable.id, persistedField.id),
                  eq(fieldsTable.envelopeId, envelope.id),
                  eq(fieldsTable.envelopeItemId, field.envelopeItemId),
                ),
              )
              .returning()
          : await tx
              .insert(fieldsTable)
              .values({
                // The editor makes a new field's id when the field is placed and sends it from then on.
                id: field._persisted ? undefined : (field.id ?? undefined),
                ...fieldValues,
                type: field.type,
                customText: "",
                inserted: false,
                envelopeId: envelope.id,
                envelopeItemId: field.envelopeItemId,
                recipientId: field._recipient.id,
              })
              .returning();

        if (!upsertedField) {
          throw new AppError(AppErrorCode.NOT_FOUND, {
            message: `Field ${field.id} not found`,
          });
        }

        const baseAuditLog = {
          fieldId: upsertedField.id,
          fieldRecipientEmail: fieldSignerEmail,
          fieldRecipientId: upsertedField.recipientId,
          fieldType: upsertedField.type,
        };

        const changes = field._persisted ? diffFieldChanges(field._persisted, upsertedField) : [];

        // Handle field updated audit log.
        if (field._persisted && changes.length > 0) {
          await tx.insert(documentAuditLogs).values(
            createDocumentAuditLogData({
              type: DOCUMENT_AUDIT_LOG_TYPE.FIELD_UPDATED,
              envelopeId: envelope.id,
              metadata: requestMetadata,
              data: {
                changes,
                ...baseAuditLog,
              },
            }),
          );
        }

        // Handle field created audit log.
        if (!field._persisted) {
          await tx.insert(documentAuditLogs).values(
            createDocumentAuditLogData({
              type: DOCUMENT_AUDIT_LOG_TYPE.FIELD_CREATED,
              envelopeId: envelope.id,
              metadata: requestMetadata,
              data: {
                ...baseAuditLog,
              },
            }),
          );
        }

        return upsertedField;
      }),
    );

    if (removedFields.length > 0) {
      await tx.delete(fieldsTable).where(
        inArray(
          fieldsTable.id,
          removedFields.map((field) => field.id),
        ),
      );

      await tx.insert(documentAuditLogs).values(
        removedFields.map((field) =>
          createDocumentAuditLogData({
            type: DOCUMENT_AUDIT_LOG_TYPE.FIELD_DELETED,
            envelopeId: envelope.id,
            metadata: requestMetadata,
            data: {
              fieldId: field.id,
              fieldRecipientEmail: field.recipient.email,
              fieldRecipientId: field.recipientId,
              fieldType: field.type,
            },
          }),
        ),
      );
    }

    return {
      existingFields,
      removedFields,
      persistedFields,
    };
  });

  // Filter out fields that have been removed or have been updated.
  const unchangedFields = existingFields.filter((field) => {
    const isRemoved = removedFields.find((removedField) => removedField.id === field.id);
    const isUpdated = persistedFields.find((persistedField) => persistedField.id === field.id);

    return !isRemoved && !isUpdated;
  });

  return {
    fields: [...unchangedFields, ...persistedFields],
  };
};

/**
 * A new field's id must be one the editor made, and not one another field already has: the id is the primary key,
 * so a taken one would fail the insert, or name a field of another envelope.
 */
const assertNewFieldIdsFree = async (tx: Pick<typeof db, "query">, newFieldIds: Array<string>) => {
  if (newFieldIds.length === 0) {
    return;
  }

  if (newFieldIds.some((id) => !isGeneratedDatabaseId("field", id))) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: "A new field id must be a generated field id",
    });
  }

  const takenField = await tx.query.fields.findFirst({
    where: inArray(fieldsTable.id, newFieldIds),
    columns: {
      id: true,
    },
  });

  if (takenField) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: `Field id ${takenField.id} is already in use`,
    });
  }
};

/**
 * If you change this you MUST update the `hasFieldBeenChanged` function.
 */
type FieldData = {
  id?: string | null;
  envelopeItemId: string;
  type: FieldType;
  recipientId: number;
  pageNumber: number;
  pageX: number;
  pageY: number;
  pageWidth: number;
  pageHeight: number;
  fieldMeta?: FieldMeta;
  /**
   * Omitted keeps the existing value, null clears it.
   */
  groupId?: string | null;
  /**
   * Omitted keeps the existing value, null clears it.
   */
  externalId?: string | null;
};

const hasFieldBeenChanged = (field: Field, newFieldData: FieldData) => {
  const currentFieldMeta = field.fieldMeta || null;
  const newFieldMeta = newFieldData.fieldMeta || null;

  const hasGroupIdChanged =
    newFieldData.groupId !== undefined && field.groupId !== newFieldData.groupId;
  const hasExternalIdChanged =
    newFieldData.externalId !== undefined && field.externalId !== newFieldData.externalId;

  return (
    field.envelopeItemId !== newFieldData.envelopeItemId ||
    field.type !== newFieldData.type ||
    field.page !== newFieldData.pageNumber ||
    Number(field.positionX) !== newFieldData.pageX ||
    Number(field.positionY) !== newFieldData.pageY ||
    Number(field.width) !== newFieldData.pageWidth ||
    Number(field.height) !== newFieldData.pageHeight ||
    hasGroupIdChanged ||
    hasExternalIdChanged ||
    !isDeepEqual(currentFieldMeta, newFieldMeta)
  );
};
