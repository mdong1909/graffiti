import { createHash } from "node:crypto";

import { SIGNATURE_DISCLOSURE_VERSION } from "@graffiti/shared/constants/signature-disclosure.ts";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { SignatureDisclosureText, SIGNING_CONSENT } from "./signature-disclosure-text";

describe("SignatureDisclosureText", () => {
  it("is still the text its version was published with", () => {
    const text = `${SIGNING_CONSENT}\n${renderToStaticMarkup(SignatureDisclosureText())}`;

    // Changed the text? Add a version to `signature-disclosure.ts`, then update both values here.
    expect({
      version: SIGNATURE_DISCLOSURE_VERSION,
      sha256: createHash("sha256").update(text).digest("hex"),
    }).toEqual({
      version: "2026-12-25",
      sha256: "dc3eb31e7d464826913f9b3c4b27a6a42420acabbfdc11582f396cdf645cc3d8",
    });
  });
});
