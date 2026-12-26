import { describe, expect, it } from "vite-plus/test";

import { ZSignatureFieldMeta } from "./field-meta.ts";

describe("ZSignatureFieldMeta", () => {
  it("leaves the font size unset so the renderer applies the signature default", () => {
    const meta = ZSignatureFieldMeta.parse({ type: "signature" });

    expect(meta.fontSize).toBeUndefined();
  });
});

describe("ZTextFieldMeta", () => {});
