import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { isBase64Image } from "@graffiti/shared/constants/signatures.ts";
import { FieldType, RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { Field } from "@graffiti/shared/records/rows.ts";
import { ALIGNMENT_TEST_FIELDS } from "@graffiti/testing/constants/field-alignment-pdf";
import type { FieldTestData } from "@graffiti/testing/constants/field-alignment-pdf";
import { FIELD_META_TEST_FIELDS } from "@graffiti/testing/constants/field-meta-pdf";
import { OVERFLOW_TEST_FIELDS } from "@graffiti/testing/constants/field-overflow-pdf";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { eq } from "drizzle-orm";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import pixelMatch from "pixelmatch";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { fields, recipients, signatures } from "../../../../db/schema/index";
import { repoPath } from "../../../../db/seed/repo-path";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { createTestDb } from "../../../../db/testing/test-db";
import { jobs } from "../../../server/jobs/client";
import { runJobsInProcess } from "../../../server/jobs/run-jobs-in-process";
import { findFields } from "../testing/editor-document.server";
import {
  readEnvelopePdf,
  sealInProcess,
  uploadDocument,
} from "../testing/uploaded-document.server";

const BASELINES = repoPath("packages/testing/visual-regression");

/** Where the pages that no longer match are written, to compare by eye and copy over the baselines when they are right. */
const DIFFERENCES = path.join(import.meta.dirname, "../../../../node_modules/.cache/drawn-fields");

/** The scale the baselines are drawn at. */
const SCALE = 2;

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess();
  sealInProcess();
});

afterAll(async () => {
  await testDb.dispose();
});

const isAt = (field: Field, { page, positionX, positionY }: FieldTestData) =>
  field.page === page &&
  Number(field.positionX).toFixed(2) === positionX.toFixed(2) &&
  Number(field.positionY).toFixed(2) === positionY.toFixed(2);

/** Uploads `asset` with its fields, fills each with its test value and seals it. */
const sealWithValues = async (asset: string, testFields: ReadonlyArray<FieldTestData>) => {
  const { user, team } = await seedUser();
  const envelopeId = await uploadDocument({ userId: user.id, estateId: team.id }, asset, {
    recipients: [
      {
        email: seedTestEmail(),
        name: user.name ?? "",
        role: RecipientRole.SIGNER,
        fields: testFields.map(
          ({ customText: _customText, signature: _signature, ...field }) => field,
        ),
      },
    ],
  });

  for (const field of await findFields(envelopeId)) {
    const { customText, signature } = assertFound(
      testFields.find((testField) => isAt(field, testField)),
      "test field",
    );

    await db
      .update(fields)
      .set({
        // A checkbox with nothing ticked is not inserted, as when signing.
        inserted: field.type !== FieldType.CHECKBOX || Boolean(customText),
        customText,
      })
      .where(eq(fields.id, field.id));

    if (signature) {
      await db.insert(signatures).values({
        fieldId: field.id,
        recipientId: field.recipientId,
        signatureImageAsBase64: isBase64Image(signature) ? signature : null,
        typedSignature: isBase64Image(signature) ? null : signature,
      });
    }
  }

  await db
    .update(recipients)
    .set({
      signingStatus: SigningStatus.SIGNED,
    })
    .where(eq(recipients.envelopeId, envelopeId));

  await jobs.triggerJob({
    name: "internal.seal-document",
    payload: {
      envelopeId,
    },
  });

  return await readEnvelopePdf(envelopeId);
};

const drawPage = async (page: pdfjs.PDFPageProxy) => {
  const viewport = page.getViewport({ scale: SCALE });
  const canvas = createCanvas(viewport.width, viewport.height);
  const context = canvas.getContext("2d");

  context.imageSmoothingEnabled = false;

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- @napi-rs/canvas implements what pdf.js draws on, but is typed apart from the DOM canvas.
  await page.render({ canvasContext: context as never, viewport, canvas: canvas as never }).promise;

  return canvas;
};

const readBaseline = async (name: string) => {
  const image = await loadImage(readFileSync(path.join(BASELINES, name)));
  const context = createCanvas(image.width, image.height).getContext("2d");

  context.drawImage(image, 0, 0);

  return context.getImageData(0, 0, image.width, image.height);
};

/** How many pixels of each page differ from its baseline. */
const compareWithBaselines = async (pdf: Uint8Array, title: string, pageCount: number) => {
  const document = await pdfjs.getDocument({ data: pdf }).promise;
  const differences: Array<number> = [];

  for (let index = 0; index < pageCount; index += 1) {
    const name = `${title}-${index}.png`;
    const canvas = await drawPage(await document.getPage(index + 1));
    const { width, height, data } = await readBaseline(name);
    const drawn = canvas.getContext("2d").getImageData(0, 0, width, height);
    const difference = pixelMatch(data, drawn.data, undefined, width, height, {
      threshold: 0.25,
    });

    if (difference > 0) {
      mkdirSync(DIFFERENCES, { recursive: true });
      writeFileSync(path.join(DIFFERENCES, name), await canvas.encode("png"));
    }

    differences.push(difference);
  }

  return differences;
};

describe("the fields drawn into a sealed PDF", () => {
  it.each([
    {
      title: "alignment-pdf",
      asset: "field-font-alignment.pdf",
      testFields: ALIGNMENT_TEST_FIELDS,
      pageCount: 3,
    },
    {
      title: "field-meta-pdf",
      asset: "field-meta.pdf",
      testFields: FIELD_META_TEST_FIELDS,
      pageCount: 7,
    },
    {
      title: "field-overflow",
      asset: "field-overflow.pdf",
      testFields: OVERFLOW_TEST_FIELDS,
      pageCount: 4,
    },
  ])("look as they did in $title", async ({ title, asset, testFields, pageCount }) => {
    const pdf = await sealWithValues(asset, testFields);
    const differences = await compareWithBaselines(pdf, title, pageCount);

    // A pixel or two can differ between machines.
    expect(Math.max(...differences)).toBeLessThan(2);
  });
});
