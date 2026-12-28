import { describe, expect, it } from "vite-plus/test";

import { sortFiles } from "./sort-files.ts";

describe("sortFiles", () => {
  const newestFirst = [{ name: "Invoice 10" }, { name: "agenda" }, { name: "Invoice 2" }];
  const namesIn = (order: Parameters<typeof sortFiles>[1]) =>
    sortFiles(newestFirst, order).map(({ name }) => name);

  it("keeps the newest first, or turns them around", () => {
    expect(namesIn("newest")).toEqual(["Invoice 10", "agenda", "Invoice 2"]);
    expect(namesIn("oldest")).toEqual(["Invoice 2", "agenda", "Invoice 10"]);
  });

  it("sorts names whatever their case, with numbers in counting order", () => {
    expect(namesIn("name")).toEqual(["agenda", "Invoice 2", "Invoice 10"]);
  });
});
