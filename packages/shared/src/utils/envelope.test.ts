import { describe, expect, it } from "vite-plus/test";

import { getCopiedEnvelopeItemTitle, removePdfExtension } from "./envelope.ts";

describe("removePdfExtension", () => {
  it("removes a single trailing .pdf extension regardless of case", () => {
    expect(removePdfExtension("Contract.pdf")).toBe("Contract");
    expect(removePdfExtension("Contract.PDF")).toBe("Contract");
    expect(removePdfExtension("Contract.Pdf")).toBe("Contract");
    expect(removePdfExtension("Contract.pdf.pdf")).toBe("Contract.pdf");
  });

  it("leaves non-pdf names unchanged", () => {
    expect(removePdfExtension("Contract")).toBe("Contract");
    expect(removePdfExtension("Contract.pdf.bak")).toBe("Contract.pdf.bak");
    expect(removePdfExtension(".pdf")).toBe("");
  });
});

describe("getCopiedEnvelopeItemTitle", () => {
  it("uses a trimmed custom title as given without stripping .pdf again", () => {
    expect(
      getCopiedEnvelopeItemTitle({
        customTitle: "  Contract.pdf  ",
        itemTitle: "PDF Title.pdf",
        envelopeTitle: "Envelope Title",
      }),
    ).toBe("Contract.pdf");
  });

  it("falls back to the PDF's title without its .pdf extension", () => {
    expect(
      getCopiedEnvelopeItemTitle({
        customTitle: "   ",
        itemTitle: "PDF Title.PDF",
        envelopeTitle: "Envelope Title",
      }),
    ).toBe("PDF Title");
  });

  it("falls back to the envelope title when the PDF's title is only an extension", () => {
    expect(
      getCopiedEnvelopeItemTitle({
        itemTitle: ".pdf",
        envelopeTitle: "Agency Agreement.PDF",
      }),
    ).toBe("Agency Agreement");
  });

  it("returns the raw envelope title rather than an empty string as last resort", () => {
    expect(
      getCopiedEnvelopeItemTitle({
        itemTitle: ".pdf",
        envelopeTitle: ".pdf",
      }),
    ).toBe(".pdf");
  });
});
