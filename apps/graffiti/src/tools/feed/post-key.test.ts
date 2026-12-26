import { describe, expect, it } from "vite-plus/test";

import { getPostKey } from "./post-key";

const UPLOAD = {
  kind: "files.uploaded",
  thingType: "file",
  thingId: "file_1",
  actorId: 7,
  actorEmail: "ann@estate.test",
  createdAt: new Date("2026-12-25T15:59:00Z"),
};

describe("getPostKey", () => {
  it("shares a post among one person's uploads on the estate's day", () => {
    const keyOf = (event: Partial<typeof UPLOAD>) =>
      getPostKey({ ...UPLOAD, ...event }, "Asia/Singapore").key;

    expect(getPostKey(UPLOAD, "Asia/Singapore")).toEqual({
      key: "files.uploaded:7:2026-12-25",
      thingId: null,
    });
    expect(keyOf({ thingId: "file_2" })).toBe(keyOf({}));
    expect(keyOf({ actorId: 8 })).not.toBe(keyOf({}));
    expect(keyOf({ createdAt: new Date("2026-12-25T16:01:00Z") })).toBe(
      "files.uploaded:7:2026-12-26",
    );
  });

  it("gives an issue one post for good, and another thing one a day", () => {
    const issue = { ...UPLOAD, kind: "issues.commented", thingType: "issue", thingId: "issue_1" };
    const contract = {
      ...UPLOAD,
      kind: "esignature.signed",
      thingType: "document",
      thingId: "c_1",
    };

    expect(getPostKey(issue, "UTC")).toEqual({
      key: "issue:issue_1",
      thingId: "issue_1",
    });
    expect(getPostKey(contract, "UTC")).toEqual({
      key: "document:c_1:2026-12-25",
      thingId: "c_1",
    });
  });
});
