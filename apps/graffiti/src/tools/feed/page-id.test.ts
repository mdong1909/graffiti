import { describe, expect, it } from "vite-plus/test";

import { feedPageId, parseFeedPageId } from "./page-id";

describe("the id of a page of the feed", () => {
  it("reads back what it wrote", () => {
    expect(parseFeedPageId(feedPageId(7, { page: 2, perPage: 50 }))).toEqual({
      teamId: 7,
      page: 2,
      perPage: 50,
    });
  });

  it("falls back to the first page for filters it can't use", () => {
    expect(feedPageId(7, { page: -2, perPage: 5000 })).toBe("[7,1,20]");
    expect(feedPageId(7, "page=2")).toBe("[7,1,20]");
  });

  it("refuses an id it didn't write", () => {
    expect(parseFeedPageId("not json")).toBeNull();
    expect(parseFeedPageId("[7,1]")).toBeNull();
    expect(parseFeedPageId("[7,1,5000]")).toBeNull();
  });
});
