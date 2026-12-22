import { describe, expect, it } from "vite-plus/test";

import { getAppUrl } from "../constants/app.ts";
import { isValidReturnTo, normalizeReturnTo } from "./is-valid-return-to.ts";

describe("isValidReturnTo", () => {
  it("accepts this app's pages and refuses another host", () => {
    expect(isValidReturnTo("/esignature/envelope_1?step=signers")).toBe(true);
    expect(isValidReturnTo(`${getAppUrl()}/esignature`)).toBe(true);
    expect(isValidReturnTo("https://evil.test/esignature")).toBe(false);
    expect(isValidReturnTo("//evil.test")).toBe(false);
    expect(isValidReturnTo(undefined)).toBe(false);
  });
});

describe("normalizeReturnTo", () => {
  it("keeps the page and its query", () => {
    expect(normalizeReturnTo("/esignature/envelope_1?step=signers")).toBe(
      "/esignature/envelope_1?step=signers",
    );
  });

  it("never gives a path that a browser reads as another host", () => {
    expect(normalizeReturnTo("/..//evil.test")).toBe("/evil.test");
    expect(normalizeReturnTo("/%2e%2e//evil.test")).toBe("/evil.test");
  });
});
