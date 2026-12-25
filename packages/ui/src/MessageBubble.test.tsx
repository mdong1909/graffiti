// @vitest-environment happy-dom
import { expect, test } from "vite-plus/test";

import { MessageBubble } from "./MessageBubble.tsx";
import { render, screen } from "./testing-library.ts";

const menu = () => [{ label: "Fork from here", onClick: () => {} }];

test("someone else's message with only a file still has a button for its menu", () => {
  render(
    <MessageBubble author="Priya Shah" menu={menu}>
      trace.png
    </MessageBubble>,
  );

  expect(screen.getAllByRole("button", { name: "More for this message" })).toHaveLength(1);
});
