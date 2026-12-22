import { toBuffer } from "@graffiti/server/buffer.ts";
import {
  convertPlaceholdersToFieldInputs,
  extractPdfPlaceholders,
} from "@graffiti/server/pdf/auto-place-fields.ts";
import { findRecipientByPlaceholder } from "@graffiti/server/pdf/helpers.ts";
import { insertFormValuesInPdf } from "@graffiti/server/pdf/insert-form-values-in-pdf.ts";
import { normalizePdf } from "@graffiti/server/pdf/normalize-pdf.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { Envelope, EnvelopeContent, Field, Recipient } from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, eq, gt, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import {
  documentAuditLogs,
  documentDatas,
  envelopeContents,
  envelopeItems,
  fields,
} from "../../../../db/schema/index";
import { putPdfFileServerSide } from "../../../server/upload/put-file";
import { assertContentCanBeChanged } from "../editor/assert-content-can-be-changed.server";
import { reconcileEnvelopeFieldGroups } from "../editor/reconcile-envelope-field-groups.server";
import { assertEnvelopeMutable } from "./assert-envelope-mutable.server";

type UnsafeReplaceEnvelopeItemPdfOptions = {
  envelope: Pick<Envelope, "id" | "type" | "status" | "formValues">;

  /**
   * Recipients used to resolve placeholder field assignments.
   * When provided and placeholders are found in the replacement PDF,
   * fields will be auto-created for matching recipients.
   */
  recipients: Array<Recipient>;

  /**
   * The ID of the envelope item which we will be replacing the PDF for.
   */
  envelopeItemId: string;

  /**
   * The ID of the old document data we will be deleting.
   */
  oldDocumentDataId: string;

  /**
   * The data we will be replacing.
   */
  data: {
    title?: string;
    order?: number;
    file: File;
  };

  user: {
    id: number;
    name: string | null;
    email: string;
  };
  apiRequestMetadata: ApiRequestMetadata;
};

type UnsafeReplaceEnvelopeItemPdfResult = {
  updatedItem: {
    id: string;
    title: string;
    envelopeId: string;
    order: number;
    documentDataId: string;
  };

  /**
   * The full list of fields for the envelope after the replacement.
   *
   * Only returned when fields were created or deleted during the replacement,
   * otherwise `undefined`.
   */
  fields: Array<Field> | undefined;

  contents: Array<EnvelopeContent> | undefined;
};

