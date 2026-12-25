import { describe, expect, it } from "vite-plus/test";

import { getPageRedirect, getSection } from "./sections";

describe("getSection", () => {
  it("guards the admin tree as admin, and only that tree", () => {
    expect(getSection("/admin")).toBe("admin");
    expect(getSection("/admin/users/12")).toBe("admin");
    expect(getSection("/administrator")).toBe("public");
  });

  it("guards settings and every page of a tool, and no look-alike path", () => {
    expect(getSection("/settings/profile")).toBe("authenticated");
    expect(getSection("/esignature/envelope_1/edit")).toBe("authenticated");
    expect(getSection("/")).toBe("authenticated");
    expect(getSection("/files/file_1/edit")).toBe("authenticated");
    expect(getSection("/esignatures")).toBe("public");
  });

  it("leaves sign-in, signing and share pages public", () => {
    expect(getSection("/signin")).toBe("public");
    expect(getSection("/sign/abc123")).toBe("public");
    expect(getSection("/share/xyz")).toBe("public");
    expect(getSection("/team/invite/tok")).toBe("public");
    expect(getSection("/team/verify/email/tok")).toBe("public");
  });
});

describe("getPageRedirect", () => {
  it("sends a page's old address to where it is now", () => {
    expect(getPageRedirect("/feed")).toBe("/");
    expect(getPageRedirect("/esignature")).toBe("/files");
    expect(getPageRedirect("/settings/profile")).toBe("/settings");
    expect(getPageRedirect("/settings/security/")).toBe("/settings#security");
    expect(getPageRedirect("/settings/members")).toBe("/settings/team#members");
  });

  it("leaves pages that never moved alone", () => {
    expect(getPageRedirect("/files")).toBeNull();
    expect(getPageRedirect("/files/file_1/edit")).toBeNull();
    expect(getPageRedirect("/settings")).toBeNull();
    expect(getPageRedirect("/settings/team")).toBeNull();
    expect(getPageRedirect("/settings/security/passkeys")).toBeNull();
    expect(getPageRedirect("/esignature/envelope_1")).toBeNull();
  });
});
