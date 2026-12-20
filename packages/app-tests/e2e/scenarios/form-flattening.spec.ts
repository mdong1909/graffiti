import fs from 'node:fs';
import path from 'node:path';
import { NEXT_PUBLIC_WEBAPP_URL } from '@documenso/lib/constants/app';
import { createApiToken } from '@documenso/lib/server-only/public-api/create-api-token';
import { getFileServerSide } from '@documenso/lib/universal/upload/get-file.server';
import { prisma } from '@documenso/prisma';
import { EnvelopeType } from '@documenso/prisma/client';
import { seedUser } from '@documenso/prisma/seed/users';
import type {
  TCreateEnvelopePayload,
  TCreateEnvelopeResponse,
} from '@documenso/trpc/server/envelope-router/create-envelope.types';
import { PDF } from '@libpdf/core';
import { expect, test } from '@playwright/test';

const WEBAPP_BASE_URL = NEXT_PUBLIC_WEBAPP_URL();
const baseUrl = `${WEBAPP_BASE_URL}/api/v2-beta`;

// Form field names in the test PDF
const FORM_FIELDS = {
  TEXT_FIELD: 'test_text_field',
  COMPANY_NAME: 'company_name',
  CHECKBOX: 'accept_terms',
  DROPDOWN: 'country',
} as const;

// Test values to insert into form fields
const TEST_FORM_VALUES = {
  [FORM_FIELDS.TEXT_FIELD]: 'Hello World',
  [FORM_FIELDS.COMPANY_NAME]: 'Documenso Inc.',
  [FORM_FIELDS.CHECKBOX]: true,
  [FORM_FIELDS.DROPDOWN]: 'Germany',
};

/**
 * Helper to check if a PDF has interactive form fields.
 * Returns true if the PDF has form fields, false if they've been flattened.
 */
async function pdfHasFormFields(pdfBuffer: Uint8Array): Promise<boolean> {
  const pdfDoc = await PDF.load(new Uint8Array(pdfBuffer));

  const form = pdfDoc.getForm();

  if (!form) {
    return false;
  }

  return form.fieldCount > 0;
}

test.describe.configure({
  mode: 'parallel',
});

