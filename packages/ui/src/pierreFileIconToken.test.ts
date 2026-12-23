import { describe, expect, it } from "vite-plus/test";

import { pierreFileIconToken } from "./pierreFileIconToken.ts";

describe("pierreFileIconToken", () => {
  it("reads the last extension, in any case and from a path", () => {
    expect(pierreFileIconToken("clients/Contract.v2.PDF")).toBe("pdf");
    expect(pierreFileIconToken("backup.tar.gz")).toBe("zip");
  });

  it("gives older and sibling extensions their format's icon", () => {
    expect(pierreFileIconToken("letter.doc")).toBe("docx");
    expect(pierreFileIconToken("photo.jpeg")).toBe("jpg");
  });

  it("gives the blank page to code and to names without an extension", () => {
    expect(pierreFileIconToken("Button.tsx")).toBe("default");
    expect(pierreFileIconToken("pdf")).toBe("default");
    expect(pierreFileIconToken("files.zip/notes")).toBe("default");
  });
});
