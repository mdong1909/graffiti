import { PDF, PdfArray, PdfDict, PdfNumber } from "@libpdf/core";
import { describe, expect, it } from "vite-plus/test";

import { prepareBid } from "./prepare-bid";

describe("prepareBid", () => {
  it("leaves signed originals intact and refuses a merge that would break a signature", async () => {
    const pdf = PDF.create();
    pdf.addPage();
    const attachment = new File([new Uint8Array(await pdf.save())], "attachment.pdf");
    pdf.getCatalog().set(
      "Perms",
      PdfDict.of({
        DocMDP: pdf.register(PdfDict.of({ ByteRange: new PdfArray([PdfNumber.of(0)]) })),
      }),
    );
    const signed = new File([new Uint8Array(await pdf.save())], "signed.pdf");
    expect(await prepareBid([signed])).toBe(signed);
    expect(await prepareBid([attachment, signed])).toMatch(
      /signed.pdf would invalidate its digital signature/,
    );
  });

  it("rejects the whole selection if any file is not a PDF", async () => {
    const price = new File(["%PDF-1.7"], "price.pdf");
    expect(await prepareBid([price, new File(["not a pdf"], "terms.pdf")])).toBe(
      "Only PDFs can be sent",
    );
  });
});
