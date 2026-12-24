import { toBuffer } from "@graffiti/server/buffer.ts";
import { insertFormValuesInPdf } from "@graffiti/server/pdf/insert-form-values-in-pdf.ts";
import { normalizePdf } from "@graffiti/server/pdf/normalize-pdf.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { Envelope, EnvelopeContent, Field } from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, eq, gt, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import type { Tx } from "../../../../db/client";
import {
  documentAuditLogs,
  envelopeContents,
  envelopeItems,
  fields,
} from "../../../../db/schema/index";
import { putPdfFileServerSide } from "../../../server/upload/put-file";
import { addUploadedVersion, deleteUnusedObjects, storeUpload } from "../../files/add-file.server";
import { reconcileEnvelopeFieldGroups } from "../editor/reconcile-envelope-field-groups.server";
import { lockDraftEnvelope } from "./lock-draft-envelope.server";
import { discardWorkingCopies } from "./working-copies.server";

type UnsafeReplaceEnvelopeItemPdfOptions = {
  envelope: Pick<Envelope, "id" | "type" | "status" | "formValues">;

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
   * Only returned when fields were deleted during the replacement,
   * otherwise `undefined`.
   */
  fields: Array<Field> | undefined;

  contents: Array<EnvelopeContent> | undefined;
};

export const UNSAFE_replaceEnvelopeItemPdf = async ({
  envelope,
  envelopeItemId,
  oldDocumentDataId,
  data,
  user,
  apiRequestMetadata,
}: UnsafeReplaceEnvelopeItemPdfOptions): Promise<UnsafeReplaceEnvelopeItemPdfResult> => {
  const uploaded = toBuffer(await data.file.arrayBuffer());
  let buffer: Buffer = uploaded;

  if (envelope.formValues) {
    buffer = await insertFormValuesInPdf({ pdf: buffer, formValues: envelope.formValues });
  }

  const { pdf: normalized } = await normalizePdf(buffer, {
    flattenForm: envelope.type !== "TEMPLATE",
  });

  // Upload the new PDF and get a new DocumentData record.
  const { documentData: newDocumentData, filePageCount } = await putPdfFileServerSide({
    name: data.file.name,
    type: "application/pdf",
    arrayBuffer: async () => normalized,
  });

  const upload = await storeUpload({
    name: data.file.name,
    bytes: uploaded,
  });

  let didFieldsChange = false;
  let didContentsChange = false;

  const replacePdf = async (tx: Tx) => {
    await lockDraftEnvelope(tx, envelope.id);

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

    await addUploadedVersion(tx, updatedItem.fileId, upload.storageKey);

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
  };

  const updatedEnvelopeItem = await db.transaction(replacePdf).catch(async (error: unknown) => {
    await deleteUnusedObjects([upload.storageKey]);
    await discardWorkingCopies([newDocumentData.id]);

    throw error;
  });

  await discardWorkingCopies([oldDocumentDataId]);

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
