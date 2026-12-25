import { describe, expect, it } from "vite-plus/test";

import { shouldHideAppFrame, shouldHideRecipientHeader } from "./layout-mode";

describe("shouldHideAppFrame", () => {
  it("hides the header on the document editor only", () => {
    expect(shouldHideAppFrame("/files/file_12/edit")).toBe(true);
    expect(shouldHideAppFrame("/files")).toBe(false);
    expect(shouldHideAppFrame("/files/file_12")).toBe(false);
  });
});

describe("shouldHideRecipientHeader", () => {
  it("hides the header on the signing page but not on its sub-pages", () => {
    expect(shouldHideRecipientHeader("/sign/abc")).toBe(true);
    expect(shouldHideRecipientHeader("/sign/abc/complete")).toBe(false);
  });
});
