import { describe, expect, it } from "vite-plus/test";

import { readRequestInfo } from "./request-metadata";

const readInfo = (headers: Record<string, string>) =>
  readRequestInfo(new Headers(headers), () => "generated-id");

describe("readRequestInfo", () => {
  it("reads the address from cf-connecting-ip and the agent from user-agent", () => {
    expect(
      readInfo({ "cf-connecting-ip": "203.0.113.7", "user-agent": "curl/8" }).requestMetadata,
    ).toEqual({
      ipAddress: "203.0.113.7",
      userAgent: "curl/8",
    });
  });

  it("ignores a spoofable x-forwarded-for", () => {
    expect(
      readInfo({ "x-forwarded-for": "198.51.100.1" }).requestMetadata.ipAddress,
    ).toBeUndefined();
  });

  it("drops a cf-connecting-ip that is not an address", () => {
    expect(readInfo({ "cf-connecting-ip": "not-an-ip" }).requestMetadata.ipAddress).toBeUndefined();
  });

  it("uses the Ray ID as the request id and makes one when there is none", () => {
    expect(readInfo({ "cf-ray": "8f2a-DFW" }).requestId).toBe("8f2a-DFW");
    expect(readInfo({}).requestId).toBe("generated-id");
  });
});
