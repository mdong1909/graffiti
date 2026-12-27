import { describe, expect, it } from "vite-plus/test";

import { notifyMemberJoined } from "./notify-member-joined";

describe("notifyMemberJoined", () => {
  it("does not fail the join when the email cannot be queued", async () => {
    const notified = notifyMemberJoined({
      estateId: 1,
      memberUserId: 2,
      jobs: {
        triggerJob: async () => {
          throw new Error("Workflow unavailable");
        },
      },
    });

    await expect(notified).resolves.toBeUndefined();
  });
});
