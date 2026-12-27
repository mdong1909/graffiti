import { describe, expect, it } from "vite-plus/test";

import {
  formatTagQuery,
  matchesTags,
  requestedTags,
  resolveTag,
  starterTags,
} from "./vocabulary.ts";

describe("resolveTag", () => {
  it("uses the same project term for generation and a multi-tag shell query", () => {
    expect(resolveTag(starterTags, "Repairs and repainting")?.name).toBe("R&R");
    const keys = requestedTags("#repair and repainting #Tender");
    expect(matchesTags([{ name: "R&R" }, { name: "Tender" }], keys)).toBe(true);
    expect(matchesTags([{ name: "Repairs" }, { name: "Tender" }], keys)).toBe(false);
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
    expect(matchesTags([{ name: "Block #1" }, { name: String.raw`A\#B` }], keys)).toBe(true);
    expect(matchesTags([{ name: "Block" }, { name: "1" }, { name: String.raw`A\#B` }], keys)).toBe(
      false,
    );
  });
});
