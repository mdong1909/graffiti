import path from 'node:path';
import { db } from '@graffiti/db';
import { DocumentStatus, EnvelopeType, RecipientRole, SigningStatus, WebhookTriggerEvents } from '@graffiti/db/enums';
import { documentAuditLogs, envelopeItems as envelopeItemsTable, envelopes, recipients } from '@graffiti/db/schema';
import type { DocumentData, Envelope, EnvelopeContent, EnvelopeItem, Field } from '@graffiti/db/types';
import { finalizeTspEnvelopeCompletion } from '@graffiti/ee/server-only/signing/csc/finalize-tsp-completion';
import { addRejectionStampToPdf } from '@graffiti/lib/server-only/pdf/add-rejection-stamp-to-pdf';
import { generateAuditLogPdf } from '@graffiti/lib/server-only/pdf/generate-audit-log-pdf';
import { generateCertificatePdf } from '@graffiti/lib/server-only/pdf/generate-certificate-pdf';
import { getLastPageDimensions } from '@graffiti/lib/server-only/pdf/get-page-size';
import { signPdf } from '@graffiti/signing';
import { PDF } from '@libpdf/core';
import { and, eq } from 'drizzle-orm';
import { nanoid } from 'nanoid';

import { AppError, AppErrorCode } from '../../../errors/app-error';
import { loadContentImages } from '../../../server-only/data-content/load-content-images';
import { insertPageOverlays } from '../../../server-only/pdf/insert-page-overlay';
import { getTeamSettings } from '../../../server-only/team/get-team-settings';
import { triggerWebhook } from '../../../server-only/webhooks/trigger/trigger-webhook';
import { DOCUMENT_AUDIT_LOG_TYPE } from '../../../types/document-audit-logs';
import type { TDocumentAuditLog } from '../../../types/document-audit-logs';
import { isTspEnvelope } from '../../../types/signature-level';
import { mapEnvelopeToWebhookDocumentPayload, ZWebhookDocumentSchema } from '../../../types/webhook-payload';
import { prefixedId } from '../../../universal/id';
import { getFileServerSide } from '../../../universal/upload/get-file.server';
import { putPdfFileServerSide } from '../../../universal/upload/put-file.server';
import { isDocumentCompleted } from '../../../utils/document';
import { createDocumentAuditLogData } from '../../../utils/document-audit-logs';
import { mapDocumentIdToSecondaryId } from '../../../utils/envelope';
import { hasIncompleteFields } from '../../../utils/signing-items';
import { jobs } from '../../client';
import type { JobRunIO } from '../../client/_internal/job';
import type { TSealDocumentJobDefinition } from './seal-document';

