import { describe, expect, it } from "vite-plus/test";

import { resolveP12Config } from "./p12-config";

const devCertificate = new Uint8Array([9, 9, 9]);
const loadDevCertificate = async () => await Promise.resolve(devCertificate);

describe("resolveP12Config", () => {
  it("decodes the base64 certificate and passes the passphrase through", async () => {
    const config = await resolveP12Config({
      p12Base64: btoa(String.fromCharCode(1, 2, 250)),
      passphrase: "secret",
      loadDevCertificate: null,
    });

    expect(Array.from(config.p12)).toEqual([1, 2, 250]);
    expect(config.passphrase).toBe("secret");
  });

  it("throws when the certificate is missing and no dev certificate is registered", async () => {
    await expect(
      resolveP12Config({
        p12Base64: undefined,
        passphrase: "secret",
        loadDevCertificate: null,
      }),
    ).rejects.toThrow("SIGNING_P12_BASE64");
  });

  it("treats an empty certificate value as missing", async () => {
    await expect(
      resolveP12Config({
        p12Base64: "",
        passphrase: undefined,
        loadDevCertificate: null,
      }),
    ).rejects.toThrow("SIGNING_P12_BASE64");
  });

  it("falls back to the registered dev certificate with an empty passphrase", async () => {
    const config = await resolveP12Config({
      p12Base64: undefined,
      passphrase: undefined,
      loadDevCertificate,
    });

    expect(config.p12).toBe(devCertificate);
    expect(config.passphrase).toBe("");
  });

  it("prefers the configured certificate over the dev fallback", async () => {
    const config = await resolveP12Config({
      p12Base64: btoa("A"),
      passphrase: undefined,
      loadDevCertificate,
    });

    expect(Array.from(config.p12)).toEqual([65]);
  });
});
