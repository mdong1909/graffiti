import { describe, expect, it } from "vite-plus/test";

import {
  describeSearch,
  formatTagQuery,
  findRequestedTags,
  resolveSuggestedTag,
  selectTags,
  requestedTags,
  resolveTag,
  starterTags,
  suggestTags,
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

describe("resolveSuggestedTag", () => {
  it("finds a renamed starter tag by any name the AI gives it", () => {
    const tags = [{ name: "Vertical transport", aliases: ["Lifts"] }];
    expect(resolveSuggestedTag(tags, "Elevator")).toBe(tags[0]);
    expect(resolveSuggestedTag(tags, "Cleaning")).toBeUndefined();
  });
});

describe("findRequestedTags", () => {
  it("takes every tag a half-typed name could be, and only the named one once it's whole", () => {
    const tags = [{ name: "Fire" }, { name: "Fire safety" }, { name: "Cleaning" }];
    expect(findRequestedTags(tags, ["fir", "clean"])).toEqual([[tags[0], tags[1]], [tags[2]]]);
    expect(findRequestedTags(tags, ["fire"])).toEqual([[tags[0]]]);
    expect(findRequestedTags(tags, ["roof"])).toEqual([[]]);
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

describe("describeSearch", () => {
  it("names the tags as written and leaves other searches alone", () => {
    expect(describeSearch(formatTagQuery("Block #1"))).toBe("Block #1");
    expect(describeSearch("#Lifts #Fire safety")).toBe("Lifts, Fire safety");
    expect(describeSearch("lift #2")).toBe("lift #2");
    expect(describeSearch("#")).toBe("#");
  });
});

describe("suggestTags", () => {
  it("prefers the longest phrase, respects local aliases and excludes picked or ambiguous terms", () => {
    const tags = [
      { id: "1", name: "Lifts" },
      { id: "2", name: "Fire safety", aliases: ["Smoke alarm", "Check"] },
      { id: "3", name: "Fire" },
      { id: "4", name: "Security", aliases: ["Check"] },
      { id: "5", name: "Repairs" },
    ];
    expect(
      suggestTags(tags, ["Fire safety, elevator, smoke alarm", "check repairs"], ["5"]),
    ).toEqual([tags[1], tags[0]]);
    expect(suggestTags(tags, ["forklift", "fire safety"], ["2"])).toEqual([]);
  });
});
