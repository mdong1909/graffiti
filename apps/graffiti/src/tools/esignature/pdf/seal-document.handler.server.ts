import path from "node:path";

import { hashBytes } from "@graffiti/server/crypto/hash-bytes.ts";
import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { addRejectionStampToPdf } from "@graffiti/server/pdf/add-rejection-stamp-to-pdf.ts";
import { getLastPageDimensions } from "@graffiti/server/pdf/get-page-size.ts";
import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { prefixedId } from "@graffiti/shared/id.ts";
import { DocumentStatus, RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { Field } from "@graffiti/shared/records/rows.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type { TDocumentAuditLog } from "@graffiti/shared/types/document-audit-logs.ts";
import { isTspEnvelope } from "@graffiti/shared/types/signature-level.ts";
import { createDocumentAuditLogData } from "@graffiti/shared/utils/document-audit-logs.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { hasIncompleteFields } from "@graffiti/shared/utils/signing-items.ts";
import { signPdf } from "@graffiti/signing/index";
import { PDF } from "@libpdf/core";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { db } from "../../../../db/client";
import {
  documentAuditLogs,
  envelopeItems,
  envelopes,
  recipients,
} from "../../../../db/schema/index";
import { createDocumentData } from "../../../server/document-data/create-document-data";
import { getTeamSettings } from "../../../server/team/get-team-settings";
import { putFileServerSide } from "../../../server/upload/put-file";
import { lockEnvelope } from "../documents/lock-envelope.server";
import { finalizeTspEnvelopeCompletion } from "../signing/csc/finalize-tsp-completion.server";
import { addSignedFile } from "./add-signed-file.server";
import { generateCertificatePdf } from "./generate-certificate-pdf.server";
import { insertPageOverlays } from "./insert-page-overlay.server";
import { recordCompleted } from "./record-completed.server";
import type { TSealDocumentJobDefinition } from "./seal-document.server";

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
      completionTime: Date.now(),
    };
  });

  const { envelopeStatus, isRejected, rejectionReason, isTsp, transactionId } = prepared;

  const completedAt = new Date(prepared.completionTime);
  const createCompletedAuditLog = (sha256?: string) => ({
    ...createDocumentAuditLogData({
      type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_COMPLETED,
      envelopeId,
      requestMetadata,
      user: null,
      data: {
        transactionId,
        sha256,
        ...(isRejected ? { isRejected: true, rejectionReason } : null),
      },
    }),
    createdAt: completedAt,
  });

  if (isTsp) {
    await io.runTask("finalize-tsp", async () => {
      const envelope = await loadSealEnvelope(envelopeId);

      await finalizeTspEnvelopeCompletion({
        envelope,
        createCompletedAuditLog,
        requestMetadata,
      });
    });
  } else {
    const { unsignedKey, contentPageCount } = await io.runTask("render-pdf", async () => {
      const envelope = await loadSealEnvelope(envelopeId);

      return await renderSealedPdf({
        envelope,
        isResealing,
        isRejected,
        rejectionReason,
        completedAuditLog: createCompletedAuditLog(),
      });
    });

    const { signedKey, sha256 } = await io.runTask("sign-pdf", async () => {
      const envelope = await loadSealEnvelope(envelopeId);

      return await signSealedPdf({ envelope, unsignedKey, isRejected });
    });

    const { oldDocumentDataId, newDocumentDataId, fileId } = await io.runTask(
      "store-pdf",
      async () => {
        const envelope = await loadSealEnvelope(envelopeId);

        return await storeSealedPdf({ envelope, signedKey, unsignedKey });
      },
    );

    await io.runTask("finalize-seal", async () => {
      const finalEnvelopeStatus = isRejected ? DocumentStatus.REJECTED : DocumentStatus.COMPLETED;

      await db.transaction(async (tx) => {
        const { status: previousStatus } = await lockEnvelope(tx, envelopeId);

        await tx
          .update(envelopeItems)
          .set({
            documentDataId: newDocumentDataId,
          })
          .where(
            and(
              eq(envelopeItems.envelopeId, envelopeId),
              eq(envelopeItems.documentDataId, oldDocumentDataId),
            ),
          );

        await tx
          .update(envelopes)
          .set({
            status: finalEnvelopeStatus,
            completedAt,
          })
          .where(eq(envelopes.id, envelopeId));

        await tx.insert(documentAuditLogs).values(createCompletedAuditLog(sha256));

        // The stamped copy of a refused contract stays with its envelope.
        if (!isRejected) {
          await addSignedFile(tx, {
            recipients: await tx.query.recipients.findMany({
              where: eq(recipients.envelopeId, envelopeId),
            }),
            sealedFile: {
              fileId,
              storageKey: signedKey,
              contentPageCount,
            },
            signedAt: completedAt,
          });

          await recordCompleted(tx, {
            envelopeId,
            previousStatus,
          });
        }
      });
    });
  }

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
    where: and(eq(envelopes.id, envelopeId)),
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
        },
      },
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: "Envelope not found" });
  }

  const [envelopeItem] = envelope.envelopeItems;

  if (!envelopeItem) {
    throw new Error(`Envelope ${envelopeId} has no PDF`);
  }

  return {
    ...envelope,
    envelopeItem,
  };
};