export const run = async ({ payload, io }: { payload: TSealDocumentJobDefinition; io: JobRunIO }) => {
  const { documentId, sendEmail = true, isResealing = false, requestMetadata } = payload;

  const { envelopeId, envelopeStatus, isRejected } = await io.runTask('seal-document', async () => {
    const envelope = await db.query.envelopes.findFirst({
      where: and(
        eq(envelopes.type, EnvelopeType.DOCUMENT),
        eq(envelopes.secondaryId, mapDocumentIdToSecondaryId(documentId)),
      ),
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
      throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Envelope not found' });
    }

    if (envelope.envelopeItems.length === 0) {
      throw new Error('At least one envelope item required');
    }

    const settings = await getTeamSettings({
      userId: envelope.userId,
      teamId: envelope.teamId,
    });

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
        (recipient) => recipient.signingStatus === SigningStatus.SIGNED || recipient.role === RecipientRole.CC,
      );

    if (!isComplete) {
      throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
        message: 'Document is not complete',
      });
    }

    let { envelopeItems } = envelope;

    const fields = envelope.fields;

    if (envelopeItems.length < 1) {
      throw new Error(`Document ${envelope.id} has no envelope items`);
    }

    const recipientsWithoutCCers = envelope.recipients.filter((recipient) => recipient.role !== RecipientRole.CC);

    // Determine if the document has been rejected by checking if any recipient has rejected it
    const rejectedRecipient = recipientsWithoutCCers.find(
      (recipient) => recipient.signingStatus === SigningStatus.REJECTED,
    );

    const isRejected = Boolean(rejectedRecipient);

    // Get the rejection reason from the rejected recipient
    const rejectionReason = rejectedRecipient?.rejectionReason ?? '';

    // Skip the field check if the document is rejected
    if (!isRejected && hasIncompleteFields(envelope.internalVersion, fields)) {
      throw new Error(`Document ${envelope.id} has unsigned or invalid required fields`);
    }

    if (isResealing) {
      // If we're resealing we want to use the initial data for the document
      // so we aren't placing fields on top of eachother.
      envelopeItems = envelopeItems.map((envelopeItem) => ({
        ...envelopeItem,
        documentData: {
          ...envelopeItem.documentData,
          data: envelopeItem.documentData.initialData,
        },
      }));
    }

    if (!envelope.qrToken) {
      await db
        .update(envelopes)
        .set({
          qrToken: prefixedId('qr'),
        })
        .where(eq(envelopes.id, envelope.id));
    }

    const envelopeCompletedAuditLog = createDocumentAuditLogData({
      type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_COMPLETED,
      envelopeId: envelope.id,
      requestMetadata,
      user: null,
      data: {
        transactionId: nanoid(),
        ...(isRejected ? { isRejected: true, rejectionReason } : null),
      },
    });

    const finalEnvelopeStatus = isRejected ? DocumentStatus.REJECTED : DocumentStatus.COMPLETED;

    if (isTspEnvelope(envelope)) {
      if (isResealing) {
        throw new AppError(AppErrorCode.NOT_SETUP, {
          message: 'Re-sealing TSP envelopes is not supported — recipient signatures cannot be regenerated externally.',
        });
      }

      if (isRejected) {
        throw new AppError(AppErrorCode.NOT_SETUP, {
          message:
            'TSP envelope rejection is not supported in V1 — rejection stamps would invalidate PAdES signatures.',
        });
      }

      await finalizeTspEnvelopeCompletion({
        envelope,
        envelopeCompletedAuditLog,
        requestMetadata,
      });

      return {
        envelopeId: envelope.id,
        envelopeStatus: envelope.status,
        isRejected,
      };
    }

    // Pre-fetch all PDF data so we can read dimensions and pass it
    // to decorateAndSignPdf without fetching again.
    const prefetchedItems = await Promise.all(
      envelopeItems.map(async (envelopeItem) => {
        const pdfData = await getFileServerSide(envelopeItem.documentData);

        return { envelopeItem, pdfData };
      }),
    );

    const needsCertificate = settings.includeSigningCertificate;
    const needsAuditLog = settings.includeAuditLog;

    const newDocumentData: Array<{ oldDocumentDataId: string; newDocumentDataId: string }> = [];

    for (const { envelopeItem, pdfData } of prefetchedItems) {
      const originalEnvelopeItem = envelope.envelopeItems.find((item) => item.id === envelopeItem.id);

      if (!originalEnvelopeItem) {
        throw new Error(`Envelope item fields not found for envelope item ${envelopeItem.id}`);
      }

      const envelopeItemFields = originalEnvelopeItem.field;

      // Contents are inserted into the PDF when the envelope is sent, so the
      // current bytes already carry them and must not be drawn again. Only a
      // reseal starts over from the `initialData` and has to reinsert them.
      const envelopeItemContents = isResealing ? originalEnvelopeItem.contents : [];

      let certificateDoc: PDF | null = null;
      let auditLogDoc: PDF | null = null;

      if (needsCertificate || needsAuditLog) {
        const pdfDoc = await PDF.load(pdfData);

        const { width: pageWidth, height: pageHeight } = getLastPageDimensions(pdfDoc);

        const additionalAuditLogs = [
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- placeholder row used only for rendering the audit log PDF.
          {
            ...envelopeCompletedAuditLog,
            id: '',
            createdAt: new Date(),
          } as TDocumentAuditLog,
        ];

        const certificatePayload = {
          envelope: {
            ...envelope,
            status: finalEnvelopeStatus,
          },
          recipients: envelope.recipients,
          fields,
          envelopeOwner: {
            email: envelope.user.email,
            name: envelope.user.name || '',
          },
          envelopeItems: envelopeItems.map((item) => item.title),
          pageWidth,
          pageHeight,
          additionalAuditLogs,
        };

        [certificateDoc, auditLogDoc] = await Promise.all([
          needsCertificate ? generateCertificatePdf(certificatePayload) : null,
          needsAuditLog ? generateAuditLogPdf(certificatePayload) : null,
        ]);
      }

      const result = await decorateAndSignPdf({
        envelope,
        envelopeItem,
        envelopeItemFields,
        envelopeItemContents,
        isRejected,
        rejectionReason,
        pdfData,
        certificateDoc,
        auditLogDoc,
      });

      newDocumentData.push(result);
    }

    await db.transaction(async (tx) => {
      for (const { oldDocumentDataId, newDocumentDataId } of newDocumentData) {
        await tx
          .update(envelopeItemsTable)
          .set({
            documentDataId: newDocumentDataId,
          })
          .where(
            and(
              eq(envelopeItemsTable.envelopeId, envelope.id),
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
        .where(eq(envelopes.id, envelope.id));

      await tx.insert(documentAuditLogs).values(envelopeCompletedAuditLog);
    });

    return {
      envelopeId: envelope.id,
      envelopeStatus: envelope.status,
      isRejected,
    };
  });

  const updatedEnvelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
    with: {
      documentMeta: true,
      recipients: true,
    },
  });

  if (!updatedEnvelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Envelope not found' });
  }

  await triggerWebhook({
    event: isRejected ? WebhookTriggerEvents.DOCUMENT_REJECTED : WebhookTriggerEvents.DOCUMENT_COMPLETED,
    data: ZWebhookDocumentSchema.parse(mapEnvelopeToWebhookDocumentPayload(updatedEnvelope)),
    userId: updatedEnvelope.userId,
    teamId: updatedEnvelope.teamId ?? undefined,
  });

  let shouldSendCompletedEmail = sendEmail && !isResealing && !isRejected;

  if (isResealing && !isDocumentCompleted(envelopeStatus)) {
    shouldSendCompletedEmail = sendEmail;
  }

  if (shouldSendCompletedEmail) {
    await jobs.triggerJob({
      name: 'send.document.completed.emails',
      payload: {
        envelopeId,
        requestMetadata,
      },
    });
  }
};

