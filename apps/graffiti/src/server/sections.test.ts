import { describe, expect, it } from "vite-plus/test";

import { getPageRedirect, getSection } from "./sections";

describe("getSection", () => {
  it("guards settings and every page of a tool, and no look-alike path", () => {
    expect(getSection("/settings/profile")).toBe("authenticated");
    expect(getSection("/settings/estate")).toBe("authenticated");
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
    expect(getPageRedirect("/settings/team")).toBe("/settings/estate");
    expect(getPageRedirect("/settings/members")).toBe("/settings/estate#members");
  });

  it("sends the old admin panel to the team's settings, and its people to theirs", () => {
    expect(getPageRedirect("/admin")).toBe("/settings/estate");
    expect(getPageRedirect("/admin/site-settings")).toBe("/settings/estate");
    expect(getPageRedirect("/admin/")).toBe("/settings/estate");
    expect(getPageRedirect("/admin/users/12")).toBe("/settings/estate#members");
  });

  it("leaves pages that never moved alone", () => {
    expect(getPageRedirect("/administrator")).toBeNull();
    expect(getPageRedirect("/files")).toBeNull();
    expect(getPageRedirect("/files/file_1/edit")).toBeNull();
    expect(getPageRedirect("/settings")).toBeNull();
    expect(getPageRedirect("/settings/estate")).toBeNull();
    expect(getPageRedirect("/settings/security/passkeys")).toBeNull();
    expect(getPageRedirect("/esignature/envelope_1")).toBeNull();
  });
});
