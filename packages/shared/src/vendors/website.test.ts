import { describe, expect, it } from "vite-plus/test";

import { getVendorWebsite, isPublicHost } from "./website.ts";

const website = (...emails: Array<string>) => getVendorWebsite(emails.map((email) => ({ email })));

describe("getVendorWebsite", () => {
  it("takes the first contact at a company's own domain, without its mail server's name", () => {
    expect(website("", "casey@gmail.com", "sales@Mail.Lifts.com.sg", "x@other.com")).toBe(
      "lifts.com.sg",
    );
  });

  it("finds none for addresses anyone can have, or ones that aren't real", () => {
    expect(website("a@yahoo.com.sg", "b@singnet.com.sg", "c@example.com", "d@up.example")).toBe(
      null,
    );
    expect(website("a@localhost", "b@[127.0.0.1]", "c@10.0.0.1")).toBe(null);
  });
});

describe("isPublicHost", () => {
  it("refuses addresses and private names", () => {
    const hosts = [
      "127.0.0.1",
      "[::1]",
      "2130706433",
      "0x7f.1",
      "localhost",
      "db.internal",
      "a.b_c.com",
      "",
    ];

    expect(hosts.filter(isPublicHost)).toEqual([]);
    expect(isPublicHost("www.lifts.com.sg")).toBe(true);
  });
});
