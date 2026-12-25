import { describe, expect, it } from "vite-plus/test";

import { addVendors, readVendorRows } from "./read-vendor-rows";

const UP = { name: "Up Example", email: "up@example.com" };
const LEAFY = { name: "Leafy Example", email: "leafy@example.com" };

describe("readVendorRows", () => {
  it("reads a company and an email, whichever comes first, without headings", () => {
    expect(
      readVendorRows([
        [" Up Example ", "Up@Example.com"],
        ["leafy@example.com", "Leafy Example"],
      ]),
    ).toEqual({ vendors: [UP, LEAFY] });
  });

  it("takes the company from the column its heading names, and skips empty rows", () => {
    expect(
      readVendorRows([
        ["No.", "Vendor", "Email"],
        ["1", "Up Example", "up@example.com"],
        ["", "", ""],
        ["2", "Leafy Example", "leafy@example.com"],
      ]),
    ).toEqual({ vendors: [UP, LEAFY] });
  });

  it("keeps a vendor listed twice once", () => {
    expect(
      readVendorRows([
        ["Up Example", "up@example.com"],
        ["Up Example Ltd", "UP@example.com"],
      ]),
    ).toEqual({ vendors: [UP] });
  });

  it("adds nobody when a row has no company or no real email, and says which", () => {
    expect(
      readVendorRows([
        ["Company", "Email"],
        ["Up Example", "up@example.com"],
        ["Leafy Example", ""],
        ["", "down@example.com"],
        ["Down Example", "down@"],
      ]),
    ).toEqual({
      problem: "Nothing was added. Each row needs a company and an email: check rows 3, 4, 5.",
    });
  });

  it("doesn't take a first vendor with no email for headings", () => {
    expect(
      readVendorRows([
        ["Up Example", ""],
        ["Leafy Example", "leafy@example.com"],
      ]),
    ).toEqual({
      problem: "Nothing was added. Each row needs a company and an email: check row 1.",
    });
  });

  it("doesn't take a company with mail in its name for the email heading", () => {
    expect(
      readVendorRows([
        ["Mail Services", ""],
        ["Up Example", "up@example.com"],
      ]),
    ).toEqual({
      problem: "Nothing was added. Each row needs a company and an email: check row 1.",
    });
  });

  it.each(["E-mail", "Email address", "Contact email", "vendor_email"])(
    "takes %s for the email heading",
    (heading) => {
      expect(
        readVendorRows([
          ["Company", heading],
          ["Up Example", "up@example.com"],
        ]),
      ).toEqual({ vendors: [UP] });
    },
  );

  it("says so when a file has nobody in it", () => {
    expect(readVendorRows([["Company", "Email"]])).toHaveProperty("problem");
    expect(readVendorRows([])).toHaveProperty("problem");
  });
});

describe("addVendors", () => {
  it("drops blank entries and vendors already typed", () => {
    expect(
      addVendors(
        [
          { name: "Up", email: " UP@example.com" },
          { name: "", email: "" },
        ],
        [UP, LEAFY],
      ),
    ).toEqual({ entries: [{ name: "Up", email: " UP@example.com" }, LEAFY] });
  });

  it("refuses more than can be invited at a time", () => {
    const many = Array.from({ length: 50 }, (_, index) => ({
      name: "Example",
      email: `${index}@example.com`,
    }));

    expect(addVendors([], many)).toHaveProperty("entries");
    expect(addVendors([UP], many)).toHaveProperty("problem");
  });
});
