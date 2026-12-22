import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { envelopes } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { TCreateEnvelopePayload } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { PDF } from "@libpdf/core";
import { eq } from "drizzle-orm";

import { apiReadUpload, apiSignInAs, apiTeamId } from "../../fixtures/api-seeds";
import { getStoredFile } from "../../fixtures/stored-file";
import { expect, test } from "../../fixtures/test";

// Form field names in the test PDF
const FORM_FIELDS = {
  TEXT_FIELD: "test_text_field",
  COMPANY_NAME: "company_name",
  CHECKBOX: "accept_terms",
  DROPDOWN: "country",
} as const;

// Test values to insert into form fields
const TEST_FORM_VALUES = {
  [FORM_FIELDS.TEXT_FIELD]: "Hello World",
  [FORM_FIELDS.COMPANY_NAME]: "Graffiti Inc.",
  [FORM_FIELDS.CHECKBOX]: true,
  [FORM_FIELDS.DROPDOWN]: "Germany",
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
  mode: "parallel",
});

test.describe("Form Flattening", () => {
  const formFieldsPdf = fs.readFileSync(
    path.join(import.meta.dirname, "../../../../../assets/form-fields-test.pdf"),
  );

  test.describe("Envelope Creation (DOCUMENT type)", () => {
    test("should flatten form fields when creating a DOCUMENT envelope with formValues", async ({
      request,
    }) => {
      const { user, team } = await seedUser();
      const api = await apiSignInAs(user, team);

      const payload: TCreateEnvelopePayload = {
        type: EnvelopeType.DOCUMENT,
        title: "Document with Form Values",
        formValues: TEST_FORM_VALUES,
      };

      const formData = new FormData();

      formData.append("teamId", String(apiTeamId(api)));

      formData.append("payload", JSON.stringify(payload));
      formData.append(
        "files",
        new File([formFieldsPdf], "form-fields-test.pdf", { type: "application/pdf" }),
      );

      const res = await api.post("/api/files/envelope/create", {
        multipart: formData,
      });

      expect(res.ok()).toBeTruthy();
      expect(res.status()).toBe(200);

      const response = await apiReadUpload<{ id: string }>(res, "envelope create");

      // Verify the envelope was created with the correct formValues
      const envelope = assertFound(
        await db.query.envelopes.findFirst({
          where: eq(envelopes.id, response.id),
          with: {
            envelopeItems: {
              with: {
                documentData: true,
              },
            },
          },
        }),
        "envelope",
      );

      expect(envelope.formValues).toEqual(TEST_FORM_VALUES);
      expect(envelope.type).toBe(EnvelopeType.DOCUMENT);

      // Get the PDF and verify form fields are flattened
      const documentData = envelope.envelopeItems[0].documentData;
      const pdfBuffer = await getStoredFile(documentData);

      const hasFormFields = await pdfHasFormFields(pdfBuffer);

      expect(hasFormFields).toBe(false);
    });

    test("should flatten form fields when creating a DOCUMENT envelope without formValues", async ({
      request,
    }) => {
      const { user, team } = await seedUser();
      const api = await apiSignInAs(user, team);

      const payload: TCreateEnvelopePayload = {
        type: EnvelopeType.DOCUMENT,
        title: "Document without Form Values",
        // No formValues - but form should still be flattened for DOCUMENT type
      };

      const formData = new FormData();

      formData.append("teamId", String(apiTeamId(api)));

      formData.append("payload", JSON.stringify(payload));
      formData.append(
        "files",
        new File([formFieldsPdf], "form-fields-test.pdf", { type: "application/pdf" }),
      );

      const res = await api.post("/api/files/envelope/create", {
        multipart: formData,
      });

      expect(res.ok()).toBeTruthy();
      expect(res.status()).toBe(200);

      const response = await apiReadUpload<{ id: string }>(res, "envelope create");

      const envelope = assertFound(
        await db.query.envelopes.findFirst({
          where: eq(envelopes.id, response.id),
          with: {
            envelopeItems: {
              with: {
                documentData: true,
              },
            },
          },
        }),
        "envelope",
      );

      // Get the PDF and verify form fields are flattened
      const documentData = envelope.envelopeItems[0].documentData;
      const pdfBuffer = await getStoredFile(documentData);

      const hasFormFields = await pdfHasFormFields(pdfBuffer);

      expect(hasFormFields).toBe(false);
    });
  });

  test.describe("Edge Cases", () => {
    test("should handle PDF without form fields gracefully", async ({ request }) => {
      const { user, team } = await seedUser();
      const api = await apiSignInAs(user, team);

      // Use a PDF without form fields
      const examplePdf = fs.readFileSync(
        path.join(import.meta.dirname, "../../../../../assets/example.pdf"),
      );

      const payload: TCreateEnvelopePayload = {
        type: EnvelopeType.DOCUMENT,
        title: "Document with No Form Fields",
        formValues: {
          nonexistent_field: "Some Value",
        },
      };

      const formData = new FormData();

      formData.append("teamId", String(apiTeamId(api)));

      formData.append("payload", JSON.stringify(payload));
      formData.append("files", new File([examplePdf], "example.pdf", { type: "application/pdf" }));

      const res = await api.post("/api/files/envelope/create", {
        multipart: formData,
      });

      // Should succeed even with formValues for non-existent fields
      expect(res.ok()).toBeTruthy();
      expect(res.status()).toBe(200);

      const response = await apiReadUpload<{ id: string }>(res, "envelope create");
      const envelope = assertFound(
        await db.query.envelopes.findFirst({
          where: eq(envelopes.id, response.id),
          with: {
            envelopeItems: {
              with: {
                documentData: true,
              },
            },
          },
        }),
        "envelope",
      );

      expect(envelope.formValues).toEqual({ nonexistent_field: "Some Value" });
    });

    test("should handle empty formValues object", async ({ request }) => {
      const { user, team } = await seedUser();
      const api = await apiSignInAs(user, team);

      const payload: TCreateEnvelopePayload = {
        type: EnvelopeType.DOCUMENT,
        title: "Document with Empty Form Values",
        formValues: {},
      };

      const formData = new FormData();

      formData.append("teamId", String(apiTeamId(api)));

      formData.append("payload", JSON.stringify(payload));
      formData.append(
        "files",
        new File([formFieldsPdf], "form-fields-test.pdf", { type: "application/pdf" }),
      );

      const res = await api.post("/api/files/envelope/create", {
        multipart: formData,
      });

      expect(res.ok()).toBeTruthy();
      expect(res.status()).toBe(200);

      const response = await apiReadUpload<{ id: string }>(res, "envelope create");
      const envelope = assertFound(
        await db.query.envelopes.findFirst({
          where: eq(envelopes.id, response.id),
          with: {
            envelopeItems: {
              with: {
                documentData: true,
              },
            },
          },
        }),
        "envelope",
      );

      // Form should still be flattened for DOCUMENT type
      const documentData = envelope.envelopeItems[0].documentData;
      const pdfBuffer = await getStoredFile(documentData);

      expect(await pdfHasFormFields(pdfBuffer)).toBe(false);
    });

    test("should handle partial formValues (only some fields)", async ({ request }) => {
      const { user, team } = await seedUser();
      const api = await apiSignInAs(user, team);

      const payload: TCreateEnvelopePayload = {
        type: EnvelopeType.DOCUMENT,
        title: "Document with Partial Form Values",
        formValues: {
          [FORM_FIELDS.TEXT_FIELD]: "Only this field",
          // Other fields not set
        },
      };

      const formData = new FormData();

      formData.append("teamId", String(apiTeamId(api)));

      formData.append("payload", JSON.stringify(payload));
      formData.append(
        "files",
        new File([formFieldsPdf], "form-fields-test.pdf", { type: "application/pdf" }),
      );

      const res = await api.post("/api/files/envelope/create", {
        multipart: formData,
      });

      expect(res.ok()).toBeTruthy();
      expect(res.status()).toBe(200);

      const response = await apiReadUpload<{ id: string }>(res, "envelope create");
      const envelope = assertFound(
        await db.query.envelopes.findFirst({
          where: eq(envelopes.id, response.id),
          with: {
            envelopeItems: {
              with: {
                documentData: true,
              },
            },
          },
        }),
        "envelope",
      );

      // Should store the partial formValues
      expect(envelope.formValues).toEqual({
        [FORM_FIELDS.TEXT_FIELD]: "Only this field",
      });

      // Form should still be flattened
      const documentData = envelope.envelopeItems[0].documentData;
      const pdfBuffer = await getStoredFile(documentData);

      expect(await pdfHasFormFields(pdfBuffer)).toBe(false);
    });
  });
});
