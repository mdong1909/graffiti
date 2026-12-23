import { toBuffer } from "@graffiti/server/buffer.ts";
import { insertFormValuesInPdf } from "@graffiti/server/pdf/insert-form-values-in-pdf.ts";
import { normalizePdf } from "@graffiti/server/pdf/normalize-pdf.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { prefixedId } from "@graffiti/shared/id.ts";
import type { Envelope, EnvelopeItem } from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentAuditLogs, envelopeItems } from "../../../../db/schema/index";
import { putPdfFileServerSide } from "../../../server/upload/put-file";
import { lockDraftEnvelope } from "./lock-draft-envelope.server";

type UnsafeCreateEnvelopeItemsOptions = {
  files: Array<{
    clientId?: string;
    file: File;
    orderOverride?: number;
  }>;
  envelope: Envelope & {
    envelopeItems: Array<EnvelopeItem>;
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

  // For each file: normalize, then upload.
  const envelopeItemsToCreate = await Promise.all(
    files.map(async ({ file, orderOverride, clientId }, index) => {
      let buffer: Buffer = toBuffer(await file.arrayBuffer());

      if (envelope.formValues) {
        buffer = await insertFormValuesInPdf({ pdf: buffer, formValues: envelope.formValues });
      }

      const { pdf: normalized } = await normalizePdf(buffer, {
        flattenForm: envelope.type !== "TEMPLATE",
      });

      const { documentData } = await putPdfFileServerSide({
        name: file.name,
        type: "application/pdf",
        arrayBuffer: async () => normalized,
      });

      return {
        id: prefixedId("envelope_item"),
        title: file.name,
        clientId,
        documentDataId: documentData.id,
        order: orderOverride ?? currentHighestOrderValue + index + 1,
      };
    }),
  );

  return await db.transaction(async (tx) => {
    await lockDraftEnvelope(tx, envelope.id);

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

    return createdItems.map((item) => {
      const clientId = envelopeItemsToCreate.find((file) => file.id === item.id)?.clientId;

      return {
        ...item,
        clientId,
      };
    });
  });
};
