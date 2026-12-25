// @vitest-environment happy-dom
import { CloudSlashIcon, ProhibitIcon } from "@phosphor-icons/react";
import { expect, test } from "vite-plus/test";

import { render, screen } from "./testing-library.ts";
import { WhyOff, WhyOffRow, WithWhyOff } from "./WhyOff.tsx";

test("a control says why it's off in words, and nothing once it isn't", () => {
  const button = <button type="button">Add project</button>;
  const { rerender } = render(
    <WithWhyOff
      reason={{
        icon: CloudSlashIcon,
        words: (
          <>
            <a href="/hosts/1">work-laptop</a> is offline
          </>
        ),
      }}
    >
      {button}
    </WithWhyOff>,
  );

  expect(screen.getByText(/is offline/).textContent).toBe("work-laptop is offline");
  expect(screen.getByRole("link", { name: "work-laptop" })).toBeTruthy();
  rerender(<WithWhyOff reason={null}>{button}</WithWhyOff>);
  expect(screen.queryByText(/is offline/)).toBeNull();
  expect(screen.getByRole("button", { name: "Add project" })).toBeTruthy();
});

test("what someone wrote when they turned it off goes with it", () => {
  const reason = {
    icon: ProhibitIcon,
    who: { id: "vladimir", name: "Vladimir" },
    words: "Vladimir turned off Press",
    note: "Its feed repeats every story.",
  };

  const { rerender } = render(<WhyOff reason={reason} />);
  expect(document.body.textContent).toContain(
    "Vladimir turned off Press: “Its feed repeats every story.”",
  );
  rerender(<WhyOffRow reason={reason} action={<button type="button">Turn on</button>} />);
  expect(screen.getByText("“Its feed repeats every story.”")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Turn on" })).toBeTruthy();
});
