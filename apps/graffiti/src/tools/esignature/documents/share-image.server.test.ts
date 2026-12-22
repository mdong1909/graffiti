import { describe, expect, it } from "vite-plus/test";

import { getShareImageSignature } from "./share-image.server";

const PNG_DATA_URL = "data:image/png;base64,iVBORw0KGgo=";

describe("getShareImageSignature", () => {
  it("uses a recipient signature stored as an image data URL", () => {
    const result = getShareImageSignature({
      email: "a@example.com",
      name: "Ada",
      signatures: [{ signatureImageAsBase64: PNG_DATA_URL }],
    });

    expect(result).toEqual({
      isRecipient: true,
      signatureImage: PNG_DATA_URL,
      signatureName: "Ada",
    });
  });

  it("drops a signature that is a URL, so the renderer never fetches one the signer chose", () => {
    const result = getShareImageSignature({
      email: "a@example.com",
      name: "Ada",
      signatures: [{ signatureImageAsBase64: "https://attacker.example/pixel.png" }],
    });

    expect(result.signatureImage).toBeNull();
  });

  it("drops an svg data URL, which can reference other resources", () => {
    const result = getShareImageSignature({
      email: "a@example.com",
      name: null,
      signature: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
    });

    expect(result.signatureImage).toBeNull();
  });

  it("never shows an email, since anyone with the link sees the image", () => {
    const signer = getShareImageSignature({
      email: "a@example.com",
      name: "",
      signatures: [],
    });
    const sender = getShareImageSignature({
      email: "a@example.com",
      name: null,
      signature: null,
    });

    expect(signer.signatureName).toBe("Someone");
    expect(sender.signatureName).toBe("Someone");
  });
});
