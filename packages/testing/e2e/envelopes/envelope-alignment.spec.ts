import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { envelopes, fields, signatures, users } from "@db/schema/index";
import { seedAlignmentTestDocument } from "@db/seed/initial-seed";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { isBase64Image } from "@graffiti/shared/constants/signatures.ts";
import {
  DocumentStatus,
  EnvelopeType,
  FieldType,
  RecipientRole,
} from "@graffiti/shared/records/enums.ts";
import type { TCreateEnvelopePayload } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { getEnvelopeItemPdfUrl } from "@graffiti/shared/utils/envelope-download.ts";
import { createCanvas } from "@napi-rs/canvas";
import { and, eq, or } from "drizzle-orm";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import pixelMatch from "pixelmatch";
import { PNG } from "pngjs";

import { ALIGNMENT_TEST_FIELDS } from "../../constants/field-alignment-pdf";
import { FIELD_META_TEST_FIELDS } from "../../constants/field-meta-pdf";
import {
  apiDistributeEnvelopeRaw,
  apiReadUpload,
  apiSignInAs,
  apiTeamId,
} from "../fixtures/api-seeds";
import { getAppUrl } from "../fixtures/app-url";
import { apiSignin } from "../fixtures/authentication";
import type { TestInfo } from "../fixtures/test";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel", timeout: 60_000 });

/**
 * DON'T COMMIT THIS WITHOUT THE "SKIP" COMMAND.
 */
test.skip("seed alignment test document", async ({ page }) => {
  const user = assertFound(
    await db.query.users.findFirst({
      where: eq(users.email, "example@graffiti.test"),
      with: {
        teamMembers: true,
      },
    }),
    "user",
  );

  const userId = user.id;
  const teamId = user.teamMembers[0].teamId;

  await seedAlignmentTestDocument({
    userId,
    teamId,
    recipientName: user.name || "",
    recipientEmail: user.email,
    insertFields: false,
    status: DocumentStatus.DRAFT,
  });
});

