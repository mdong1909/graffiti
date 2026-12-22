import { describe, expect, it } from "vite-plus/test";

import { extractRequestMetadata } from "./extract-request-metadata.ts";

const addressFrom = (headers: Record<string, string>) =>
  extractRequestMetadata(new Headers(headers)).ipAddress;

describe("extractRequestMetadata", () => {
  it("reads the address Cloudflare saw and the browser's name", () => {
    expect(
      extractRequestMetadata(
        new Headers({ "cf-connecting-ip": "2001:db8::7", "user-agent": "curl/8" }),
      ),
    ).toEqual({
      ipAddress: "2001:db8::7",
      userAgent: "curl/8",
    });
  });

  it.each(["x-forwarded-for", "x-real-ip", "x-client-ip", "true-client-ip", "forwarded"])(
    "ignores an address the client sent in %s",
    (header) => {
      expect(addressFrom({ [header]: "198.51.100.1" })).toBeUndefined();
      expect(addressFrom({ [header]: "198.51.100.1", "cf-connecting-ip": "203.0.113.7" })).toBe(
        "203.0.113.7",
      );
    },
  );

  it("drops a value that is not one address", () => {
    expect(addressFrom({ "cf-connecting-ip": "not-an-ip" })).toBeUndefined();
    expect(addressFrom({ "cf-connecting-ip": "203.0.113.7, 198.51.100.1" })).toBeUndefined();
  });
});
