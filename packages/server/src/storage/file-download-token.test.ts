import { ONE_MINUTE } from "@graffiti/shared/constants/time.ts";
import { setConfigSource } from "@graffiti/shared/utils/config.ts";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import * as tokens from "./file-download-token.ts";

beforeAll(() => {
  setConfigSource(() => ({ ENCRYPTION_SECONDARY_KEY: "test-secondary-key" }));
});

describe("verifyFileDownloadToken", () => {
  it("returns the key and inline flag of a fresh token", () => {
    const token = tokens.createFileDownloadToken({
      key: "abc/file.pdf",
      isInline: true,
      now: Date.now(),
    });

    expect(tokens.verifyFileDownloadToken({ token })).toEqual({
      key: "abc/file.pdf",
      isInline: true,
    });
  });

  it("rejects an expired token", () => {
    const token = tokens.createFileDownloadToken({
      key: "abc/file.pdf",
      now: Date.now() - tokens.FILE_DOWNLOAD_TOKEN_TTL_MS - ONE_MINUTE,
    });

    expect(tokens.verifyFileDownloadToken({ token })).toBeNull();
  });

  it("rejects a token that was altered", () => {
    const token = tokens.createFileDownloadToken({ key: "abc/file.pdf", now: Date.now() });

    const flipped = token.endsWith("0") ? `${token.slice(0, -1)}1` : `${token.slice(0, -1)}0`;

    expect(tokens.verifyFileDownloadToken({ token: flipped })).toBeNull();
    expect(tokens.verifyFileDownloadToken({ token: "not-a-token" })).toBeNull();
  });

  it("rejects a token issued for a different key", () => {
    const token = tokens.createFileDownloadToken({ key: "abc/file.pdf", now: Date.now() });

    expect(tokens.verifyFileDownloadToken({ token, expectedKey: "abc/other.pdf" })).toBeNull();
    expect(tokens.verifyFileDownloadToken({ token, expectedKey: "abc/file.pdf" })).toMatchObject({
      key: "abc/file.pdf",
    });
  });
});
