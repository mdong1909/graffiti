import { describe, expect, it } from "vite-plus/test";

import { maskSigningTokens } from "./mask-signing-tokens.ts";

const recipients = [
  { email: "vendor@example.com", token: "vendor-token" },
  { email: "council@example.com", token: "council-token" },
];

const tokensFor = (options: { userEmail: string; canSend: boolean }) =>
  maskSigningTokens(recipients, options).map((recipient) => recipient.token);

describe("maskSigningTokens", () => {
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