test.describe('Form Flattening', () => {
  const formFieldsPdf = fs.readFileSync(path.join(__dirname, '../../../../assets/form-fields-test.pdf'));

  test.describe('Envelope Creation (DOCUMENT type)', () => {
    test('should flatten form fields when creating a DOCUMENT envelope with formValues', async ({ request }) => {
      const { user, team } = await seedUser();
      const { token } = await createApiToken({
        userId: user.id,
        teamId: team.id,
        tokenName: 'test',
        expiresIn: null,
      });

      const payload: TCreateEnvelopePayload = {
        type: EnvelopeType.DOCUMENT,
        title: 'Document with Form Values',
        formValues: TEST_FORM_VALUES,
      };

      const formData = new FormData();

      formData.append('payload', JSON.stringify(payload));
      formData.append('files', new File([formFieldsPdf], 'form-fields-test.pdf', { type: 'application/pdf' }));

      const res = await request.post(`${baseUrl}/envelope/create`, {
        headers: { Authorization: `Bearer ${token}` },
        multipart: formData,
      });

      expect(res.ok()).toBeTruthy();
      expect(res.status()).toBe(200);

      const response = (await res.json()) as TCreateEnvelopeResponse;

      // Verify the envelope was created with the correct formValues
      const envelope = await prisma.envelope.findUniqueOrThrow({
        where: { id: response.id },
        include: {
          envelopeItems: {
            include: { documentData: true },
          },
        },
      });

      expect(envelope.formValues).toEqual(TEST_FORM_VALUES);
      expect(envelope.type).toBe(EnvelopeType.DOCUMENT);

      // Get the PDF and verify form fields are flattened
      const documentData = envelope.envelopeItems[0].documentData;
      const pdfBuffer = await getFileServerSide(documentData);

      const hasFormFields = await pdfHasFormFields(pdfBuffer);

      expect(hasFormFields).toBe(false);
    });

    test('should flatten form fields when creating a DOCUMENT envelope without formValues', async ({ request }) => {
      const { user, team } = await seedUser();
      const { token } = await createApiToken({
        userId: user.id,
        teamId: team.id,
        tokenName: 'test',
        expiresIn: null,
      });

      const payload: TCreateEnvelopePayload = {
        type: EnvelopeType.DOCUMENT,
        title: 'Document without Form Values',
        // No formValues - but form should still be flattened for DOCUMENT type
      };

      const formData = new FormData();

      formData.append('payload', JSON.stringify(payload));
      formData.append('files', new File([formFieldsPdf], 'form-fields-test.pdf', { type: 'application/pdf' }));

      const res = await request.post(`${baseUrl}/envelope/create`, {
        headers: { Authorization: `Bearer ${token}` },
        multipart: formData,
      });

      expect(res.ok()).toBeTruthy();
      expect(res.status()).toBe(200);

      const response = (await res.json()) as TCreateEnvelopeResponse;

      const envelope = await prisma.envelope.findUniqueOrThrow({
        where: { id: response.id },
        include: {
          envelopeItems: {
            include: { documentData: true },
          },
        },
      });

      // Get the PDF and verify form fields are flattened
      const documentData = envelope.envelopeItems[0].documentData;
      const pdfBuffer = await getFileServerSide(documentData);

      const hasFormFields = await pdfHasFormFields(pdfBuffer);

      expect(hasFormFields).toBe(false);
    });
  });

  test.describe('Edge Cases', () => {
    test('should handle PDF without form fields gracefully', async ({ request }) => {
      const { user, team } = await seedUser();
      const { token } = await createApiToken({
        userId: user.id,
        teamId: team.id,
        tokenName: 'test',
        expiresIn: null,
      });

      // Use a PDF without form fields
      const examplePdf = fs.readFileSync(path.join(__dirname, '../../../../assets/example.pdf'));

      const payload: TCreateEnvelopePayload = {
        type: EnvelopeType.DOCUMENT,
        title: 'Document with No Form Fields',
        formValues: {
          nonexistent_field: 'Some Value',
        },
      };

      const formData = new FormData();

      formData.append('payload', JSON.stringify(payload));
      formData.append('files', new File([examplePdf], 'example.pdf', { type: 'application/pdf' }));

      const res = await request.post(`${baseUrl}/envelope/create`, {
        headers: { Authorization: `Bearer ${token}` },
        multipart: formData,
      });

      // Should succeed even with formValues for non-existent fields
      expect(res.ok()).toBeTruthy();
      expect(res.status()).toBe(200);

      const response = (await res.json()) as TCreateEnvelopeResponse;
      const envelope = await prisma.envelope.findUniqueOrThrow({
        where: { id: response.id },
        include: {
          envelopeItems: { include: { documentData: true } },
        },
      });

      expect(envelope.formValues).toEqual({ nonexistent_field: 'Some Value' });
    });

    test('should handle empty formValues object', async ({ request }) => {
      const { user, team } = await seedUser();
      const { token } = await createApiToken({
        userId: user.id,
        teamId: team.id,
        tokenName: 'test',
        expiresIn: null,
      });

      const payload: TCreateEnvelopePayload = {
        type: EnvelopeType.DOCUMENT,
        title: 'Document with Empty Form Values',
        formValues: {},
      };

      const formData = new FormData();

      formData.append('payload', JSON.stringify(payload));
      formData.append('files', new File([formFieldsPdf], 'form-fields-test.pdf', { type: 'application/pdf' }));

      const res = await request.post(`${baseUrl}/envelope/create`, {
        headers: { Authorization: `Bearer ${token}` },
        multipart: formData,
      });

      expect(res.ok()).toBeTruthy();
      expect(res.status()).toBe(200);

      const response = (await res.json()) as TCreateEnvelopeResponse;
      const envelope = await prisma.envelope.findUniqueOrThrow({
        where: { id: response.id },
        include: {
          envelopeItems: { include: { documentData: true } },
        },
      });

      // Form should still be flattened for DOCUMENT type
      const documentData = envelope.envelopeItems[0].documentData;
      const pdfBuffer = await getFileServerSide(documentData);

      expect(await pdfHasFormFields(pdfBuffer)).toBe(false);
    });

    test('should handle partial formValues (only some fields)', async ({ request }) => {
      const { user, team } = await seedUser();
      const { token } = await createApiToken({
        userId: user.id,
        teamId: team.id,
        tokenName: 'test',
        expiresIn: null,
      });

      const payload: TCreateEnvelopePayload = {
        type: EnvelopeType.DOCUMENT,
        title: 'Document with Partial Form Values',
        formValues: {
          [FORM_FIELDS.TEXT_FIELD]: 'Only this field',
          // Other fields not set
        },
      };

      const formData = new FormData();

      formData.append('payload', JSON.stringify(payload));
      formData.append('files', new File([formFieldsPdf], 'form-fields-test.pdf', { type: 'application/pdf' }));

      const res = await request.post(`${baseUrl}/envelope/create`, {
        headers: { Authorization: `Bearer ${token}` },
        multipart: formData,
      });

      expect(res.ok()).toBeTruthy();
      expect(res.status()).toBe(200);

      const response = (await res.json()) as TCreateEnvelopeResponse;
      const envelope = await prisma.envelope.findUniqueOrThrow({
        where: { id: response.id },
        include: {
          envelopeItems: { include: { documentData: true } },
        },
      });

      // Should store the partial formValues
      expect(envelope.formValues).toEqual({
        [FORM_FIELDS.TEXT_FIELD]: 'Only this field',
      });

      // Form should still be flattened
      const documentData = envelope.envelopeItems[0].documentData;
      const pdfBuffer = await getFileServerSide(documentData);

      expect(await pdfHasFormFields(pdfBuffer)).toBe(false);
    });
  });
});
