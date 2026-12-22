import path from "node:path";

import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { addRejectionStampToPdf } from "@graffiti/server/pdf/add-rejection-stamp-to-pdf.ts";
import { getLastPageDimensions } from "@graffiti/server/pdf/get-page-size.ts";
import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { prefixedId } from "@graffiti/shared/id.ts";
import {
  DocumentStatus,
  EnvelopeType,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import type { EnvelopeContent, Field } from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type { TDocumentAuditLog } from "@graffiti/shared/types/document-audit-logs.ts";
import { isTspEnvelope } from "@graffiti/shared/types/signature-level.ts";
import { WEBHOOK_EVENT_TYPE } from "@graffiti/shared/types/webhook-event.ts";
import {
  mapEnvelopeToWebhookDocumentPayload,
  ZWebhookDocumentSchema,
} from "@graffiti/shared/types/webhook-payload.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { hasIncompleteFields } from "@graffiti/shared/utils/signing-items.ts";
import { signPdf } from "@graffiti/signing/index";
import { PDF } from "@libpdf/core";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { db } from "../../../../../db/client";
import {
  documentAuditLogs,
  envelopeItems as envelopeItemsTable,
  envelopes,
  recipients,
} from "../../../../../db/schema/index";
import { loadContentImages } from "../../../data-content/load-content-images";
import { createDocumentData } from "../../../document-data/create-document-data";
import { generateAuditLogPdf } from "../../../pdf/generate-audit-log-pdf";
import { generateCertificatePdf } from "../../../pdf/generate-certificate-pdf";
import { insertPageOverlays } from "../../../pdf/insert-page-overlay";
import { finalizeTspEnvelopeCompletion } from "../../../signing/csc/finalize-tsp-completion";
import { getTeamSettings } from "../../../team/get-team-settings";
import { putFileServerSide } from "../../../upload/put-file";
import { triggerWebhook } from "../../../webhooks/trigger/trigger-webhook";
import type { TSealDocumentJobDefinition } from "./seal-document";

type SealEnvelope = NonNullable<Awaited<ReturnType<typeof loadSealEnvelope>>>;

export const run = async ({
  payload,
  io,
}: {
  payload: TSealDocumentJobDefinition;
  io: JobRunIO;
}) => {
  const { envelopeId, sendEmail = true, isResealing = false, requestMetadata } = payload;

  // Every step reads what it needs again and returns only ids, flags and storage keys, because a step
  // result is persisted and a PDF is far too large for that.
  const prepared = await io.runTask("prepare-seal", async () => {
    const envelope = await loadSealEnvelope(envelopeId);

    if (envelope.envelopeItems.length === 0) {
      throw new Error("At least one envelope item required");
    }

    // Ensure all CC recipients are marked as signed
    await db
      .update(recipients)
      .set({
        signingStatus: SigningStatus.SIGNED,
      })
      .where(and(eq(recipients.envelopeId, envelope.id), eq(recipients.role, RecipientRole.CC)));

    const isComplete =
      envelope.recipients.some((recipient) => recipient.signingStatus === SigningStatus.REJECTED) ||
      envelope.recipients.every(
        (recipient) =>
          recipient.signingStatus === SigningStatus.SIGNED || recipient.role === RecipientRole.CC,
      );

    if (!isComplete) {
      throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
        message: "Document is not complete",
      });
    }

    const recipientsWithoutCCers = envelope.recipients.filter(
      (recipient) => recipient.role !== RecipientRole.CC,
    );

    // Determine if the document has been rejected by checking if any recipient has rejected it
    const rejectedRecipient = recipientsWithoutCCers.find(
      (recipient) => recipient.signingStatus === SigningStatus.REJECTED,
    );

    const isRejected = Boolean(rejectedRecipient);

    // Skip the field check if the document is rejected
    if (!isRejected && hasIncompleteFields(envelope.fields)) {
      throw new Error(`Document ${envelope.id} has unsigned or invalid required fields`);
    }

    if (!envelope.qrToken) {
      await db
        .update(envelopes)
        .set({
          qrToken: prefixedId("qr"),
        })
        .where(eq(envelopes.id, envelope.id));
    }

    const isTsp = isTspEnvelope(envelope);

    if (isTsp && isResealing) {
      throw new AppError(AppErrorCode.NOT_SETUP, {
        message:
          "Re-sealing TSP envelopes is not supported — recipient signatures cannot be regenerated externally.",
      });
    }

    if (isTsp && isRejected) {
      throw new AppError(AppErrorCode.NOT_SETUP, {
        message:
          "TSP envelope rejection is not supported in V1 — rejection stamps would invalidate PAdES signatures.",
      });
    }

    return {
      envelopeId: envelope.id,
      envelopeStatus: envelope.status,
      isRejected,
      rejectionReason: rejectedRecipient?.rejectionReason ?? "",
      isTsp,
      transactionId: nanoid(),
      itemIds: envelope.envelopeItems.map((item) => item.id),
    };
  });

  const { envelopeStatus, isRejected, rejectionReason, isTsp, transactionId, itemIds } = prepared;

  const createCompletedAuditLog = () =>
    createDocumentAuditLogData({
      type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_COMPLETED,
      envelopeId,
      requestMetadata,
      user: null,
      data: {
        transactionId,
        ...(isRejected ? { isRejected: true, rejectionReason } : null),
      },
    });

  if (isTsp) {
    await io.runTask("finalize-tsp", async () => {
      const envelope = await loadSealEnvelope(envelopeId);

      await finalizeTspEnvelopeCompletion({
        envelope,
        envelopeCompletedAuditLog: createCompletedAuditLog(),
        requestMetadata,
      });
    });
  } else {
    const newDocumentData: Array<{ oldDocumentDataId: string; newDocumentDataId: string }> = [];

    for (const itemId of itemIds) {
      const { unsignedKey } = await io.runTask(`render-${itemId}`, async () => {
        const envelope = await loadSealEnvelope(envelopeId);

        return await renderEnvelopeItem({
          envelope,
          itemId,
          isResealing,
          isRejected,
          rejectionReason,
          completedAuditLog: createCompletedAuditLog(),
        });
      });

      const { signedKey } = await io.runTask(`sign-${itemId}`, async () => {
        const envelope = await loadSealEnvelope(envelopeId);

        return await signEnvelopeItem({ envelope, itemId, unsignedKey, isRejected });
      });

      const result = await io.runTask(`store-${itemId}`, async () => {
        const envelope = await loadSealEnvelope(envelopeId);

        return await storeSealedEnvelopeItem({ envelope, itemId, signedKey, unsignedKey });
      });

      newDocumentData.push(result);
    }

    await io.runTask("finalize-seal", async () => {
      const finalEnvelopeStatus = isRejected ? DocumentStatus.REJECTED : DocumentStatus.COMPLETED;

      await db.transaction(async (tx) => {
        for (const { oldDocumentDataId, newDocumentDataId } of newDocumentData) {
          await tx
            .update(envelopeItemsTable)
            .set({
              documentDataId: newDocumentDataId,
            })
            .where(
              and(
                eq(envelopeItemsTable.envelopeId, envelopeId),
                eq(envelopeItemsTable.documentDataId, oldDocumentDataId),
              ),
            );
        }

        await tx
          .update(envelopes)
          .set({
            status: finalEnvelopeStatus,
            completedAt: new Date(),
          })
          .where(eq(envelopes.id, envelopeId));

        await tx.insert(documentAuditLogs).values(createCompletedAuditLog());
      });
    });
  }

  await io.runTask("trigger-webhooks", async () => {
    const updatedEnvelope = await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
      with: {
        documentMeta: true,
        recipients: true,
      },
    });

    if (!updatedEnvelope) {
      throw new AppError(AppErrorCode.NOT_FOUND, { message: "Envelope not found" });
    }

    await triggerWebhook({
      event: isRejected
        ? WEBHOOK_EVENT_TYPE.DOCUMENT_REJECTED
        : WEBHOOK_EVENT_TYPE.DOCUMENT_COMPLETED,
      data: ZWebhookDocumentSchema.parse(mapEnvelopeToWebhookDocumentPayload(updatedEnvelope)),
      userId: updatedEnvelope.userId,
      teamId: updatedEnvelope.teamId ?? undefined,
    });
  });

  let shouldSendCompletedEmail = sendEmail && !isResealing && !isRejected;

  if (isResealing && !isDocumentCompleted(envelopeStatus)) {
    shouldSendCompletedEmail = sendEmail;
  }

  if (shouldSendCompletedEmail) {
    await io.triggerJob("send-completed-emails", {
      name: "send.document.completed.emails",
      payload: {
        envelopeId,
        requestMetadata,
      },
    });
  }
};

