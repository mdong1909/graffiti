import { describe, expect, it } from "vite-plus/test";

import { shortenVendorName } from "./shorten-vendor-name.ts";

describe("shortenVendorName", () => {
  it("drops how a company is registered", () => {
    expect(shortenVendorName("Example Painters Pte. Ltd.")).toBe("Example Painters");
    expect(shortenVendorName("EXAMPLE PAINTERS PTE LTD")).toBe("EXAMPLE PAINTERS");
    expect(shortenVendorName("Example Consultants (Singapore) Pte Ltd")).toBe(
      "Example Consultants",
    );
    expect(shortenVendorName("Example Scaffolding LLP")).toBe("Example Scaffolding");
  });

  it("keeps a word that only looks like it", () => {
    expect(shortenVendorName("Example Unlimited")).toBe("Example Unlimited");
    expect(shortenVendorName("Limited Example Works")).toBe("Limited Example Works");
  });

  it("keeps a name that would leave nothing", () => {
    expect(shortenVendorName(" Pte Ltd")).toBe(" Pte Ltd");
  });
});