export const UNSAFE_replaceEnvelopeItemPdf = async ({
  envelope,
  recipients,
  envelopeItemId,
  oldDocumentDataId,
  data,
  user,
  apiRequestMetadata,
}: UnsafeReplaceEnvelopeItemPdfOptions): Promise<UnsafeReplaceEnvelopeItemPdfResult> => {
  let buffer: Buffer = toBuffer(await data.file.arrayBuffer());

  if (envelope.formValues) {
    buffer = await insertFormValuesInPdf({ pdf: buffer, formValues: envelope.formValues });
  }

  const { pdf: normalized } = await normalizePdf(buffer, {
    flattenForm: envelope.type !== "TEMPLATE",
  });

  const { cleanedPdf, placeholders } = await extractPdfPlaceholders(normalized);

  // Upload the new PDF and get a new DocumentData record.
  const { documentData: newDocumentData, filePageCount } = await putPdfFileServerSide({
    name: data.file.name,
    type: "application/pdf",
    arrayBuffer: async () => cleanedPdf,
  });

  let didFieldsChange = false;
  let didContentsChange = false;

  const updatedEnvelopeItem = await db.transaction(async (tx) => {
    await assertContentCanBeChanged(envelope, tx);

    await assertEnvelopeMutable(envelope, tx);

    const [updatedItem] = await tx
      .update(envelopeItems)
      .set({
        documentDataId: newDocumentData.id,
        title: data.title,
        order: data.order,
      })
      .where(and(eq(envelopeItems.id, envelopeItemId), eq(envelopeItems.envelopeId, envelope.id)))
      .returning();

    if (!updatedItem) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Envelope item not found",
      });
    }

    // Todo: Audit log if we're updating the title or order.

    // Delete fields that reference pages beyond the new PDF's page count.
    const deletedFields = await tx
      .delete(fields)
      .where(
        and(
          eq(fields.envelopeId, envelope.id),
          eq(fields.envelopeItemId, envelopeItemId),
          gt(fields.page, filePageCount),
        ),
      )
      .returning({ id: fields.id });

    if (deletedFields.length > 0) {
      didFieldsChange = true;

      // Losing those fields can leave the rest of a group with a rule it can no longer satisfy.
      await reconcileEnvelopeFieldGroups({ envelopeId: envelope.id, tx });
    }

    const itemContents = await tx.query.envelopeContents.findMany({
      where: and(
        eq(envelopeContents.envelopeId, envelope.id),
        eq(envelopeContents.envelopeItemId, envelopeItemId),
      ),
      columns: {
        id: true,
        contentMeta: true,
      },
    });

    const outOfBoundsContents = itemContents.filter(
      (content) => content.contentMeta.page > filePageCount,
    );

    if (outOfBoundsContents.length > 0) {
      await tx.delete(envelopeContents).where(
        inArray(
          envelopeContents.id,
          outOfBoundsContents.map((content) => content.id),
        ),
      );

      if (envelope.type === EnvelopeType.DOCUMENT) {
        await tx.insert(documentAuditLogs).values(
          outOfBoundsContents.map((content) =>
            createDocumentAuditLogData({
              type: DOCUMENT_AUDIT_LOG_TYPE.CONTENT_DELETED,
              envelopeId: envelope.id,
              metadata: apiRequestMetadata,
              data: {
                contentId: content.id,
                contentType: content.contentMeta.type,
                envelopeItemId,
              },
            }),
          ),
        );
      }

      didContentsChange = true;
    }

    if (recipients.length > 0 && placeholders.length > 0) {
      const orderedRecipients = [...recipients].sort((a, b) => {
        const aOrder = a.signingOrder ?? Number.MAX_SAFE_INTEGER;
        const bOrder = b.signingOrder ?? Number.MAX_SAFE_INTEGER;

        if (aOrder !== bOrder) {
          return aOrder - bOrder;
        }

        return a.id - b.id;
      });

      const fieldsToCreate = convertPlaceholdersToFieldInputs(
        placeholders,
        (recipientPlaceholder, placeholder) =>
          findRecipientByPlaceholder(
            recipientPlaceholder,
            placeholder,
            orderedRecipients,
            orderedRecipients,
          ),
        updatedItem.id,
      );

      if (fieldsToCreate.length > 0) {
        await tx.insert(fields).values(
          fieldsToCreate.map((field) => ({
            envelopeId: envelope.id,
            envelopeItemId: updatedItem.id,
            recipientId: field.recipientId,
            type: field.type,
            page: field.page,
            positionX: String(field.positionX),
            positionY: String(field.positionY),
            width: String(field.width),
            height: String(field.height),
            customText: "",
            inserted: false,
            fieldMeta: field.fieldMeta || undefined,
          })),
        );

        didFieldsChange = true;
      }
    }

    await tx.insert(documentAuditLogs).values(
      createDocumentAuditLogData({
        type: DOCUMENT_AUDIT_LOG_TYPE.ENVELOPE_ITEM_PDF_REPLACED,
        envelopeId: envelope.id,
        data: {
          envelopeItemId: updatedItem.id,
          envelopeItemTitle: updatedItem.title,
        },
        user: {
          name: user.name,
          email: user.email,
        },
        requestMetadata: apiRequestMetadata.requestMetadata,
      }),
    );

    return updatedItem;
  });

  // Delete the old DocumentData (now orphaned).
  await db.delete(documentDatas).where(eq(documentDatas.id, oldDocumentDataId));

  let updatedFields: Array<Field> | undefined;

  if (didFieldsChange) {
    try {
      updatedFields = await db.query.fields.findMany({
        where: eq(fields.envelopeId, envelope.id),
      });
    } catch (error) {
      // Do nothing.
      logger.error(error);
    }
  }

  let contents: Array<EnvelopeContent> | undefined;

  if (didContentsChange) {
    try {
      contents = await db.query.envelopeContents.findMany({
        where: eq(envelopeContents.envelopeId, envelope.id),
      });
    } catch (error) {
      logger.error(error);
    }
  }

  return {
    updatedItem: updatedEnvelopeItem,
    fields: updatedFields,
    contents,
  };
};
