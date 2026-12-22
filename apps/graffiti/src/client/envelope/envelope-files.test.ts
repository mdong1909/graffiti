import { describe, expect, it } from "vite-plus/test";

import { parseContentDispositionFilename } from "./envelope-files";

describe("parseContentDispositionFilename", () => {
  it("decodes the RFC 5987 file name the PDF routes send", () => {
    expect(
      parseContentDispositionFilename(
        `attachment; filename*=UTF-8''${encodeURIComponent("Vertrag – Q1 - Certificate.pdf")}`,
      ),
    ).toBe("Vertrag – Q1 - Certificate.pdf");
  });

  it("falls back to a plain file name, and to null without one", () => {
    expect(parseContentDispositionFilename('attachment; filename="report.pdf"')).toBe("report.pdf");
    expect(parseContentDispositionFilename("attachment")).toBeNull();
    expect(parseContentDispositionFilename(null)).toBeNull();
  });
});
