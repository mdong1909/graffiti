import { db } from "@graffiti/db";
import { documentAuditLogs, envelopeItems, fields } from "@graffiti/db/schema";
import type { Envelope, EnvelopeItem, Recipient } from "@graffiti/db/types";
import {
  convertPlaceholdersToFieldInputs,
  extractPdfPlaceholders,
} from "@graffiti/lib/server-only/pdf/auto-place-fields";
import { findRecipientByPlaceholder } from "@graffiti/lib/server-only/pdf/helpers";
import { insertFormValuesInPdf } from "@graffiti/lib/server-only/pdf/insert-form-values-in-pdf";
import { normalizePdf } from "@graffiti/lib/server-only/pdf/normalize-pdf";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/lib/types/document-audit-logs";
import type { ApiRequestMetadata } from "@graffiti/lib/universal/extract-request-metadata";
import { prefixedId } from "@graffiti/lib/universal/id";
import { putPdfFileServerSide } from "@graffiti/lib/universal/upload/put-file.server";
import { createDocumentAuditLogData } from "@graffiti/lib/utils/document-audit-logs";
import { inArray } from "drizzle-orm";

type UnsafeCreateEnvelopeItemsOptions = {
  files: Array<{
    clientId?: string;
    file: File;
    orderOverride?: number;
  }>;
  envelope: Envelope & {
    envelopeItems: Array<EnvelopeItem>;
    recipients: Array<Recipient>;
  };
  user: {
    id: number;
    name: string | null;
    email: string;
  };
  apiRequestMetadata: ApiRequestMetadata;
};

/**
 * Create envelope items.
 *
 * It is assumed all prior validation has been completed.
 */
export const UNSAFE_createEnvelopeItems = async ({
  files,
  envelope,
  user,
  apiRequestMetadata,
}: UnsafeCreateEnvelopeItemsOptions) => {
  const currentHighestOrderValue = envelope.envelopeItems.at(-1)?.order ?? 1;

  // For each file: normalize, extract & clean placeholders, then upload.
  const envelopeItemsToCreate = await Promise.all(
    files.map(async ({ file, orderOverride, clientId }, index) => {
      let buffer: Buffer = Buffer.from(await file.arrayBuffer());

      if (envelope.formValues) {
        buffer = await insertFormValuesInPdf({ pdf: buffer, formValues: envelope.formValues });
      }

      const { pdf: normalized } = await normalizePdf(buffer, {
        flattenForm: envelope.type !== "TEMPLATE",
      });

      const { cleanedPdf, placeholders } = await extractPdfPlaceholders(normalized);

      const { documentData } = await putPdfFileServerSide({
        name: file.name,
        type: "application/pdf",
        arrayBuffer: async () => cleanedPdf,
      });

      return {
        id: prefixedId("envelope_item"),
        title: file.name,
        clientId,
        documentDataId: documentData.id,
        placeholders,
        order: orderOverride ?? currentHighestOrderValue + index + 1,
      };
    }),
  );

  return await db.transaction(async (tx) => {
    await tx.insert(envelopeItems).values(
      envelopeItemsToCreate.map((item) => ({
        id: item.id,
        envelopeId: envelope.id,
        title: item.title,
        documentDataId: item.documentDataId,
        order: item.order,
      })),
    );

    const createdItems = await tx.query.envelopeItems.findMany({
      where: inArray(
        envelopeItems.id,
        envelopeItemsToCreate.map((item) => item.id),
      ),
      with: {
        documentData: true,
      },
    });

    await tx.insert(documentAuditLogs).values(
      createdItems.map((item) =>
        createDocumentAuditLogData({
          type: DOCUMENT_AUDIT_LOG_TYPE.ENVELOPE_ITEM_CREATED,
          envelopeId: envelope.id,
          data: {
            envelopeItemId: item.id,
            envelopeItemTitle: item.title,
          },
          user: {
            name: user.name,
            email: user.email,
          },
          requestMetadata: apiRequestMetadata.requestMetadata,
        }),
      ),
    );

    // Create fields from placeholders if the envelope already has recipients.
    if (envelope.recipients.length > 0) {
      const orderedRecipients = [...envelope.recipients].sort((a, b) => {
        const aOrder = a.signingOrder ?? Number.MAX_SAFE_INTEGER;
        const bOrder = b.signingOrder ?? Number.MAX_SAFE_INTEGER;

        if (aOrder !== bOrder) {
          return aOrder - bOrder;
        }

        return a.id - b.id;
      });

      for (const uploadedItem of envelopeItemsToCreate) {
        if (!uploadedItem.placeholders || uploadedItem.placeholders.length === 0) {
          continue;
        }

        const createdItem = createdItems.find(
          (ci) => ci.documentDataId === uploadedItem.documentDataId,
        );

        if (!createdItem) {
          continue;
        }

        const fieldsToCreate = convertPlaceholdersToFieldInputs(
          uploadedItem.placeholders,
          (recipientPlaceholder, placeholder) =>
            findRecipientByPlaceholder(
              recipientPlaceholder,
              placeholder,
              orderedRecipients,
              orderedRecipients,
            ),
          createdItem.id,
        );

        if (fieldsToCreate.length > 0) {
          await tx.insert(fields).values(
            fieldsToCreate.map((field) => ({
              envelopeId: envelope.id,
              envelopeItemId: createdItem.id,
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
        }
      }
    }

    return createdItems.map((item) => {
      const clientId = envelopeItemsToCreate.find((file) => file.id === item.id)?.clientId;

      return {
        ...item,
        clientId,
      };
    });
  });
};
