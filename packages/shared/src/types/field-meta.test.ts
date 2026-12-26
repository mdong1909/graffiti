import { describe, expect, it } from "vite-plus/test";

import { ZSignatureFieldMeta, ZTextFieldMeta } from "./field-meta.ts";

describe("ZSignatureFieldMeta", () => {
  it("leaves the font size unset so the renderer applies the signature default", () => {
    const meta = ZSignatureFieldMeta.parse({ type: "signature" });

    expect(meta.fontSize).toBeUndefined();
  });

  it("keeps an explicit font size", () => {
    const meta = ZSignatureFieldMeta.parse({ type: "signature", fontSize: 10 });

    expect(meta.fontSize).toBe(10);
  });
});

describe("ZTextFieldMeta", () => {
  it("does not inject a font size when none is given", () => {
    const meta = ZTextFieldMeta.parse({ type: "text" });

    expect(meta.fontSize).toBeUndefined();
  });
});
