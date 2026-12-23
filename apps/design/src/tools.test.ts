import { describe, expect, it } from "vite-plus/test";

import { findToolForPath } from "./tools";

describe("findToolForPath", () => {
  it("finds a tool from its home and from any page under it", () => {
    expect(findToolForPath("/tools/feed")?.slug).toBe("feed");
    expect(findToolForPath("/tools/tasks/by-day")?.slug).toBe("tasks");
  });

  it("does not match an address that only starts with the same letters", () => {
    expect(findToolForPath("/tools/feedback")).toBeNull();
  });

  it("gives the app's own pages no tool", () => {
    expect(findToolForPath("/")).toBeNull();
  });
});
