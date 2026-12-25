import { describe, expect, it } from "vite-plus/test";

import { getBidFileNames } from "./get-bid-file-names";

describe("getBidFileNames", () => {
  it("says whose each one is, and keeps two of the same name apart", () => {
    expect(
      getBidFileNames([
        { vendor: "Up Example", fileName: "price.pdf" },
        { vendor: "Up Example", fileName: "Price.PDF" },
        { vendor: "Leafy Example", fileName: "price.pdf" },
      ]),
    ).toEqual([
      "Up Example - price.pdf",
      "Up Example - Price (2).pdf",
      "Leafy Example - price.pdf",
    ]);
  });

  it("can't name a folder outside the zip", () => {
    expect(getBidFileNames([{ vendor: "../../Up", fileName: String.raw`a/b\c.pdf` }])).toEqual([
      "-..-Up - a-b-c.pdf",
    ]);
  });
});