test("field placement visual regression", async ({ page, request }, testInfo) => {
  const { user, team } = await seedUser();

  const api = await apiSignInAs(user, team);

  // Step 1: Create initial envelope directly (with first envelope item)
  const alignmentPdf = fs.readFileSync(
    path.join(import.meta.dirname, "../../../../assets/field-font-alignment.pdf"),
  );

  const fieldMetaPdf = fs.readFileSync(
    path.join(import.meta.dirname, "../../../../assets/field-meta.pdf"),
  );

  const formData = new FormData();

  formData.append("teamId", String(apiTeamId(api)));

  const fieldMetaFields = FIELD_META_TEST_FIELDS.map(
    ({ customText: _customText, signature: _signature, ...field }) => ({
      identifier: "field-meta",
      ...field,
    }),
  );

  const alignmentFields = ALIGNMENT_TEST_FIELDS.map(
    ({ customText: _customText, signature: _signature, ...field }) => ({
      identifier: "alignment-pdf",
      ...field,
    }),
  );

  const createEnvelopePayload: TCreateEnvelopePayload = {
    type: EnvelopeType.DOCUMENT,
    title: "Envelope Full Field Test",
    recipients: [
      {
        email: user.email,
        name: user.name || "",
        role: RecipientRole.SIGNER,
        fields: [...fieldMetaFields, ...alignmentFields],
      },
    ],
  };

  formData.append("payload", JSON.stringify(createEnvelopePayload));

  formData.append("files", new File([alignmentPdf], "alignment-pdf", { type: "application/pdf" }));
  formData.append("files", new File([fieldMetaPdf], "field-meta", { type: "application/pdf" }));

  const createEnvelopeRequest = await api.post("/api/files/envelope/create", {
    multipart: formData,
  });

  expect(createEnvelopeRequest.ok()).toBeTruthy();
  expect(createEnvelopeRequest.status()).toBe(200);

  const { id: createdEnvelopeId } = await apiReadUpload<{ id: string }>(
    createEnvelopeRequest,
    "envelope create",
  );

  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, createdEnvelopeId),
      with: {
        recipients: true,
        envelopeItems: true,
      },
    }),
    "envelope",
  );

  const recipientId = envelope.recipients[0].id;
  const alignmentItem = envelope.envelopeItems.find((item: { order: number }) => item.order === 1);
  const fieldMetaItem = envelope.envelopeItems.find((item: { order: number }) => item.order === 2);

  expect(recipientId).toBeDefined();
  expect(alignmentItem).toBeDefined();
  expect(fieldMetaItem).toBeDefined();

  if (!alignmentItem || !fieldMetaItem) {
    throw new Error("Envelope items not found");
  }

  const distributeEnvelopeRequest = await apiDistributeEnvelopeRaw(api, envelope.id);

  expect(distributeEnvelopeRequest.ok, JSON.stringify(distributeEnvelopeRequest)).toBeTruthy();

  const uninsertedFields = await db.query.fields.findMany({
    where: and(
      eq(fields.envelopeId, envelope.id),
      or(
        eq(fields.inserted, false),
        // Include email fields because they are automatically inserted during envelope distribution.
        // We need to extract it to override their values for accurate comparison in tests.
        eq(fields.type, FieldType.EMAIL),
      ),
    ),
    with: {
      envelopeItem: {
        columns: {
          title: true,
        },
      },
    },
  });

  await Promise.all(
    uninsertedFields.map(async (field) => {
      let foundField = ALIGNMENT_TEST_FIELDS.find(
        (f) =>
          field.page === f.page &&
          field.envelopeItem.title === "alignment-pdf" &&
          Number(field.positionX).toFixed(2) === f.positionX.toFixed(2) &&
          Number(field.positionY).toFixed(2) === f.positionY.toFixed(2) &&
          Number(field.width).toFixed(2) === f.width.toFixed(2) &&
          Number(field.height).toFixed(2) === f.height.toFixed(2),
      );

      if (!foundField) {
        foundField = FIELD_META_TEST_FIELDS.find(
          (f) =>
            field.page === f.page &&
            field.envelopeItem.title === "field-meta" &&
            Number(field.positionX).toFixed(2) === f.positionX.toFixed(2) &&
            Number(field.positionY).toFixed(2) === f.positionY.toFixed(2) &&
            Number(field.width).toFixed(2) === f.width.toFixed(2) &&
            Number(field.height).toFixed(2) === f.height.toFixed(2),
        );
      }

      if (!foundField) {
        throw new Error("Field not found");
      }

      await db
        .update(fields)
        .set({
          // A checkbox with nothing ticked is not inserted, as when signing. Inserted, it would
          // break the checkbox rules which are checked when the recipient completes.
          inserted: field.type !== FieldType.CHECKBOX || Boolean(foundField.customText),
          customText: foundField.customText,
        })
        .where(eq(fields.id, field.id));

      if (foundField.signature) {
        await db.insert(signatures).values({
          fieldId: field.id,
          recipientId: envelope.recipients[0].id,
          signatureImageAsBase64: isBase64Image(foundField.signature) ? foundField.signature : null,
          typedSignature: isBase64Image(foundField.signature) ? null : foundField.signature,
        });
      }
    }),
  );

  // Override email fields with test values after distribution.
  // Email fields are auto-inserted with the signer's email during distribution,
  // so we override customText directly to test with specific values.
  const emailFields = await db.query.fields.findMany({
    where: and(eq(fields.envelopeId, envelope.id), eq(fields.type, FieldType.EMAIL)),
    with: {
      envelopeItem: {
        columns: {
          title: true,
        },
      },
    },
  });

  await Promise.all(
    emailFields.map(async (field) => {
      const testFields =
        field.envelopeItem.title === "alignment-pdf"
          ? ALIGNMENT_TEST_FIELDS
          : FIELD_META_TEST_FIELDS;

      const foundField = testFields.find(
        (f) =>
          f.type === FieldType.EMAIL &&
          field.page === f.page &&
          Number(field.positionX).toFixed(2) === f.positionX.toFixed(2) &&
          Number(field.positionY).toFixed(2) === f.positionY.toFixed(2),
      );

      if (foundField) {
        await db
          .update(fields)
          .set({
            customText: foundField.customText,
          })
          .where(eq(fields.id, field.id));
      }
    }),
  );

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
  }).toPass({
    timeout: 10_000,
  });

  const completedDocument = assertFound(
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

  const storedImages = fs.readdirSync(path.join(import.meta.dirname, "../../visual-regression"));

  await Promise.all(
    completedDocument.envelopeItems.map(async (item) => {
      const documentUrl = getEnvelopeItemPdfUrl({
        type: "download",
        envelopeItem: item,
        token: recipientToken,
        version: "signed",
      });

      const pdfData = await fetch(new URL(documentUrl, getAppUrl())).then(
        async (res) => await res.arrayBuffer(),
      );

      const loadedImages = storedImages
        .filter((image) => image.includes(item.title))
        .map((image) =>
          fs.readFileSync(path.join(import.meta.dirname, "../../visual-regression", image)),
        );

      await compareSignedPdfWithImages({
        id: item.title.replaceAll(" ", "-").toLowerCase(),
        pdfData: new Uint8Array(pdfData),
        images: loadedImages,
        testInfo,
      });
    }),
  );
});

/**
 * Used to download the envelope images when updating the visual regression test.
 *
 * DON'T COMMIT THIS WITHOUT THE "SKIP" COMMAND.
 */
