import { describe, expect, it } from "vite-plus/test";

import { maskSigningTokens } from "./mask-signing-tokens.ts";

const recipients = [
  { userId: null, email: "vendor@example.com", token: "vendor-token" },
  { userId: null, email: "council@example.com", token: "council-token" },
];

const tokensFor = (options: { userEmail: string; canSend: boolean }) =>
  maskSigningTokens(recipients, { userId: 7, ...options }).map((recipient) => recipient.token);

describe("maskSigningTokens", () => {
  it("keeps a linked token with its signer after an email change", () => {
    const linked = [{ userId: 7, email: "old@example.com", token: "signer-token" }];
    expect(
      maskSigningTokens(linked, { userId: 7, userEmail: "new@example.com", canSend: false })[0]
        .token,
    ).toBe("signer-token");
    expect(
      maskSigningTokens(linked, { userId: 8, userEmail: "old@example.com", canSend: false })[0]
        .token,
    ).toBe("");
  });

  it("leaves someone who cannot send only their own token", () => {
    expect(tokensFor({ userEmail: "Council@example.com", canSend: false })).toEqual([
      "",
      "council-token",
    ]);
  });

  it("gives someone who can send every token", () => {
    expect(tokensFor({ userEmail: "agent@example.com", canSend: true })).toEqual([
      "vendor-token",
      "council-token",
    ]);
  });
});
