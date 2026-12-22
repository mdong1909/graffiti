import { describe, expect, it, vi } from "vite-plus/test";

import { hasTrustedKey } from "./trusted-key";

const sending = (key: string) => new Headers({ "x-auth-trusted-key": key });

describe("hasTrustedKey", () => {
  it("accepts only the whole key on a dev server", () => {
    expect(hasTrustedKey(sending("e2e-key"), "e2e-key")).toBe(true);
    expect(hasTrustedKey(sending("e2e-kez"), "e2e-key")).toBe(false);
    expect(hasTrustedKey(sending("e2e"), "e2e-key")).toBe(false);
    expect(hasTrustedKey(new Headers(), "e2e-key")).toBe(false);
  });

  it("accepts nothing when no key is set, not even an empty one", () => {
    expect(hasTrustedKey(sending("anything"), undefined)).toBe(false);
    expect(hasTrustedKey(sending(""), "")).toBe(false);
  });

  it("refuses the right key outside a dev build", () => {
    vi.stubEnv("DEV", false);

    expect(hasTrustedKey(sending("e2e-key"), "e2e-key")).toBe(false);
  });
});
