import { readFileSync } from "node:fs";
import path from "node:path";

import { setPdfFontSource } from "@graffiti/server/pdf/fonts.ts";
import { testFontSource } from "@graffiti/server/pdf/test-font-source.ts";
import {
  EnvelopeContentShapeType,
  EnvelopeContentType,
  ZEnvelopeContentMetaSchema,
} from "@graffiti/shared/types/envelope-content-meta.ts";
import { PDF } from "@libpdf/core";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import { generatePartialSignedPdf } from "./generate-partial-signed-pdf.server";

beforeAll(() => {
  setPdfFontSource(testFontSource);
});

const examplePdf = readFileSync(
  path.join(import.meta.dirname, "../../../../../../assets/example.pdf"),
);

const rectangle = {
  id: "envelope_content_rect",
  envelopeId: "envelope_1",
  envelopeItemId: "envelope_item_1",
  dataContentId: null,
  contentMeta: ZEnvelopeContentMetaSchema.parse({
    type: EnvelopeContentType.SHAPE,
    shape: EnvelopeContentShapeType.RECTANGLE,
    page: 1,
    rotation: 0,
    positionX: 10,
    positionY: 10,
    width: 30,
    height: 20,
    fillColor: "#ff0000",
    fillOpacity: 1,
  }),
};

describe("generatePartialSignedPdf", () => {
  it("draws the contents onto the page", async () => {
    const output = await generatePartialSignedPdf({
      pdfData: examplePdf,
      fields: [],
      contents: [rectangle],
    });

    // The overlay is added as a new XObject, so the file must grow and must
    // still be a valid single page PDF.
    expect(output.byteLength).toBeGreaterThan(examplePdf.byteLength);

    const pdf = await PDF.load(output);

    expect(pdf.getPageCount()).toBe(1);
  });
});
