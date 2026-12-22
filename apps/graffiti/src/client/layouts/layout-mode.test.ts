import { describe, expect, it } from "vite-plus/test";

import { getLayoutMode, shouldHideAppHeader, shouldHideRecipientHeader } from "./layout-mode";

describe("getLayoutMode", () => {
  it("uses the settings layout for account, team and admin settings", () => {
    expect(getLayoutMode("/settings/profile")).toBe("settings");
    expect(getLayoutMode("/admin/users/1")).toBe("settings");
    expect(getLayoutMode("/settings/members")).toBe("settings");
  });

  it("keeps the default layout for the documents pages and for look-alike paths", () => {
    expect(getLayoutMode("/esignature")).toBeNull();
    expect(getLayoutMode("/settingsx")).toBeNull();
  });
});

describe("shouldHideAppHeader", () => {
  it("hides the header on the document editor only", () => {
    expect(shouldHideAppHeader("/esignature/envelope_12/edit")).toBe(true);
    expect(shouldHideAppHeader("/esignature/envelope_12")).toBe(false);
    expect(shouldHideAppHeader("/esignature/envelope_12/logs")).toBe(false);
  });
});

describe("shouldHideRecipientHeader", () => {
  it("hides the header on the signing page but not on its sub-pages or the report page", () => {
    expect(shouldHideRecipientHeader("/sign/abc")).toBe(true);
    expect(shouldHideRecipientHeader("/sign/abc/complete")).toBe(false);
    expect(shouldHideRecipientHeader("/report/abc")).toBe(false);
  });
});
