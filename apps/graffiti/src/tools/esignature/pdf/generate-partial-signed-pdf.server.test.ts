import { readFileSync } from "node:fs";
import path from "node:path";

import { setPdfFontSource } from "@graffiti/server/pdf/fonts.ts";
import { testFontSource } from "@graffiti/server/pdf/test-font-source.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import { PDF } from "@libpdf/core";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import type { FieldWithSignature } from "../../../../db/types";
import { generatePartialSignedPdf } from "./generate-partial-signed-pdf.server";

beforeAll(() => {
  setPdfFontSource(testFontSource);
});

const examplePdf = readFileSync(
  path.join(import.meta.dirname, "../../../../../../assets/example.pdf"),
);

const answer: FieldWithSignature = {
  id: "field_1",
  envelopeId: "envelope_1",
  envelopeItemId: "envelope_item_1",
  recipientId: 1,
  type: FieldType.TEXT,
  page: 1,
  positionX: "10",
  positionY: "10",
  width: "30",
  height: "20",
  customText: "Agreed",
  inserted: true,
  fieldMeta: null,
};

describe("generatePartialSignedPdf", () => {
  it("draws the answered fields onto the page", async () => {
    const output = await generatePartialSignedPdf({
      pdfData: examplePdf,
      fields: [answer],
    });

    // The overlay is added as a new XObject, so the file must grow and must
    // still be a valid single page PDF.
    expect(output.byteLength).toBeGreaterThan(examplePdf.byteLength);

    const pdf = await PDF.load(output);

    expect(pdf.getPageCount()).toBe(1);
  });
});