type RenderSealedPdfOptions = {
  envelope: SealEnvelope;
  isResealing: boolean;
  isRejected: boolean;
  rejectionReason: string;
  completedAuditLog: ReturnType<typeof createDocumentAuditLogData>;
};

/**
 * Adds the certificate, fields and rejection stamp, and stores the unsigned
 * result under a temporary key.
 */
const renderSealedPdf = async ({
  envelope,
  isResealing,
  isRejected,
  rejectionReason,
  completedAuditLog,
}: RenderSealedPdfOptions) => {
  const { envelopeItem } = envelope;

  const settings = await getTeamSettings({
    userId: envelope.userId,
    estateId: envelope.estateId,
  });

  // If we're resealing we want to use the initial data for the document so we aren't placing fields
  // on top of eachother.
  const documentDataKey = isResealing
    ? envelopeItem.documentData.initialData
    : envelopeItem.documentData.data;

  const pdfData = await getFileServerSide({ data: documentDataKey });

  let certificateDoc: PDF | null = null;

  if (settings.includeSigningCertificate) {
    const { width: pageWidth, height: pageHeight } = getLastPageDimensions(await PDF.load(pdfData));

    certificateDoc = await generateCertificatePdf({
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
      pageWidth,
      pageHeight,
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- placeholder row used only for rendering the certificate.
      pendingEvent: {
        ...completedAuditLog,
        id: "",
      } as TDocumentAuditLog,
    });
  }

  const { bytes: unsignedBytes, contentPageCount } = await decoratePdf({
    envelopeItemFields: envelopeItem.field,
    isRejected,
    rejectionReason,
    pdfData,
    certificateDoc,
  });

  const { data: unsignedKey } = await putFileServerSide({
    name: `${envelopeItem.id}-unsigned.pdf`,
    type: "application/pdf",
    arrayBuffer: async () => unsignedBytes,
  });

  return { unsignedKey, contentPageCount };
};

type SignSealedPdfOptions = {
  envelope: SealEnvelope;
  unsignedKey: string;
  isRejected: boolean;
};

const signSealedPdf = async ({ envelope, unsignedKey, isRejected }: SignSealedPdfOptions) => {
  const { envelopeItem } = envelope;

  const pdfDoc = await PDF.load(await getFileServerSide({ data: unsignedKey }));

  const signedBytes = await signPdf({ pdf: pdfDoc });

  const { data: signedKey } = await putFileServerSide({
    name: `${path.parse(envelopeItem.title).name}${isRejected ? "_rejected.pdf" : "_signed.pdf"}`,
    type: "application/pdf",
    arrayBuffer: async () => signedBytes,
  });

  return { signedKey, sha256: hashBytes(signedBytes) };
};

type StoreSealedPdfOptions = {
  envelope: SealEnvelope;
  signedKey: string;
  unsignedKey: string;
};

const storeSealedPdf = async ({ envelope, signedKey, unsignedKey }: StoreSealedPdfOptions) => {
  const { envelopeItem } = envelope;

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
    fileId: envelopeItem.fileId,
  };
};

type DecoratePdfOptions = {
  envelopeItemFields: Array<Field>;
  isRejected: boolean;
  rejectionReason: string;
  pdfData: Uint8Array;
  certificateDoc: PDF | null;
};

/**
 * Normalize, flatten and insert fields into a PDF document.
 */
const decoratePdf = async ({
  envelopeItemFields,
  isRejected,
  rejectionReason,
  pdfData,
  certificateDoc,
}: DecoratePdfOptions) => {
  const pdfDoc = await PDF.load(pdfData);

  // Normalize and flatten layers that could cause issues with the signature
  pdfDoc.flattenAll();
  // Upgrade to PDF 1.7 for better compatibility with signing
  pdfDoc.upgradeVersion("1.7");

  // Taken before the certificate's pages are appended.
  const documentPageCount = pdfDoc.getPageCount();

  if (certificateDoc) {
    await pdfDoc.copyPagesFrom(
      certificateDoc,
      Array.from({ length: certificateDoc.getPageCount() }, (_, index) => index),
    );
  }

  await insertPageOverlays({
    pdfDoc,
    fields: envelopeItemFields,
  });

  // Stamped after the fields so they cannot hide it.
  if (isRejected) {
    await addRejectionStampToPdf(pdfDoc, rejectionReason, { pageCount: documentPageCount });
  }

  // Re-flatten the form to handle our checkbox fields that
  // create native arcoFields
  pdfDoc.flattenAll();

  return {
    bytes: await pdfDoc.save({ useXRefStream: true }),
    contentPageCount: documentPageCount,
  };
};
