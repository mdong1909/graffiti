import { describe, expect, it } from "vite-plus/test";

import {
  formatTagQuery,
  selectTags,
  requestedTags,
  resolveTag,
  starterTags,
} from "./vocabulary.ts";

describe("resolveTag", () => {
  it("uses the same project term for generation and a multi-tag shell query", () => {
    expect(resolveTag(starterTags, "Repairs and repainting")?.name).toBe("R&R");
    const keys = requestedTags("#repair and repainting #Tender");
    expect(selectTags(starterTags, keys)(["R&R", "Tender"])).toBe(true);
    expect(selectTags(starterTags, keys)(["Repairs", "Tender"])).toBe(false);
  });

  it("declines an ambiguous alias and respects an exact local name", () => {
    const terms = [
      { name: "Roof", aliases: ["Works"] },
      { name: "Facade", aliases: ["Works"] },
    ];
    expect(resolveTag(terms, "works")).toBeUndefined();
    expect(resolveTag([...terms, { name: "Works" }], "works")?.name).toBe("Works");
  });
});

describe("requestedTags", () => {
  it("keeps literal hashes and backslashes in a selected tag alongside another tag", () => {
    const keys = requestedTags(formatTagQuery("Block #1") + " " + formatTagQuery(String.raw`A\#B`));
    expect(keys).toEqual(["block #1", String.raw`a\#b`]);
    const matches = selectTags([{ name: "Block #1" }, { name: String.raw`A\#B` }], keys);
    expect(matches(["Block #1", String.raw`A\#B`])).toBe(true);
    expect(matches(["Block", "1", String.raw`A\#B`])).toBe(false);
  });
  it("selects the canonical name even when a different tag has that alias", () => {
    const matches = selectTags(
      [{ name: "Roof", aliases: ["Works"] }, { name: "Works" }],
      requestedTags("#Works"),
    );
    expect(matches(["Roof"])).toBe(false);
    expect(matches(["Works"])).toBe(true);
  });
});
