import { describe, expect, it } from "vite-plus/test";

import { findUploadProblem } from "./find-upload-problem";

const file = (name: string, type: string, size = 1024) => ({ name, type, size });

describe("findUploadProblem", () => {
  it("takes PDFs, by type or by extension when the system gives no type", () => {
    expect(
      findUploadProblem([file("lease", "application/pdf"), file("ANNEX.PDF", "")], 5),
    ).toBeNull();
  });

  it("refuses the lot when one file, or a dropped folder, isn't a PDF", () => {
    expect(
      findUploadProblem([file("lease.pdf", "application/pdf"), file("photo.png", "image/png")], 5),
    ).toBe("Only PDF files are allowed");
    expect(findUploadProblem([file("Contracts", "")], 5)).toBe("Only PDF files are allowed");
  });

  it("refuses a file over the size limit", () => {
    expect(findUploadProblem([file("scan.pdf", "application/pdf", 6 * 1024 * 1024)], 5)).toBe(
      "File is larger than 5MB",
    );
  });
});
