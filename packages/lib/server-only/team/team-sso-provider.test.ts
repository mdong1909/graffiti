import { describe, expect, it, vi } from "vite-plus/test";

import {
  buildTeamOidcConfig,
  fetchOidcDiscoveryDocument,
  parseOidcDiscoveryDocument,
} from "./team-sso-provider";

const discoveryDocument = {
  issuer: "https://idp.example.com",
  authorization_endpoint: "https://idp.example.com/authorize",
  token_endpoint: "https://idp.example.com/token",
  jwks_uri: "https://idp.example.com/jwks",
  userinfo_endpoint: "https://idp.example.com/userinfo",
};

describe("parseOidcDiscoveryDocument", () => {
  it("rejects a document with an http endpoint", () => {
    expect(() =>
      parseOidcDiscoveryDocument({
        ...discoveryDocument,
        token_endpoint: "http://idp.example.com/token",
      }),
    ).toThrow("missing an https issuer or endpoint");
  });

  it("rejects a document without a jwks_uri", () => {
    const { jwks_uri: _jwksUri, ...withoutJwks } = discoveryDocument;

    expect(() => parseOidcDiscoveryDocument(withoutJwks)).toThrow(
      "missing an https issuer or endpoint",
    );
  });
});

describe("fetchOidcDiscoveryDocument", () => {
  it("refuses an http well-known URL without fetching it", async () => {
    const fetchDiscovery = vi.fn();

    await expect(
      fetchOidcDiscoveryDocument(
        "http://idp.example.com/.well-known/openid-configuration",
        fetchDiscovery,
      ),
    ).rejects.toThrow("must be an https URL");
    expect(fetchDiscovery).not.toHaveBeenCalled();
  });

  it("reports an identity provider that does not answer", async () => {
    const fetchDiscovery = vi.fn().mockResolvedValue(new Response("Not found", { status: 404 }));

    await expect(
      fetchOidcDiscoveryDocument(
        "https://idp.example.com/.well-known/openid-configuration",
        fetchDiscovery,
      ),
    ).rejects.toThrow("Could not read the OpenID configuration");
  });
});

describe("buildTeamOidcConfig", () => {
  it("stores every endpoint so sign-in never needs discovery", () => {
    const config = buildTeamOidcConfig(parseOidcDiscoveryDocument(discoveryDocument), {
      wellKnownUrl: "https://idp.example.com/.well-known/openid-configuration",
      clientId: "client-id",
      clientSecret: "client-secret",
    });

    expect(config).toMatchObject({
      issuer: "https://idp.example.com",
      clientId: "client-id",
      clientSecret: "client-secret",
      authorizationEndpoint: "https://idp.example.com/authorize",
      tokenEndpoint: "https://idp.example.com/token",
      jwksEndpoint: "https://idp.example.com/jwks",
      userInfoEndpoint: "https://idp.example.com/userinfo",
    });
  });
});