const loadSealEnvelope = async (envelopeId: string) => {
  const envelope = await db.query.envelopes.findFirst({
    where: and(eq(envelopes.type, EnvelopeType.DOCUMENT), eq(envelopes.id, envelopeId)),
    with: {
      user: {
        columns: {
          name: true,
          email: true,
        },
      },
      documentMeta: true,
      recipients: true,
      fields: {
        with: {
          signature: true,
        },
      },
      envelopeItems: {
        with: {
          documentData: true,
          field: {
            with: {
              signature: true,
            },
          },
          contents: true,
        },
      },
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: "Envelope not found" });
  }

  return envelope;
};

type RenderEnvelopeItemOptions = {
  envelope: SealEnvelope;
  itemId: string;
  isResealing: boolean;
  isRejected: boolean;
  rejectionReason: string;
  completedAuditLog: ReturnType<typeof createDocumentAuditLogData>;
};

/**
 * Adds the certificate, audit log, fields, contents and rejection stamp, and stores the unsigned
 * result under a temporary key.
 */
const renderEnvelopeItem = async ({
  envelope,
  itemId,
  isResealing,
  isRejected,
  rejectionReason,
  completedAuditLog,
}: RenderEnvelopeItemOptions) => {
  const originalEnvelopeItem = envelope.envelopeItems.find((item) => item.id === itemId);

  if (!originalEnvelopeItem) {
    throw new Error(`Envelope item fields not found for envelope item ${itemId}`);
  }

  const settings = await getTeamSettings({
    userId: envelope.userId,
    teamId: envelope.teamId,
  });

  // If we're resealing we want to use the initial data for the document so we aren't placing fields
  // on top of eachother.
  const documentDataKey = isResealing
    ? originalEnvelopeItem.documentData.initialData
    : originalEnvelopeItem.documentData.data;

  const pdfData = await getFileServerSide({ data: documentDataKey });

  let certificateDoc: PDF | null = null;
  let auditLogDoc: PDF | null = null;

  if (settings.includeSigningCertificate || settings.includeAuditLog) {
    const pdfDoc = await PDF.load(pdfData);

    const { width: pageWidth, height: pageHeight } = getLastPageDimensions(pdfDoc);

    const additionalAuditLogs = [
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- placeholder row used only for rendering the audit log PDF.
      {
        ...completedAuditLog,
        id: "",
        createdAt: new Date(),
      } as TDocumentAuditLog,
    ];

    const certificatePayload = {
      envelope: {
        ...envelope,
        status: isRejected ? DocumentStatus.REJECTED : DocumentStatus.COMPLETED,
      },
      recipients: envelope.recipients,
      fields: envelope.fields,
      envelopeOwner: {
        email: envelope.user.email,
        name: envelope.user.name || "",
      },
      envelopeItems: envelope.envelopeItems.map((item) => item.title),
      pageWidth,
      pageHeight,
      additionalAuditLogs,
    };

    [certificateDoc, auditLogDoc] = await Promise.all([
      settings.includeSigningCertificate ? generateCertificatePdf(certificatePayload) : null,
      settings.includeAuditLog ? generateAuditLogPdf(certificatePayload) : null,
    ]);
  }

  const unsignedBytes = await decorateEnvelopeItemPdf({
    envelopeItemFields: originalEnvelopeItem.field,
    // Contents are inserted into the PDF when the envelope is sent, so the current bytes already
    // carry them and must not be drawn again. Only a reseal starts over from the `initialData` and
    // has to reinsert them.
    envelopeItemContents: isResealing ? originalEnvelopeItem.contents : [],
    isRejected,
    rejectionReason,
    pdfData,
    certificateDoc,
    auditLogDoc,
  });

  const { data: unsignedKey } = await putFileServerSide({
    name: `${originalEnvelopeItem.id}-unsigned.pdf`,
    type: "application/pdf",
    arrayBuffer: async () => unsignedBytes,
  });

  return { unsignedKey };
};

