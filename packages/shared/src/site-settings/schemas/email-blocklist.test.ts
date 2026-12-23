import { describe, expect, it } from "vite-plus/test";

import { parseBlocklistDomains } from "./email-blocklist.ts";

describe("parseBlocklistDomains", () => {
  it("takes domains apart at commas, spaces and lines, once each", () => {
    expect(
      parseBlocklistDomains("@Bad.example, spam.example\nbad.example  other.example,"),
    ).toEqual(["bad.example", "spam.example", "other.example"]);
  });

  it("gives nothing for an empty list", () => {
    expect(parseBlocklistDomains(" , \n")).toEqual([]);
  });
});