type DecorateAndSignPdfOptions = {
  envelope: Pick<Envelope, 'id' | 'title'>;
  envelopeItem: EnvelopeItem & { documentData: DocumentData };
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
const decorateAndSignPdf = async ({
  envelope,
  envelopeItem,
  envelopeItemFields,
  envelopeItemContents,
  isRejected,
  rejectionReason,
  pdfData,
  certificateDoc,
  auditLogDoc,
}: DecorateAndSignPdfOptions) => {
  let pdfDoc = await PDF.load(pdfData);

  // Normalize and flatten layers that could cause issues with the signature
  pdfDoc.flattenAll();
  // Upgrade to PDF 1.7 for better compatibility with signing
  pdfDoc.upgradeVersion('1.7');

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

  pdfDoc = await PDF.load(await pdfDoc.save({ useXRefStream: true }));

  const pdfBytes = await signPdf({ pdf: pdfDoc });

  const { name } = path.parse(envelopeItem.title);

  // Add suffix based on document status
  const suffix = isRejected ? '_rejected.pdf' : '_signed.pdf';

  const { documentData: newDocumentData } = await putPdfFileServerSide(
    {
      name: `${name}${suffix}`,
      type: 'application/pdf',
      arrayBuffer: async () => pdfBytes,
    },
    envelopeItem.documentData.initialData,
  );

  return {
    oldDocumentDataId: envelopeItem.documentData.id,
    newDocumentDataId: newDocumentData.id,
  };
};
