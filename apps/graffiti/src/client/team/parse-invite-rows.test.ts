import { describe, expect, it } from "vite-plus/test";

import { parseInviteRows } from "./parse-invite-rows";

describe("parseInviteRows", () => {
  it("reads each person's role and whether they are an admin, under the template's headings", () => {
    expect(
      parseInviteRows([
        ["Email address", "Role", "Admin"],
        ["chair@example.com", "Council", "Yes"],
        [" agent@example.com ", "agent", "no"],
      ]),
    ).toEqual([
      { email: "chair@example.com", role: "COUNCIL", isAdmin: true },
      { email: "agent@example.com", role: "AGENT", isAdmin: false },
    ]);
  });

  it("makes nobody an admin when the file doesn't say", () => {
    expect(parseInviteRows([["agent@example.com", "Agent"]])).toEqual([
      { email: "agent@example.com", role: "AGENT", isAdmin: false },
    ]);
  });

  it("refuses admin as a role, an unclear admin column and a row with no role", () => {
    expect(() => parseInviteRows([["a@example.com", "Admin"]])).toThrow();
    expect(() => parseInviteRows([["a@example.com", "Agent", "maybe"]])).toThrow();
    expect(() => parseInviteRows([["a@example.com"]])).toThrow();
  });
});
