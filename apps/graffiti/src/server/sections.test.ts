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
    expect(getSection("/esignature")).toBe("authenticated");
    expect(getSection("/esignature/envelope_1/edit")).toBe("authenticated");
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
  it("sends the settings root to its first page and leaves real pages alone", () => {
    expect(getPageRedirect("/settings")).toBe("/settings/profile");
    expect(getPageRedirect("/settings/security")).toBeNull();
    expect(getPageRedirect("/esignature")).toBeNull();
  });
});
