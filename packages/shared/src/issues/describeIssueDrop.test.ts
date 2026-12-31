import { describe, expect, it } from "vite-plus/test";

import { describeIssueDrop } from "./describeIssueDrop.ts";

describe("describeIssueDrop", () => {
  it("leaves out the count when the browser doesn't say it", () => {
    expect(describeIssueDrop({ count: 0, number: 42, sharedWith: [] })).toBe(
      "Drop to attach to #42",
    );
  });

  it("counts the vendors who will see the files when there are several", () => {
    expect(
      describeIssueDrop({ count: 2, number: 42, sharedWith: ["Up Example", "Example Lifts"] }),
    ).toBe("Drop to attach 2 files to #42, which 2 vendors can see");
  });
});
