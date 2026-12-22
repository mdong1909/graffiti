import { describe, expect, it } from "vite-plus/test";

import { hashPassword, verifyPasswordHash } from "./password-hash.ts";

describe("verifyPasswordHash", () => {
  it("accepts the password a hash was made from", () => {
    const hash = hashPassword("correct horse");

    expect(verifyPasswordHash({ hash, password: "correct horse" })).toBe(true);
  });

  it("rejects any other password", () => {
    const hash = hashPassword("correct horse");

    expect(verifyPasswordHash({ hash, password: "correct horsf" })).toBe(false);
  });

  it("salts every hash", () => {
    expect(hashPassword("same")).not.toBe(hashPassword("same"));
  });

  it("rejects a hash that is not in the salt:key form", () => {
    expect(verifyPasswordHash({ hash: "not-a-hash", password: "x" })).toBe(false);
    expect(verifyPasswordHash({ hash: "aa:bb:cc", password: "x" })).toBe(false);
    expect(verifyPasswordHash({ hash: "aa:bb", password: "x" })).toBe(false);
  });
});
