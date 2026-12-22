import { describe, expect, it } from "vite-plus/test";

import { attachmentsFitInMessage } from "./attachment-size";

const MIB = 1024 * 1024;

describe("attachmentsFitInMessage", () => {
  it("accepts a message without attachments", () => {
    expect(attachmentsFitInMessage({ attachmentByteLengths: [], bodyByteLength: 20_000 })).toBe(
      true,
    );
  });

  it("accepts a PDF that stays below the cap once base64-encoded", () => {
    expect(
      attachmentsFitInMessage({ attachmentByteLengths: [3 * MIB], bodyByteLength: 20_000 }),
    ).toBe(true);
  });

  it("rejects a PDF that is under 5 MiB raw but over it once base64-encoded", () => {
    expect(
      attachmentsFitInMessage({ attachmentByteLengths: [4 * MIB], bodyByteLength: 20_000 }),
    ).toBe(false);
  });

  it("counts every attachment against the same cap", () => {
    expect(
      attachmentsFitInMessage({
        attachmentByteLengths: [2 * MIB, 2 * MIB],
        bodyByteLength: 20_000,
      }),
    ).toBe(false);
  });
});
