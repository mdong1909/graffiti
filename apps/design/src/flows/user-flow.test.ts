import { describe, expect, it } from "vite-plus/test";

import type { UserFlow } from "./user-flow";
import { formatFlowComments } from "./user-flow";

const FLOW: UserFlow = {
  slug: "invite",
  title: "Invite flow",
  stages: [
    {
      title: "Invite",
      description: "",
      screens: [
        { file: "members", label: "Members" },
        { file: "dialog", label: "The dialog" },
      ],
    },
    {
      title: "Join",
      description: "",
      screens: [{ file: "join", label: "The join page" }],
    },
  ],
};

describe("formatFlowComments", () => {
  it("names each commented screen, in the flow's order rather than the order written", () => {
    expect(formatFlowComments(FLOW, { join: "Say the role", dialog: " Too wide \n" })).toBe(
      [
        "Comments on Invite flow",
        "",
        "A2 The dialog (dialog): Too wide",
        "B1 The join page (join): Say the role",
      ].join("\n"),
    );
  });

  it("is empty when nothing is written, or only on a screen that's gone", () => {
    expect(formatFlowComments(FLOW, { members: "  ", removed: "Old comment" })).toBe("");
  });
});