test.skip("download envelope images", async ({ page, request }) => {
  const { user, team } = await seedUser();

  const api = await apiSignInAs(user, team);

  const envelope = await seedAlignmentTestDocument({
    userId: user.id,
    teamId: team.id,
    recipientName: user.name || "",
    recipientEmail: user.email,
    insertFields: true,
    status: DocumentStatus.DRAFT,
  });

  const distributeEnvelopeRequest = await apiDistributeEnvelopeRaw(api, envelope.id);

  expect(distributeEnvelopeRequest.ok, JSON.stringify(distributeEnvelopeRequest)).toBeTruthy();

  // Override email fields with test values after distribution.
  const emailFields = await db.query.fields.findMany({
    where: and(eq(fields.envelopeId, envelope.id), eq(fields.type, FieldType.EMAIL)),
    with: {
      envelopeItem: {
        columns: {
          title: true,
        },
      },
    },
  });

  await Promise.all(
    emailFields.map(async (field) => {
      const testFields =
        field.envelopeItem.title === "alignment-pdf"
          ? ALIGNMENT_TEST_FIELDS
          : FIELD_META_TEST_FIELDS;

      const foundField = testFields.find(
        (f) =>
          f.type === FieldType.EMAIL &&
          field.page === f.page &&
          Number(field.positionX).toFixed(2) === f.positionX.toFixed(2) &&
          Number(field.positionY).toFixed(2) === f.positionY.toFixed(2),
      );

      if (foundField) {
        await db
          .update(fields)
          .set({
            customText: foundField.customText,
          })
          .where(eq(fields.id, field.id));
      }
    }),
  );

  const token = envelope.recipients[0].token;

  const signUrl = `/sign/${token}`;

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
  }).toPass({
    timeout: 10_000,
  });

  const completedDocument = assertFound(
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

  await Promise.all(
    completedDocument.envelopeItems.map(async (item) => {
      const documentUrl = getEnvelopeItemPdfUrl({
        type: "download",
        envelopeItem: item,
        token,
        version: "signed",
      });

      const pdfData = await fetch(new URL(documentUrl, getAppUrl())).then(
        async (res) => await res.arrayBuffer(),
      );

      const pdfImages = await renderPdfToImage(new Uint8Array(pdfData));

      for (const [index, { image }] of pdfImages.entries()) {
        fs.writeFileSync(
          path.join(import.meta.dirname, "../../visual-regression", `${item.title}-${index}.png`),
          new Uint8Array(image),
        );
      }
    }),
  );
});

async function renderPdfToImage(pdfBytes: Uint8Array) {
  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes });
  const pdf = await loadingTask.promise;

  // Increase for higher resolution
  const scale = 4;

  return await Promise.all(
    Array.from({ length: pdf.numPages }, async (_, index) => {
      const page = await pdf.getPage(index + 1);

      const viewport = page.getViewport({ scale });

      const canvas = createCanvas(viewport.width, viewport.height);
      const canvasContext = canvas.getContext("2d");
      canvasContext.imageSmoothingEnabled = false;

      await page.render({
        // @ts-expect-error @napi-rs/canvas satisfies runtime requirements for pdfjs
        canvas,
        // @ts-expect-error @napi-rs/canvas satisfies runtime requirements for pdfjs
        canvasContext,
        viewport,
      }).promise;

      return {
        image: await canvas.encode("png"),

        // Rounded down because the certificate page somehow gives dimensions with decimals
        width: Math.floor(viewport.width),
        height: Math.floor(viewport.height),
      };
    }),
  );
}

type CompareSignedPdfWithImagesOptions = {
  id: string;
  pdfData: Uint8Array;
  images: Array<Buffer>;
  testInfo: TestInfo;
};

const compareSignedPdfWithImages = async ({
  id,
  pdfData,
  images,
  testInfo,
}: CompareSignedPdfWithImagesOptions) => {
  const renderedImages = await renderPdfToImage(pdfData);

  const blankCertificateFile = fs.readFileSync(
    path.join(import.meta.dirname, "../../visual-regression/blank-certificate.png"),
  );
  const blankCertificateImage = PNG.sync.read(blankCertificateFile).data;

  for (const [index, { image, width, height }] of renderedImages.entries()) {
    const isCertificate = index === renderedImages.length - 1;

    const diff = new PNG({ width, height });

    const storedImage = PNG.sync.read(images[index]).data;

    const newImage = PNG.sync.read(image).data;

    const oldImage = isCertificate ? blankCertificateImage : storedImage;

    const comparison = pixelMatch(
      new Uint8Array(oldImage),
      new Uint8Array(newImage),
      diff.data,
      width,
      height,
      {
        threshold: 0.25,
        // includeAA: true, // This allows stricter testing.
      },
    );
    console.log(`${id}-${index}: ${comparison}`);

    const diffFilePath = path.join(testInfo.outputPath(), `${id}-${index}-diff.png`);
    const oldFilePath = path.join(testInfo.outputPath(), `${id}-${index}-old.png`);
    const newFilePath = path.join(testInfo.outputPath(), `${id}-${index}-new.png`);

    fs.writeFileSync(diffFilePath, new Uint8Array(PNG.sync.write(diff)));
    fs.writeFileSync(oldFilePath, new Uint8Array(images[index]));
    fs.writeFileSync(newFilePath, new Uint8Array(image));

    if (isCertificate) {
      // Expect the certificate to NOT be blank. Since the storedImage is blank.
      expect.soft(comparison).toBeGreaterThan(20_000);
    } else {
      expect.soft(comparison).toBeLessThan(2);
    }
  }
};
