import { describe, expect, it } from "vite-plus/test";

import { findVendorProblem } from "./find-vendor-problem";

const UP = { name: "Up Example", email: "up@example.com" };

describe("findVendorProblem", () => {
  it("finds nothing wrong with vendors the server takes", () => {
    expect(
      findVendorProblem([UP, { name: "Leafy Example", email: "leafy@example.com" }]),
    ).toBeNull();
  });

  it("names the vendor whose email the browser takes and the server doesn't", () => {
    expect(findVendorProblem([UP, { name: "Leafy Example", email: "leafy@example.c" }])).toBe(
      "Check Leafy Example’s email. “leafy@example.c” isn’t a valid address.",
    );
  });

  it("refuses a company that is only spaces", () => {
    expect(findVendorProblem([{ ...UP, name: "  " }])).toBe("Every vendor needs a company name.");
  });

  it("refuses the same email twice, whatever its case", () => {
    expect(findVendorProblem([UP, { name: "Up", email: "UP@example.com" }])).toBe(
      "Two vendors have the same email.",
    );
  });

  it("refuses more than can be invited at a time", () => {
    const many = Array.from({ length: 51 }, (_, index) => ({
      name: "Example",
      email: `${index}@example.com`,
    }));

    expect(findVendorProblem(many)).toBe("Up to 50 vendors can be invited at a time.");
    expect(findVendorProblem(many.slice(1))).toBeNull();
  });
});