type SignEnvelopeItemOptions = {
  envelope: SealEnvelope;
  itemId: string;
  unsignedKey: string;
  isRejected: boolean;
};

const signEnvelopeItem = async ({
  envelope,
  itemId,
  unsignedKey,
  isRejected,
}: SignEnvelopeItemOptions) => {
  const envelopeItem = envelope.envelopeItems.find((item) => item.id === itemId);

  if (!envelopeItem) {
    throw new Error(`Envelope item fields not found for envelope item ${itemId}`);
  }

  const pdfDoc = await PDF.load(await getFileServerSide({ data: unsignedKey }));

  const signedBytes = await signPdf({ pdf: pdfDoc });

  const { data: signedKey } = await putFileServerSide({
    name: `${path.parse(envelopeItem.title).name}${isRejected ? "_rejected.pdf" : "_signed.pdf"}`,
    type: "application/pdf",
    arrayBuffer: async () => signedBytes,
  });

  return { signedKey };
};

type StoreSealedEnvelopeItemOptions = {
  envelope: SealEnvelope;
  itemId: string;
  signedKey: string;
  unsignedKey: string;
};

const storeSealedEnvelopeItem = async ({
  envelope,
  itemId,
  signedKey,
  unsignedKey,
}: StoreSealedEnvelopeItemOptions) => {
  const envelopeItem = envelope.envelopeItems.find((item) => item.id === itemId);

  if (!envelopeItem) {
    throw new Error(`Envelope item fields not found for envelope item ${itemId}`);
  }

  const newDocumentData = await createDocumentData({
    data: signedKey,
    initialData: envelopeItem.documentData.initialData,
  });

  // The signed copy has its own key now; a failed delete only leaves an orphan behind.
  await getStorageProvider()
    .deleteFile(unsignedKey)
    .catch((error: unknown) => {
      logger.warn({ err: error, unsignedKey }, "Failed to delete the unsigned PDF");
    });

  return {
    oldDocumentDataId: envelopeItem.documentData.id,
    newDocumentDataId: newDocumentData.id,
  };
};

