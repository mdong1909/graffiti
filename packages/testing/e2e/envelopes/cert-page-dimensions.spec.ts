import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { envelopes, fields, signatures } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import {
  DocumentStatus,
  EnvelopeType,
  FieldType,
  RecipientRole,
} from "@graffiti/shared/records/enums.ts";
import type { TCreateEnvelopePayload } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { getEnvelopeItemPdfUrl } from "@graffiti/shared/utils/envelope-download.ts";
import { and, eq } from "drizzle-orm";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";

import {
  apiDistributeEnvelopeRaw,
  apiReadUpload,
  apiSignInAs,
  apiTeamId,
} from "../fixtures/api-seeds";
import { getAppUrl } from "../fixtures/app-url";
import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";
import type { APIRequestContext, Page } from "../fixtures/test";

test.describe.configure({ mode: "parallel", timeout: 60_000 });

const signAndVerifyPageDimensions = async ({
  page,
  request,
  pdfFile,
  identifier,
  title,
  expectedWidth,
  expectedHeight,
}: {
  page: Page;
  request: APIRequestContext;
  pdfFile: string;
  identifier: string;
  title: string;
  expectedWidth: number;
  expectedHeight: number;
}) => {
  const { user, team } = await seedUser();

  const api = await apiSignInAs(user, team);

  const pdfBuffer = fs.readFileSync(
    path.join(import.meta.dirname, `../../../../assets/${pdfFile}`),
  );

  const formData = new FormData();

  formData.append("teamId", String(apiTeamId(api)));

  const createEnvelopePayload: TCreateEnvelopePayload = {
    type: EnvelopeType.DOCUMENT,
    title,
    recipients: [
      {
        email: user.email,
        name: user.name || "",
        role: RecipientRole.SIGNER,
        fields: [
          {
            identifier,
            type: FieldType.SIGNATURE,
            fieldMeta: { type: "signature" },
            page: 1,
            positionX: 10,
            positionY: 10,
            width: 40,
            height: 10,
          },
        ],
      },
    ],
  };

  formData.append("payload", JSON.stringify(createEnvelopePayload));
  formData.append("files", new File([pdfBuffer], identifier, { type: "application/pdf" }));

  const createResponse = await api.post("/api/files/envelope/create", {
    multipart: formData,
  });

  expect(createResponse.ok()).toBeTruthy();

  const { id: envelopeId } = await apiReadUpload<{ id: string }>(createResponse, "envelope create");

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
      with: {
        recipients: true,
      },
    }),
    "envelope",
  );

  const distributeResponse = await apiDistributeEnvelopeRaw(api, envelope.id);

  expect(distributeResponse.ok, JSON.stringify(distributeResponse)).toBeTruthy();

  // Pre-insert all fields directly so we can skip the UI field interaction.
  const uninsertedFields = await db.query.fields.findMany({
    where: and(eq(fields.envelopeId, envelope.id), eq(fields.inserted, false)),
  });

  for (const field of uninsertedFields) {
    await db
      .update(fields)
      .set({
        inserted: true,
      })
      .where(eq(fields.id, field.id));

    await db.insert(signatures).values({
      fieldId: field.id,
      recipientId: envelope.recipients[0].id,
      typedSignature: "Test Signature",
    });
  }

  const recipientToken = envelope.recipients[0].token;
  const signUrl = `/sign/${recipientToken}`;

  await apiSignin({
    page,
    email: user.email,
    redirectPath: signUrl,
  });

  await expect(page.getByRole("heading", { name: "Sign Document" })).toBeVisible();

  await page.getByRole("button", { name: "Complete" }).click();
  await page.getByRole("button", { name: "Sign" }).click();
  await page.waitForURL(`${signUrl}/complete`);

  await expect(async () => {
    const { status } = assertFound(
      await db.query.envelopes.findFirst({
        where: eq(envelopes.id, envelope.id),
      }),
      "envelope",
    );

    expect(status).toBe(DocumentStatus.COMPLETED);
  }).toPass({ timeout: 10_000 });

  const completedEnvelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelope.id),
      with: {
        envelopeItems: {
          orderBy: (items, { asc }) => asc(items.order),
          with: {
            documentData: true,
          },
        },
      },
    }),
    "envelope",
  );

  for (const item of completedEnvelope.envelopeItems) {
    const documentUrl = getEnvelopeItemPdfUrl({
      type: "download",
      envelopeItem: item,
      token: recipientToken,
      version: "signed",
    });

    const pdfData = await fetch(new URL(documentUrl, getAppUrl())).then(
      async (res) => await res.arrayBuffer(),
    );
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(pdfData) });
    const pdf = await loadingTask.promise;

    expect(pdf.numPages).toBeGreaterThan(1);

    for (let i = 1; i <= pdf.numPages; i++) {
      const pdfPage = await pdf.getPage(i);
      const viewport = pdfPage.getViewport({ scale: 1 });

      expect(Math.round(viewport.width)).toBe(expectedWidth);
      expect(Math.round(viewport.height)).toBe(expectedHeight);
    }
  }
};

test("cert and audit log pages match letter page dimensions", async ({ page, request }) => {
  await signAndVerifyPageDimensions({
    page,
    request,
    pdfFile: "letter-size.pdf",
    identifier: "letter-doc",
    title: "Letter Size Dimension Test",
    expectedWidth: 612,
    expectedHeight: 792,
  });
});

test("cert and audit log pages match A4 page dimensions", async ({ page, request }) => {
  await signAndVerifyPageDimensions({
    page,
    request,
    pdfFile: "a4-size.pdf",
    identifier: "a4-doc",
    title: "A4 Size Dimension Test",
    expectedWidth: 595,
    expectedHeight: 842,
  });
});

test("cert and audit log pages match tabloid landscape page dimensions", async ({
  page,
  request,
}) => {
  await signAndVerifyPageDimensions({
    page,
    request,
    pdfFile: "tabloid-landscape.pdf",
    identifier: "tabloid-doc",
    title: "Tabloid Landscape Dimension Test",
    expectedWidth: 1224,
    expectedHeight: 792,
  });
});
