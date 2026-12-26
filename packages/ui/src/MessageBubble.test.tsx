// @vitest-environment happy-dom
import { GitBranchIcon } from "@phosphor-icons/react";
import { expect, test } from "vite-plus/test";

import type { Action } from "./actions.ts";
import { MessageBubble } from "./MessageBubble.tsx";
import { render, screen } from "./testing-library.ts";

const menu = (): ReadonlyArray<Action> => [
  { label: "Fork from here", icon: GitBranchIcon, group: "other", onSelect: () => {} },
];

test("someone else's message with only a file still has a button for its menu", () => {
  render(
    <MessageBubble own={false} author="Priya Shah" menu={menu}>
      trace.png
    </MessageBubble>,
  );

  expect(screen.getAllByRole("button", { name: "More for this message" })).toHaveLength(1);
});
