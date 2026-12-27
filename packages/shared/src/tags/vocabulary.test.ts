import { describe, expect, it } from "vite-plus/test";

import { matchesTags, requestedTags, resolveTag, starterTags } from "./vocabulary.ts";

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
