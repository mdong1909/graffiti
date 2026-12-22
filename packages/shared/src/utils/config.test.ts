import { afterEach, describe, expect, it } from "vite-plus/test";

import { AppError } from "../errors/app-error.ts";
import { getConfig, pickPublicConfig, requireConfig, setConfigSource } from "./config.ts";

afterEach(() => {
  setConfigSource(() => ({}));
});

describe("pickPublicConfig", () => {
  it("keeps public keys and drops secrets and unset keys", () => {
    const picked = pickPublicConfig({
      APP_URL: "https://sign.example.com",
      ENCRYPTION_KEY: "secret",
      OIDC_CLIENT_SECRET: "secret",
      SIGNING_REASON: undefined,
      VITE_DOCUMENT_SIZE_UPLOAD_LIMIT: 20,
    });

    expect(picked).toEqual({
      APP_URL: "https://sign.example.com",
      VITE_DOCUMENT_SIZE_UPLOAD_LIMIT: 20,
    });
  });
});

describe("getConfig", () => {
  it("reads from the source at each call, so a later value is seen", () => {
    let appUrl = "https://one.example.com";

    setConfigSource(() => ({ APP_URL: appUrl }));

    expect(getConfig().APP_URL).toBe("https://one.example.com");

    appUrl = "https://two.example.com";

    expect(getConfig().APP_URL).toBe("https://two.example.com");
  });
});

describe("requireConfig", () => {
  it("throws a missing-variable error for an unset key", () => {
    setConfigSource(() => ({}));

    expect(() => requireConfig("ENCRYPTION_KEY")).toThrow(AppError);
  });

  it("treats an empty string as unset", () => {
    setConfigSource(() => ({ ENCRYPTION_KEY: "" }));

    expect(() => requireConfig("ENCRYPTION_KEY")).toThrow(AppError);
  });

  it("returns a set value", () => {
    setConfigSource(() => ({ ENCRYPTION_KEY: "abc" }));

    expect(requireConfig("ENCRYPTION_KEY")).toBe("abc");
  });
});
