import { assertFieldMetaValid } from "@graffiti/server/field/validate-field-meta.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { isGeneratedDatabaseId } from "@graffiti/shared/id.ts";
import type { FieldType } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { FIELD_META_DEFAULT_VALUES, ZFieldMetaSchema } from "@graffiti/shared/types/field-meta.ts";
import type { TFieldMetaSchema as FieldMeta } from "@graffiti/shared/types/field-meta.ts";
import {
  createDocumentAuditLogData,
  diffFieldChanges,
} from "@graffiti/shared/utils/document-audit-logs.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { assertFieldIdsUnique } from "@graffiti/shared/utils/fields.ts";
import { canRecipientHaveFields } from "@graffiti/shared/utils/recipients.ts";
import { and, eq, inArray } from "drizzle-orm";
import { isDeepEqual } from "remeda";

import { db } from "../../../../db/client";
import { documentAuditLogs, fields as fieldsTable } from "../../../../db/schema/index";
import { getEnvelopeWhere } from "../documents/get-envelope-by-id.server";
import { lockDraftEnvelope } from "../documents/lock-draft-envelope.server";

export interface SetFieldsForDocumentOptions {
  userId: number;
  estateId: number;
  id: EnvelopeIdOptions;
  fields: Array<FieldData>;
  requestMetadata: ApiRequestMetadata;
}

export const setFieldsForDocument = async ({
  userId,
  estateId,
  id,
  fields,
  requestMetadata,
}: SetFieldsForDocumentOptions) => {
  assertFieldIdsUnique(fields);

  const { envelopeWhere } = await getEnvelopeWhere({
    id,
    userId,
    estateId,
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
    await lockDraftEnvelope(tx, unlockedEnvelope.id);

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

    const existingFields = envelope.fields;

    const removedFields = existingFields.filter(
      (existingField) => !fields.some((field) => field.id === existingField.id),
    );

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

      if (!canRecipientHaveFields(recipient)) {
        throw new AppError(AppErrorCode.INVALID_REQUEST, {
          message: `Recipient ${recipient.id} cannot have fields`,
        });
      }

      const parsedFieldMeta = field.fieldMeta
        ? ZFieldMetaSchema.parse(field.fieldMeta)
        : FIELD_META_DEFAULT_VALUES[field.type];

      if (field.fieldMeta) {
        assertFieldMetaValid({
          type: field.type,
          fieldMeta: field.fieldMeta,
        });
      }

      return {
        ...field,
        _parsedFieldMeta: parsedFieldMeta,
        _persisted: existing,
        _recipient: recipient,
      };
    });

    await assertNewFieldIdsFree(
      tx,
      linkedFields.flatMap((field) => (!field._persisted && field.id ? [field.id] : [])),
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
        };

        // An existing field is only updated while it stays on the same envelope item, otherwise
        // a new field is created, as the old upsert filter did.
        const persistedField =
          field._persisted?.envelopeItemId === field.envelopeItemId ? field._persisted : undefined;

        if (persistedField && isStoredAs(persistedField, fieldValues)) {
          const { recipient: _recipient, ...unchangedField } = persistedField;

          return unchangedField;
        }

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

type StoredValues = Pick<
  typeof fieldsTable.$inferSelect,
  "page" | "positionX" | "positionY" | "width" | "height" | "fieldMeta"
>;
type SentValues = Omit<StoredValues, "fieldMeta"> & {
  /** Undefined leaves the stored ones as they are. */
  fieldMeta: FieldMeta | undefined;
};

/** The editor sends every field with each save, so most are already stored as they were sent. */
const isStoredAs = (stored: StoredValues, sent: SentValues) =>
  diffFieldChanges(stored, sent).length === 0 &&
  (sent.fieldMeta === undefined || isDeepEqual<unknown>(stored.fieldMeta, sent.fieldMeta));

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
};
