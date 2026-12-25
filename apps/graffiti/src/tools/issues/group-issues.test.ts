import { describe, expect, it } from "vite-plus/test";

import { groupIssues } from "./group-issues";

describe("groupIssues", () => {
  it("puts the longest quiet first, then the latest updated, and what's done apart", () => {
    const groups = groupIssues([
      { id: "older", status: "TODO", quietDays: null, updatedAt: 80 },
      { id: "quiet", status: "DOING", quietDays: 8, updatedAt: 20 },
      { id: "done", status: "DONE", quietDays: null, updatedAt: 90 },
      { id: "quietest", status: "TODO", quietDays: 20, updatedAt: 10 },
      { id: "latest", status: "TODO", quietDays: null, updatedAt: 95 },
    ]);

    expect(groups.quiet.map(({ id }) => id)).toEqual(["quietest", "quiet"]);
    expect(groups.open.map(({ id }) => id)).toEqual(["latest", "older"]);
    expect(groups.done.map(({ id }) => id)).toEqual(["done"]);
  });
});