type DecorateEnvelopeItemPdfOptions = {
  envelopeItemFields: Array<Field>;
  envelopeItemContents: Array<EnvelopeContent>;
  isRejected: boolean;
  rejectionReason: string;
  pdfData: Uint8Array;
  certificateDoc: PDF | null;
  auditLogDoc: PDF | null;
};

/**
 * Normalize, flatten and insert fields into a PDF document.
 */
const decorateEnvelopeItemPdf = async ({
  envelopeItemFields,
  envelopeItemContents,
  isRejected,
  rejectionReason,
  pdfData,
  certificateDoc,
  auditLogDoc,
}: DecorateEnvelopeItemPdfOptions) => {
  const pdfDoc = await PDF.load(pdfData);

  // Normalize and flatten layers that could cause issues with the signature
  pdfDoc.flattenAll();
  // Upgrade to PDF 1.7 for better compatibility with signing
  pdfDoc.upgradeVersion("1.7");

  // Taken before the certificate and audit log pages are appended.
  const documentPageCount = pdfDoc.getPageCount();

  if (certificateDoc) {
    await pdfDoc.copyPagesFrom(
      certificateDoc,
      Array.from({ length: certificateDoc.getPageCount() }, (_, index) => index),
    );
  }

  if (auditLogDoc) {
    await pdfDoc.copyPagesFrom(
      auditLogDoc,
      Array.from({ length: auditLogDoc.getPageCount() }, (_, index) => index),
    );
  }

  const images = await loadContentImages(envelopeItemContents);

  await insertPageOverlays({
    pdfDoc,
    fields: envelopeItemFields,
    contents: envelopeItemContents,
    images,
  });

  // Stamped after the fields and contents so opaque contents cannot hide it.
  if (isRejected) {
    await addRejectionStampToPdf(pdfDoc, rejectionReason, { pageCount: documentPageCount });
  }

  // Re-flatten the form to handle our checkbox and radio fields that
  // create native arcoFields
  pdfDoc.flattenAll();

  return await pdfDoc.save({ useXRefStream: true });
};
