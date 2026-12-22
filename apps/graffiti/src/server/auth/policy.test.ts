import { describe, expect, it } from "vite-plus/test";

import { createAuthPolicy } from "./policy";

describe("createAuthPolicy", () => {
  it("turns a provider off when only half its credentials are set", () => {
    const policy = createAuthPolicy(fromValues({ GOOGLE_CLIENT_ID: "id" }));

    expect(policy.google).toBeUndefined();
  });

  it("trusts the OIDC provider email only when verification is skipped", () => {
    const base = {
      OIDC_WELL_KNOWN: "https://idp.test/.well-known",
      OIDC_CLIENT_ID: "a",
      OIDC_CLIENT_SECRET: "b",
    };

    expect(createAuthPolicy(fromValues(base)).trustedProviders).toEqual([]);
    expect(
      createAuthPolicy(fromValues({ ...base, OIDC_SKIP_VERIFY: "true" })).trustedProviders,
    ).toEqual(["oidc"]);
  });
});

const fromValues = (values: Record<string, string>) => (key: string) => values[key];
