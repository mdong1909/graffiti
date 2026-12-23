import { describe, expect, it } from "vite-plus/test";

import { shouldHideAppFrame, shouldHideRecipientHeader } from "./layout-mode";

describe("shouldHideAppFrame", () => {
  it("hides the header on the document editor only", () => {
    expect(shouldHideAppFrame("/esignature/envelope_12/edit")).toBe(true);
    expect(shouldHideAppFrame("/esignature/envelope_12")).toBe(false);
    expect(shouldHideAppFrame("/esignature/envelope_12/logs")).toBe(false);
  });
});

describe("shouldHideRecipientHeader", () => {
  it("hides the header on the signing page but not on its sub-pages or the report page", () => {
    expect(shouldHideRecipientHeader("/sign/abc")).toBe(true);
    expect(shouldHideRecipientHeader("/sign/abc/complete")).toBe(false);
    expect(shouldHideRecipientHeader("/report/abc")).toBe(false);
  });
});
