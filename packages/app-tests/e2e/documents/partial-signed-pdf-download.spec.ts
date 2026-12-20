import { DocumentStatus, FieldType, SigningStatus } from '@graffiti/db/enums';
import { db } from '@graffiti/db/node';
import { envelopeItems, envelopes } from '@graffiti/db/schema';
import { assertFound } from '@graffiti/db/seed/utils';
import { getFileServerSide } from '@graffiti/lib/universal/upload/get-file.server';
import { mapSecondaryIdToDocumentId } from '@graffiti/lib/utils/envelope';
import { PDF } from '@libpdf/core';
import type { APIRequestContext } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { eq } from 'drizzle-orm';

import { apiMutate, apiSeedDraftDocument, apiSeedPendingDocument } from '../fixtures/api-seeds';

const downloadUrl = (envelopeId: string, envelopeItemId: string, version: string) =>
  `/api/files/envelope/${envelopeId}/envelopeItem/${envelopeItemId}/download/${version}`;

const getPdfBytes = async (response: Awaited<ReturnType<APIRequestContext['get']>>) => {
  const body = await response.body();

  expect(body.subarray(0, 5).toString()).toBe('%PDF-');

  return new Uint8Array(body);
};

const signAndCompleteRecipient = async ({
  api,
  token,
  documentId,
  fieldId,
}: {
  api: APIRequestContext;
  token: string;
  documentId: number;
  fieldId: number;
}) => {
  await apiMutate(api, 'envelope.field.sign', {
    token,
    fieldId,
    fieldValue: {
      type: FieldType.SIGNATURE,
      value: 'Signature',
    },
  });

  await apiMutate(api, 'recipient.completeDocumentWithToken', {
    token,
    documentId,
  });
};

test.describe('partial signed PDF downloads', () => {
  test('returns a PDF with inserted fields, supports ETag, and rejects after completion', async () => {
    const { envelope, api, distributeResult } = await apiSeedPendingDocument({
      recipients: [
        { email: 'partial-signer-1@test.documenso.com', name: 'Partial Signer 1' },
        { email: 'partial-signer-2@test.documenso.com', name: 'Partial Signer 2' },
      ],
      fieldsPerRecipient: [
        [{ type: FieldType.SIGNATURE, page: 1, positionX: 5, positionY: 5, width: 15, height: 5 }],
        [
          {
            type: FieldType.SIGNATURE,
            page: 1,
            positionX: 5,
            positionY: 15,
            width: 15,
            height: 5,
          },
        ],
      ],
    });

    const [recipientOne, recipientTwo] = distributeResult.recipients;
    const documentId = mapSecondaryIdToDocumentId(envelope.secondaryId);
    const envelopeItem = envelope.envelopeItems[0];
    const recipientOneField = envelope.fields.find(
      (field) => field.recipientId === recipientOne.id && field.type === FieldType.SIGNATURE,
    );
    const recipientTwoField = envelope.fields.find(
      (field) => field.recipientId === recipientTwo.id && field.type === FieldType.SIGNATURE,
    );

    if (!recipientOneField || !recipientTwoField) {
      throw new Error('Expected signature fields not found');
    }

    await signAndCompleteRecipient({
      api,
      token: recipientOne.token,
      documentId,
      fieldId: recipientOneField.id,
    });

    await expect(async () => {
      const dbEnvelope = assertFound(
        await db.query.envelopes.findFirst({
          where: eq(envelopes.id, envelope.id),
          with: {
            recipients: true,
          },
        }),
        'envelope',
      );

      expect(dbEnvelope.status).toBe(DocumentStatus.PENDING);
      expect(dbEnvelope.recipients.find((recipient) => recipient.id === recipientOne.id)?.signingStatus).toBe(
        SigningStatus.SIGNED,
      );
    }).toPass();

    const pendingUrl = downloadUrl(envelope.id, envelopeItem.id, 'pending');
    const pendingResponse = await api.get(pendingUrl);

    expect(pendingResponse.status()).toBe(200);
    expect(pendingResponse.headers()['content-type']).toContain('application/pdf');
    expect(pendingResponse.headers()['cache-control']).toBe('no-store, private');
    expect(pendingResponse.headers()['content-disposition']).toContain('_pending.pdf');

    const etag = pendingResponse.headers().etag;
    expect(etag).toBeTruthy();

    const pendingPdfBytes = await getPdfBytes(pendingResponse);
    const pendingPdf = await PDF.load(pendingPdfBytes);

    const originalEnvelopeItem = assertFound(
      await db.query.envelopeItems.findFirst({
        where: eq(envelopeItems.id, envelopeItem.id),
        with: {
          documentData: true,
        },
      }),
      'envelope item',
    );
    const originalPdfBytes = await getFileServerSide({
      type: originalEnvelopeItem.documentData.type,
      data: originalEnvelopeItem.documentData.initialData,
    });
    const originalPdf = await PDF.load(new Uint8Array(originalPdfBytes));

    // Pending PDF should have the same page count as the original (no cert/audit pages).
    expect(pendingPdf.getPageCount()).toBe(originalPdf.getPageCount());

    const cachedResponse = await api.get(pendingUrl, {
      headers: { 'If-None-Match': etag },
    });

    expect(cachedResponse.status()).toBe(304);

    await signAndCompleteRecipient({
      api,
      token: recipientTwo.token,
      documentId,
      fieldId: recipientTwoField.id,
    });

    await expect(async () => {
      const dbEnvelope = assertFound(
        await db.query.envelopes.findFirst({
          where: eq(envelopes.id, envelope.id),
        }),
        'envelope',
      );

      expect(dbEnvelope.status).toBe(DocumentStatus.COMPLETED);
    }).toPass({ timeout: 15_000 });

    const completedResponse = await api.get(pendingUrl);
    const completedError = await completedResponse.json();

    expect(completedResponse.status()).toBe(400);
    expect(completedError.code).toBe('ENVELOPE_COMPLETED');

    const signedResponse = await api.get(downloadUrl(envelope.id, envelopeItem.id, 'signed'));

    expect(signedResponse.status()).toBe(200);
    await getPdfBytes(signedResponse);
  });

  test('rejects draft and legacy pending envelopes', async () => {
    const draft = await apiSeedDraftDocument({
      recipients: [{ email: 'partial-draft@test.documenso.com', name: 'Draft Signer' }],
    });
    const draftResponse = await draft.api.get(
      downloadUrl(draft.envelope.id, draft.envelope.envelopeItems[0].id, 'pending'),
    );
    const draftError = await draftResponse.json();

    expect(draftResponse.status()).toBe(400);
    expect(draftError.code).toBe('ENVELOPE_DRAFT');

    const legacy = await apiSeedPendingDocument();

    await db.update(envelopes).set({ internalVersion: 1 }).where(eq(envelopes.id, legacy.envelope.id));

    const legacyResponse = await legacy.api.get(
      downloadUrl(legacy.envelope.id, legacy.envelope.envelopeItems[0].id, 'pending'),
    );
    const legacyError = await legacyResponse.json();

    expect(legacyResponse.status()).toBe(400);
    expect(legacyError.code).toBe('ENVELOPE_LEGACY');
  });
});
