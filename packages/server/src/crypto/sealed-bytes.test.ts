import { setConfigSource } from "@graffiti/shared/utils/config.ts";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import { openSealedBytes, sealBytes } from "./sealed-bytes.ts";

const PDF = new TextEncoder().encode("%PDF-1.7 our price is $100");

beforeEach(() => {
  setConfigSource(() => ({ ENCRYPTION_KEY: "secret" }));
});

describe("sealBytes", () => {
  it("hides the bytes, and gives them back for the same context", async () => {
    const sealed = await sealBytes(PDF, "bid-1");

    expect(new TextDecoder().decode(sealed)).not.toContain("our price");
    expect(await openSealedBytes(sealed, "bid-1")).toEqual(PDF);
  });
});

describe("openSealedBytes", () => {
  it("refuses another context, changed bytes and another key", async () => {
    const sealed = await sealBytes(PDF, "bid-1");
    const changed = sealed.with(20, sealed[20] ^ 1);

    await expect(openSealedBytes(sealed, "bid-2")).rejects.toThrow();
    await expect(openSealedBytes(changed, "bid-1")).rejects.toThrow();

    setConfigSource(() => ({ ENCRYPTION_KEY: "another" }));

    await expect(openSealedBytes(sealed, "bid-1")).rejects.toThrow();
  });
});
