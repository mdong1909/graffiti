import { describe, expect, it } from "vite-plus/test";

import { getSignInPath } from "./sign-in-path";

const signInPathFor = (path: string, method = "GET") =>
  getSignInPath({ method, url: `https://graffiti.test${path}` });

describe("getSignInPath", () => {
  it("carries the page and its query, so signing in comes back to it", () => {
    expect(signInPathFor("/esignature/envelope_1?step=signers&x=1")).toBe(
      "/signin?returnTo=%2Fesignature%2Fenvelope_1%3Fstep%3Dsigners%26x%3D1",
    );
  });

  it("carries only the path, never the host the request came in on", () => {
    expect(getSignInPath({ method: "GET", url: "https://evil.test/settings/profile" })).toBe(
      "/signin?returnTo=%2Fsettings%2Fprofile",
    );
  });

  it("carries the file a link home opens", () => {
    expect(signInPathFor("/?file=file_1")).toBe("/signin?returnTo=%2F%3Ffile%3Dfile_1");
  });

  it("leaves out what a visitor can't come back to", () => {
    expect(signInPathFor("/")).toBe("/signin");
    expect(signInPathFor("/esignature", "POST")).toBe("/signin");
  });
});
